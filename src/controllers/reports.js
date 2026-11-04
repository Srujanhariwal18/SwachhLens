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
 * Allowed status transitions for the waste report lifecycle.
 *
 * Permitted transitions:
 *   submitted   -> verified, rejected
 *   verified    -> assigned, rejected
 *   assigned    -> in_progress
 *   in_progress -> resolved
 *
 * Terminal statuses: resolved, rejected (no further transitions permitted).
 *
 * Note: 'assigned -> verified' is part of the assignment-cancellation workflow
 * and is explicitly forbidden as an unrestricted status update on this endpoint.
 */
export const ALLOWED_STATUS_TRANSITIONS = {
  submitted: new Set(['verified', 'rejected']),
  verified: new Set(['assigned', 'rejected']),
  assigned: new Set(['in_progress']),
  in_progress: new Set(['resolved']),
  resolved: new Set([]),
  rejected: new Set([]),
};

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

    if (ward_id && ward_id !== 'all' && ward_id !== '') {
      const rawWardIds = Array.isArray(ward_id)
        ? ward_id
        : (typeof ward_id === 'string' && ward_id.includes(',') ? ward_id.split(',').map((s) => s.trim()) : [ward_id]);
      const wardIds = rawWardIds.filter(Boolean);

      if (wardIds.length > 0) {
        for (const wid of wardIds) {
          if (!isValidUUID(wid)) {
            const err = new Error('Invalid ward_id filter. Expected a valid UUID.');
            err.statusCode = 400;
            return next(err);
          }
        }

        if (wardIds.length === 1) {
          conditions.push(`r.ward_id = $${paramIdx++}`);
          params.push(wardIds[0]);
        } else {
          conditions.push(`r.ward_id = ANY($${paramIdx++}::uuid[])`);
          params.push(wardIds);
        }
      }
    }

    if (category_id && category_id !== 'all' && category_id !== '') {
      if (!isValidUUID(category_id)) {
        const err = new Error('Invalid category_id filter. Expected a valid UUID.');
        err.statusCode = 400;
        return next(err);
      }
      conditions.push(`r.category_id = $${paramIdx++}`);
      params.push(category_id);
    }

    if (reporter_id && reporter_id !== 'all' && reporter_id !== '') {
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
        rep.full_name AS reporter_name,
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
      LEFT JOIN profiles rep ON r.reporter_id = rep.id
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
        rep.full_name AS reporter_name,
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
        r.updated_at,
        ca.id AS assignment_id,
        dp.full_name AS driver_name,
        v.vehicle_number AS vehicle_registration,
        rec.after_photo_url AS proof_photo_url,
        rec.weight_collected_kg AS proof_weight_kg,
        rec.weight_collected_kg,
        rec.driver_notes AS proof_notes,
        (
          SELECT reason 
          FROM report_status_history 
          WHERE report_id = r.id AND new_status = 'rejected' 
          ORDER BY created_at DESC 
          LIMIT 1
        ) AS rejection_reason
      FROM waste_reports r
      LEFT JOIN wards w ON r.ward_id = w.id
      LEFT JOIN bins b ON r.bin_id = b.id
      LEFT JOIN waste_categories c ON r.category_id = c.id
      LEFT JOIN profiles rep ON r.reporter_id = rep.id
      LEFT JOIN LATERAL (
        SELECT id, driver_id, vehicle_id 
        FROM collection_assignments 
        WHERE report_id = r.id 
        ORDER BY created_at DESC 
        LIMIT 1
      ) ca ON true
      LEFT JOIN profiles dp ON ca.driver_id = dp.id
      LEFT JOIN collection_vehicles v ON ca.vehicle_id = v.id
      LEFT JOIN collection_records rec ON rec.assignment_id = ca.id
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

/**
 * Update report status adhering to the permitted transition matrix.
 * Atomically updates waste_reports and records audit history in report_status_history.
 * Uses SELECT ... FOR UPDATE and conditional updates to safeguard against race conditions.
 */
export async function updateReportStatus(req, res, next) {
  try {
    const { id } = req.params;
    const { status: requestedStatus, reason } = req.body || {};

    // 1. Validate report ID format
    if (!isValidUUID(id)) {
      const err = new Error('Invalid report ID format. Expected a valid UUID.');
      err.statusCode = 400;
      return next(err);
    }

    // 2. Validate requested status
    if (typeof requestedStatus !== 'string') {
      const err = new Error(
        `Invalid or missing status. Allowed values: ${[...ALLOWED_STATUSES].join(', ')}.`
      );
      err.statusCode = 400;
      return next(err);
    }

    const newStatus = requestedStatus.trim().toLowerCase();
    if (!ALLOWED_STATUSES.has(newStatus)) {
      const err = new Error(
        `Invalid status. Allowed values: ${[...ALLOWED_STATUSES].join(', ')}.`
      );
      err.statusCode = 400;
      return next(err);
    }

    // 3. Validate rejection reason when rejecting
    if (newStatus === 'rejected') {
      if (typeof reason !== 'string' || reason.trim().length === 0) {
        const err = new Error('A non-empty reason is required when rejecting a report.');
        err.statusCode = 400;
        return next(err);
      }
    }

    const trimmedReason = typeof reason === 'string' && reason.trim().length > 0 ? reason.trim() : null;

    // 4. Identity safeguards (Phase 3)
    // Production strictly requires authenticated identity; dev/test allows fallback actor ID.
    let actorId = req.user?.id;
    if (!actorId) {
      if (process.env.NODE_ENV === 'production') {
        const authErr = new Error('Authentication required. Status changes require verified staff/supervisor authentication.');
        authErr.statusCode = 401;
        return next(authErr);
      }
      actorId = req.body?.changed_by;
    }

    if (actorId && !isValidUUID(actorId)) {
      const err = new Error('Invalid changed_by format. Expected a valid UUID.');
      err.statusCode = 400;
      return next(err);
    }

    // 5. Atomic state transition using row-level locking
    const updatedReport = await withTransaction(async (client) => {
      // Lock the report row for update to serialize concurrent transitions
      const selectSql = `
        SELECT id, status, deleted_at FROM waste_reports
        WHERE id = $1
        FOR UPDATE
      `;
      const selectResult = await client.query(selectSql, [id]);

      if (selectResult.rows.length === 0) {
        const err = new Error('Waste report not found');
        err.statusCode = 404;
        throw err;
      }

      const currentReport = selectResult.rows[0];

      // Exclude soft-deleted reports
      if (currentReport.deleted_at !== null) {
        const err = new Error('Waste report not found');
        err.statusCode = 404;
        throw err;
      }

      const currentStatus = currentReport.status;
      const allowedNextStatuses = ALLOWED_STATUS_TRANSITIONS[currentStatus];

      if (!allowedNextStatuses || !allowedNextStatuses.has(newStatus)) {
        const err = new Error(
          `Cannot transition report from '${currentStatus}' to '${newStatus}'. Permitted transitions from '${currentStatus}': ${
            allowedNextStatuses && allowedNextStatuses.size > 0 ? [...allowedNextStatuses].join(', ') : 'none (terminal status)'
          }.`
        );
        err.statusCode = 409;
        throw err;
      }

      // Update waste_reports with conditional status match
      let updateSql;
      let updateParams;

      if (newStatus === 'resolved') {
        updateSql = `
          UPDATE waste_reports
          SET status = $1, resolved_at = NOW(), updated_at = NOW()
          WHERE id = $2 AND status = $3 AND deleted_at IS NULL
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
        updateParams = [newStatus, id, currentStatus];
      } else {
        updateSql = `
          UPDATE waste_reports
          SET status = $1, updated_at = NOW()
          WHERE id = $2 AND status = $3 AND deleted_at IS NULL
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
        updateParams = [newStatus, id, currentStatus];
      }

      const updateResult = await client.query(updateSql, updateParams);

      if (updateResult.rows.length === 0) {
        const conflictErr = new Error('Concurrent status modification detected. Please re-fetch the report and try again.');
        conflictErr.statusCode = 409;
        throw conflictErr;
      }

      const report = updateResult.rows[0];

      // Insert audit history entry (compatible with prevent_audit_tampering append-only trigger)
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
        currentStatus,
        newStatus,
        actorId || null,
        trimmedReason || `Status changed from ${currentStatus} to ${newStatus}`,
      ]);

      return report;
    });

    res.status(200).json({
      status: 'success',
      data: updatedReport,
    });
  } catch (err) {
    next(err);
  }
}
const ADMIN_EMAILS = ['srujanhariwal464@gmail.com', 'admin@ecowatch.com'];

/**
 * GET /api/v1/reports/me
 * Return current authenticated user profile.
 */
export async function getCurrentProfile(req, res, next) {
  try {
    const actor = req.user;
    if (!actor || !actor.id) {
      const err = new Error('Authentication required. Valid authenticated credentials are required.');
      err.statusCode = 401;
      return next(err);
    }

    const result = await query(
      'SELECT id, clerk_user_id, email, full_name, role, ward_id, is_active, created_at, updated_at FROM profiles WHERE id = $1',
      [actor.id]
    );

    if (result.rows.length === 0) {
      const err = new Error('User profile not found.');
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

/**
 * POST /api/v1/reports/sync-profile
 * Idempotently establish or fetch user profile from verified Clerk token.
 */
export async function syncProfile(req, res, next) {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader) {
      const err = new Error('Authentication required.');
      err.statusCode = 401;
      return next(err);
    }

    let clerkUserId = null;
    let verifiedEmail = null;
    const token = authHeader.replace(/^Bearer\s+/i, '').trim();
    if (isValidUUID(token) && process.env.NODE_ENV !== 'production') {
      clerkUserId = 'clerk_' + token;
    } else {
      const { verifyClerkToken } = await import('../middlewares/auth.js');
      const verified = await verifyClerkToken(token);
      clerkUserId = verified?.sub || null;
      if (typeof verified?.email === 'string') {
        verifiedEmail = verified.email.toLowerCase().trim();
      } else if (typeof verified?.primary_email_address === 'string') {
        verifiedEmail = verified.primary_email_address.toLowerCase().trim();
      }
    }

    if (!clerkUserId) {
      const err = new Error('Invalid token: missing subject claim.');
      err.statusCode = 401;
      return next(err);
    }

    const email = (req.body?.email || '').trim().toLowerCase();
    const fullName = (req.body?.fullName || req.body?.full_name || 'Civic User').trim();
    const phoneNumber = req.body?.phoneNumber || req.body?.phone_number || null;

    const existing = await query(
      'SELECT id, clerk_user_id, email, full_name, role, ward_id, is_active, created_at, updated_at FROM profiles WHERE clerk_user_id = $1',
      [clerkUserId]
    );

    if (existing.rows.length > 0) {
      return res.status(200).json({
        status: 'success',
        data: existing.rows[0],
      });
    }

    // Security hardening: Privileged roles cannot be self-assigned via unverified body payload.
    // Admin role requires explicit verification from cryptographic token claims or webhook.
    const isAdmin = Boolean(verifiedEmail && ADMIN_EMAILS.includes(verifiedEmail));
    const assignedRole = isAdmin ? 'admin' : 'citizen';

    const insertSql = `
      INSERT INTO profiles (
        clerk_user_id,
        email,
        full_name,
        phone_number,
        role,
        is_active
      )
      VALUES ($1, $2, $3, $4, $5, TRUE)
      ON CONFLICT (clerk_user_id) DO UPDATE
      SET
        email = EXCLUDED.email,
        full_name = EXCLUDED.full_name,
        updated_at = NOW()
      RETURNING id, clerk_user_id, email, full_name, role, ward_id, is_active, created_at, updated_at
    `;

    const inserted = await query(insertSql, [
      clerkUserId,
      email || ('user_' + clerkUserId + '@ecowatch.local'),
      fullName,
      phoneNumber,
      assignedRole,
    ]);

    res.status(200).json({
      status: 'success',
      data: inserted.rows[0],
    });
  } catch (err) {
    next(err);
  }
}

/**
 * GET /api/v1/reports/export/csv
 * Export non-deleted reports as downloadable CSV with incident details.
 */
export async function exportReportsCsv(req, res, next) {
  try {
    const sql = `
      SELECT 
        r.id,
        r.report_number,
        r.status,
        r.priority,
        c.name AS category_name,
        w.name AS ward_name,
        w.ward_number,
        r.address_description,
        r.latitude,
        r.longitude,
        rep.full_name AS reporter_name,
        r.created_at,
        r.resolved_at
      FROM waste_reports r
      LEFT JOIN wards w ON r.ward_id = w.id
      LEFT JOIN waste_categories c ON r.category_id = c.id
      LEFT JOIN profiles rep ON r.reporter_id = rep.id
      WHERE r.deleted_at IS NULL
      ORDER BY r.created_at DESC
    `;
    const result = await query(sql);

    const headers = [
      'Report Number',
      'Status',
      'Priority',
      'Category',
      'Ward',
      'Ward Number',
      'Address',
      'Latitude',
      'Longitude',
      'Reporter',
      'Created At',
      'Resolved At'
    ];

    const escapeCsv = (val) => {
      if (val === null || val === undefined) return '';
      const str = String(val);
      if (str.includes(',') || str.includes('"') || str.includes('\n')) {
        return `"${str.replace(/"/g, '""')}"`;
      }
      return str;
    };

    const rows = [headers.join(',')];
    for (const r of result.rows) {
      rows.push([
        escapeCsv(r.report_number),
        escapeCsv(r.status),
        escapeCsv(r.priority),
        escapeCsv(r.category_name),
        escapeCsv(r.ward_name),
        escapeCsv(r.ward_number),
        escapeCsv(r.address_description),
        escapeCsv(r.latitude),
        escapeCsv(r.longitude),
        escapeCsv(r.reporter_name),
        escapeCsv(r.created_at instanceof Date ? r.created_at.toISOString() : r.created_at),
        escapeCsv(r.resolved_at instanceof Date ? r.resolved_at.toISOString() : r.resolved_at)
      ].join(','));
    }

    const csvContent = rows.join('\r\n');
    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', 'attachment; filename="reports-export.csv"');
    res.status(200).send(csvContent);
  } catch (err) {
    next(err);
  }
}
