import { randomBytes } from 'node:crypto';
import { query, withTransaction } from '../config/database.js';

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function isValidUUID(val) {
  return typeof val === 'string' && UUID_REGEX.test(val);
}

/**
 * Generate a unique, human-readable report number (e.g. REP-20261020-A1B2C3D4).
 * Always under 50 characters to adhere to VARCHAR(50) report_number constraint.
 */
export function generateReportNumber() {
  const now = new Date();
  const year = now.getUTCFullYear();
  const month = String(now.getUTCMonth() + 1).padStart(2, '0');
  const day = String(now.getUTCDate()).padStart(2, '0');
  const dateStr = `${year}${month}${day}`;
  const randomSuffix = randomBytes(4).toString('hex').toUpperCase();
  return `REP-${dateStr}-${randomSuffix}`;
}

const ALLOWED_PRIORITIES = new Set(['low', 'medium', 'high', 'urgent']);
const ALLOWED_STATUSES = new Set(['submitted', 'verified', 'assigned', 'in_progress', 'resolved', 'rejected']);

/**
 * Create a new waste report.
 * Atomically inserts the report and its initial status history entry.
 */
export async function createReport(req, res, next) {
  try {
    const {
      ward_id,
      category_id,
      bin_id,
      latitude,
      longitude,
      address_description,
      description,
      photo_url,
      priority = 'medium',
    } = req.body || {};

    // 1. Identity determination (Phase 3 safeguards)
    // When Clerk authentication middleware is mounted, req.user.id will supply the authenticated profile ID.
    // In production, unauthenticated requests are strictly rejected.
    // In development/test, fallback to client-supplied reporter_id is permitted for local testing.
    let reporterId = req.user?.id;

    if (!reporterId) {
      if (process.env.NODE_ENV === 'production') {
        const authErr = new Error('Authentication required. Reporter identity must be established via verified authentication.');
        authErr.statusCode = 401;
        return next(authErr);
      }
      reporterId = req.body?.reporter_id;
    }

    if (!reporterId || !isValidUUID(reporterId)) {
      const err = new Error('Valid reporter_id is required. Expected a valid UUID.');
      err.statusCode = 400;
      return next(err);
    }

    // 2. Validate ward_id
    if (!ward_id || !isValidUUID(ward_id)) {
      const err = new Error('ward_id is required and must be a valid UUID.');
      err.statusCode = 400;
      return next(err);
    }

    // 3. Validate latitude
    const lat = typeof latitude === 'number' ? latitude : parseFloat(latitude);
    if (Number.isNaN(lat) || lat < -90.0 || lat > 90.0) {
      const err = new Error('latitude is required and must be a numeric value between -90.0 and 90.0.');
      err.statusCode = 400;
      return next(err);
    }

    // 4. Validate longitude
    const lon = typeof longitude === 'number' ? longitude : parseFloat(longitude);
    if (Number.isNaN(lon) || lon < -180.0 || lon > 180.0) {
      const err = new Error('longitude is required and must be a numeric value between -180.0 and 180.0.');
      err.statusCode = 400;
      return next(err);
    }

    // 5. Validate address_description
    if (typeof address_description !== 'string' || address_description.trim().length === 0) {
      const err = new Error('address_description is required and must be a non-empty string.');
      err.statusCode = 400;
      return next(err);
    }

    // 6. Validate description
    if (typeof description !== 'string' || description.trim().length === 0) {
      const err = new Error('description is required and must be a non-empty string.');
      err.statusCode = 400;
      return next(err);
    }

    // 7. Validate optional category_id
    if (category_id !== undefined && category_id !== null && !isValidUUID(category_id)) {
      const err = new Error('category_id must be a valid UUID.');
      err.statusCode = 400;
      return next(err);
    }

    // 8. Validate optional bin_id
    if (bin_id !== undefined && bin_id !== null && !isValidUUID(bin_id)) {
      const err = new Error('bin_id must be a valid UUID.');
      err.statusCode = 400;
      return next(err);
    }

    // 9. Validate priority
    const normalizedPriority = typeof priority === 'string' ? priority.trim().toLowerCase() : '';
    if (!ALLOWED_PRIORITIES.has(normalizedPriority)) {
      const err = new Error('priority must be one of: low, medium, high, urgent.');
      err.statusCode = 400;
      return next(err);
    }

    // 10. Validate photo_url
    const photoUrl = typeof photo_url === 'string' && photo_url.trim().length > 0 ? photo_url.trim() : null;

    const reportNumber = generateReportNumber();

    // Insert report and initial status history in a transaction
    const createdReport = await withTransaction(async (client) => {
      const insertSql = `
        INSERT INTO waste_reports (
          report_number,
          reporter_id,
          ward_id,
          bin_id,
          category_id,
          latitude,
          longitude,
          address_description,
          description,
          photo_url,
          status,
          priority
        )
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
        RETURNING
          id,
          report_number,
          reporter_id,
          ward_id,
          bin_id,
          category_id,
          latitude,
          longitude,
          address_description,
          description,
          photo_url,
          status,
          priority,
          resolved_at,
          created_at,
          updated_at
      `;

      const insertParams = [
        reportNumber,
        reporterId,
        ward_id,
        bin_id || null,
        category_id || null,
        lat,
        lon,
        address_description.trim(),
        description.trim(),
        photoUrl,
        'submitted',
        normalizedPriority,
      ];

      const result = await client.query(insertSql, insertParams);
      const report = result.rows[0];

      // Record initial status transition in audit history
      const historySql = `
        INSERT INTO report_status_history (
          report_id,
          previous_status,
          new_status,
          changed_by,
          reason
        )
        VALUES ($1, $2, $3, $4, $5)
      `;

      await client.query(historySql, [
        report.id,
        null,
        'submitted',
        reporterId,
        'Initial report submission',
      ]);

      return report;
    });

    res.status(201).json({
      status: 'success',
      data: createdReport,
    });
  } catch (err) {
    // Gracefully handle PostgreSQL foreign key violations (code 23503)
    if (err.code === '23503') {
      let message = 'Referenced entity does not exist.';
      if (err.constraint?.includes('ward')) {
        message = 'Referenced ward does not exist.';
      } else if (err.constraint?.includes('reporter')) {
        message = 'Referenced reporter profile does not exist.';
      } else if (err.constraint?.includes('category')) {
        message = 'Referenced waste category does not exist.';
      } else if (err.constraint?.includes('bin')) {
        message = 'Referenced bin does not exist.';
      }
      const clientErr = new Error(message);
      clientErr.statusCode = 400;
      return next(clientErr);
    }

    next(err);
  }
}

/**
 * List waste reports with pagination, filtering, and exclusion of soft-deleted records.
 */
export async function getReports(req, res, next) {
  try {
    const {
      page: rawPage = '1',
      limit: rawLimit = '20',
      ward_id,
      category_id,
      status,
      priority,
      reporter_id,
    } = req.query || {};

    const page = parseInt(rawPage, 10);
    const limit = parseInt(rawLimit, 10);

    if (Number.isNaN(page) || page < 1) {
      const err = new Error('page must be an integer greater than or equal to 1.');
      err.statusCode = 400;
      return next(err);
    }

    if (Number.isNaN(limit) || limit < 1 || limit > 100) {
      const err = new Error('limit must be an integer between 1 and 100.');
      err.statusCode = 400;
      return next(err);
    }

    // Exclude soft-deleted records by default
    const conditions = ['r.deleted_at IS NULL'];
    const params = [];
    let paramIdx = 1;

    if (ward_id) {
      if (!isValidUUID(ward_id)) {
        const err = new Error('Invalid ward_id filter. Expected a valid UUID.');
        err.statusCode = 400;
        return next(err);
      }
      conditions.push(`r.ward_id = $${paramIdx++}`);
      params.push(ward_id);
    }

    if (category_id) {
      if (!isValidUUID(category_id)) {
        const err = new Error('Invalid category_id filter. Expected a valid UUID.');
        err.statusCode = 400;
        return next(err);
      }
      conditions.push(`r.category_id = $${paramIdx++}`);
      params.push(category_id);
    }

    if (reporter_id) {
      if (!isValidUUID(reporter_id)) {
        const err = new Error('Invalid reporter_id filter. Expected a valid UUID.');
        err.statusCode = 400;
        return next(err);
      }
      conditions.push(`r.reporter_id = $${paramIdx++}`);
      params.push(reporter_id);
    }

    if (status) {
      const normalizedStatus = status.trim().toLowerCase();
      if (!ALLOWED_STATUSES.has(normalizedStatus)) {
        const err = new Error(`Invalid status filter. Allowed values: ${[...ALLOWED_STATUSES].join(', ')}.`);
        err.statusCode = 400;
        return next(err);
      }
      conditions.push(`r.status = $${paramIdx++}`);
      params.push(normalizedStatus);
    }

    if (priority) {
      const normalizedPriority = priority.trim().toLowerCase();
      if (!ALLOWED_PRIORITIES.has(normalizedPriority)) {
        const err = new Error(`Invalid priority filter. Allowed values: ${[...ALLOWED_PRIORITIES].join(', ')}.`);
        err.statusCode = 400;
        return next(err);
      }
      conditions.push(`r.priority = $${paramIdx++}`);
      params.push(normalizedPriority);
    }

    const whereClause = `WHERE ${conditions.join(' AND ')}`;

    // Total count query for pagination
    const countSql = `SELECT COUNT(*)::int AS total FROM waste_reports r ${whereClause}`;
    const countResult = await query(countSql, params);
    const total = countResult.rows[0]?.total ?? 0;

    const offset = (page - 1) * limit;
    const dataParams = [...params, limit, offset];
    const dataSql = `
      SELECT 
        r.id,
        r.report_number,
        r.reporter_id,
        r.ward_id,
        w.name AS ward_name,
        w.ward_number,
        r.bin_id,
        b.bin_code,
        r.category_id,
        c.name AS category_name,
        c.color_code AS category_color,
        r.latitude,
        r.longitude,
        r.address_description,
        r.description,
        r.photo_url,
        r.status,
        r.priority,
        r.resolved_at,
        r.created_at,
        r.updated_at
      FROM waste_reports r
      LEFT JOIN wards w ON r.ward_id = w.id
      LEFT JOIN bins b ON r.bin_id = b.id
      LEFT JOIN waste_categories c ON r.category_id = c.id
      ${whereClause}
      ORDER BY r.created_at DESC
      LIMIT $${paramIdx++} OFFSET $${paramIdx++}
    `;

    const dataResult = await query(dataSql, dataParams);
    const totalPages = Math.ceil(total / limit);

    res.status(200).json({
      status: 'success',
      data: dataResult.rows,
      pagination: {
        page,
        limit,
        total,
        totalPages,
      },
    });
  } catch (err) {
    next(err);
  }
}

/**
 * Get a single waste report by ID.
 * Returns HTTP 404 if not found or if soft-deleted.
 */
export async function getReportById(req, res, next) {
  try {
    const { id } = req.params;

    if (!isValidUUID(id)) {
      const err = new Error('Invalid report ID format. Expected a valid UUID.');
      err.statusCode = 400;
      return next(err);
    }

    const sql = `
      SELECT 
        r.id,
        r.report_number,
        r.reporter_id,
        r.ward_id,
        w.name AS ward_name,
        w.ward_number,
        r.bin_id,
        b.bin_code,
        r.category_id,
        c.name AS category_name,
        c.color_code AS category_color,
        r.latitude,
        r.longitude,
        r.address_description,
        r.description,
        r.photo_url,
        r.status,
        r.priority,
        r.resolved_at,
        r.created_at,
        r.updated_at
      FROM waste_reports r
      LEFT JOIN wards w ON r.ward_id = w.id
      LEFT JOIN bins b ON r.bin_id = b.id
      LEFT JOIN waste_categories c ON r.category_id = c.id
      WHERE r.id = $1 AND r.deleted_at IS NULL
    `;

    const result = await query(sql, [id]);

    if (result.rows.length === 0) {
      const err = new Error('Waste report not found');
      err.statusCode = 404;
      return next(err);
    }

    res.status(200).json({
      status: 'success',
      data: result.rows[0],
    });
  } catch (err) {
    next(err);
  }
}