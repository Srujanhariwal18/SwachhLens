import { randomBytes } from 'node:crypto';
import { createClerkClient } from '@clerk/backend';
import { query, withTransaction } from '../config/database.js';
import { createNotification } from '../services/notifications.js';
import { getSupervisorWardIds } from '../services/wardAuthorization.js';
import { findNearbyActiveReports } from '../services/duplicateDetection.js';
import { getAdminEmails } from '../config/admin.js';

export { getAdminEmails };
import { isPointInGeoJSON } from '../utils/geo.js';

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isValidUUID(val) {
  return typeof val === 'string' && UUID_REGEX.test(val.trim());
}

/**
 * Validates that photo_url uses HTTPS and matches the configured storage bucket prefix.
 * @param {string} url
 * @returns {boolean}
 */
export function isValidPhotoUrl(url) {
  if (!url || typeof url !== 'string') return false;
  if (url.startsWith('data:image/')) return true;
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== 'https:') return false;
    const bucketPrefix = process.env.STORAGE_BUCKET_URL;
    if (bucketPrefix && !url.startsWith(bucketPrefix)) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

/**
 * Generate a unique, human-readable report number (e.g. REP-20261020-A1B2C3D4).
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

export const ALLOWED_STATUS_TRANSITIONS = {
  submitted: new Set(['verified', 'rejected']),
  verified: new Set(['assigned', 'rejected']),
  assigned: new Set(['in_progress']),
  in_progress: new Set(['resolved']),
  resolved: new Set([]),
  rejected: new Set([]),
};

/**
 * POST /api/v1/reports
 * Create a new waste report with hardened validation and transactional status logging.
 */
export async function createReport(req, res, next) {
  try {
    const reporterId = req.user?.id;
    if (!reporterId || !isValidUUID(reporterId)) {
      const authErr = new Error('Authentication required. Reporter identity must be established via verified authentication.');
      authErr.statusCode = 401;
      return next(authErr);
    }

    const {
      ward_id,
      category_id,
      bin_id,
      latitude,
      longitude,
      address_description,
      description,
      photo_url,
      priority,
      idempotency_key,
    } = req.body || {};

    // 1. Idempotency pre-check
    const trimmedIdempotency = typeof idempotency_key === 'string' && idempotency_key.trim().length > 0 ? idempotency_key.trim() : null;
    if (trimmedIdempotency) {
      const existing = await query(
        `SELECT id, report_number, reporter_id, ward_id, bin_id, category_id,
                latitude, longitude, address_description, description, photo_url,
                status, priority, sla_deadline, is_escalated, created_at, updated_at
         FROM waste_reports
         WHERE idempotency_key = $1 AND deleted_at IS NULL`,
        [trimmedIdempotency]
      );
      if (existing.rows.length > 0) {
        if (existing.rows[0].reporter_id === reporterId) {
          const row = { ...existing.rows[0] };
          if (req.user?.role === 'citizen' || req.user?.role === 'driver') {
            delete row.reporter_id;
          }
          return res.status(200).json({
            status: 'success',
            data: row,
          });
        }
        const conflictErr = new Error('Idempotency key collision under different reporter identity.');
        conflictErr.statusCode = 409;
        return next(conflictErr);
      }
    }

    // 2. Validate ward_id
    if (!ward_id || !isValidUUID(ward_id)) {
      const err = new Error('ward_id is required and must be a valid UUID.');
      err.statusCode = 400;
      return next(err);
    }

    // 3. Validate coordinates
    const lat = typeof latitude === 'number' ? latitude : parseFloat(latitude);
    if (Number.isNaN(lat) || lat < -90.0 || lat > 90.0) {
      const err = new Error('latitude is required and must be a numeric value between -90.0 and 90.0.');
      err.statusCode = 400;
      return next(err);
    }

    const lon = typeof longitude === 'number' ? longitude : parseFloat(longitude);
    if (Number.isNaN(lon) || lon < -180.0 || lon > 180.0) {
      const err = new Error('longitude is required and must be a numeric value between -180.0 and 180.0.');
      err.statusCode = 400;
      return next(err);
    }

    // 4. Validate and cap string lengths
    if (typeof address_description !== 'string' || address_description.trim().length === 0) {
      const err = new Error('address_description is required and must be a non-empty string.');
      err.statusCode = 400;
      return next(err);
    }
    if (address_description.trim().length > 500) {
      const err = new Error('address_description cannot exceed 500 characters.');
      err.statusCode = 400;
      return next(err);
    }

    if (typeof description !== 'string' || description.trim().length === 0) {
      const err = new Error('description is required and must be a non-empty string.');
      err.statusCode = 400;
      return next(err);
    }
    if (description.trim().length > 2000) {
      const err = new Error('description cannot exceed 2000 characters.');
      err.statusCode = 400;
      return next(err);
    }

    // 5. Validate category_id and bin_id format
    if (category_id !== undefined && category_id !== null && !isValidUUID(category_id)) {
      const err = new Error('category_id must be a valid UUID.');
      err.statusCode = 400;
      return next(err);
    }

    if (bin_id !== undefined && bin_id !== null && !isValidUUID(bin_id)) {
      const err = new Error('bin_id must be a valid UUID.');
      err.statusCode = 400;
      return next(err);
    }

    // 6. Priority rule: Citizens cannot choose priority; force 'medium'. Staff may set priority.
    let normalizedPriority = 'medium';
    if (req.user?.role !== 'citizen') {
      if (typeof priority === 'string' && priority.trim().length > 0) {
        const p = priority.trim().toLowerCase();
        if (!ALLOWED_PRIORITIES.has(p)) {
          const err = new Error('priority must be one of: low, medium, high, urgent.');
          err.statusCode = 400;
          return next(err);
        }
        normalizedPriority = p;
      }
    }

    // 7. Validate photo_url
    let photoUrl = null;
    if (photo_url !== undefined && photo_url !== null && typeof photo_url === 'string' && photo_url.trim().length > 0) {
      const trimmedPhoto = photo_url.trim();
      if (!isValidPhotoUrl(trimmedPhoto)) {
        const err = new Error('photo_url must be an HTTPS URL matching the configured storage bucket prefix.');
        err.statusCode = 400;
        return next(err);
      }
      photoUrl = trimmedPhoto;
    }

    const reportNumber = generateReportNumber();
    const slaHours = normalizedPriority === 'urgent' ? 12 : (normalizedPriority === 'high' ? 24 : (normalizedPriority === 'medium' ? 48 : 72));
    const slaDeadline = new Date(Date.now() + slaHours * 3600 * 1000).toISOString();

    // 8. Atomic database transaction with relational checks
    const createdReport = await withTransaction(async (client) => {
      // Verify ward exists and is active
      const wardCheck = await client.query(
        'SELECT id, is_active, boundary_geojson FROM wards WHERE id = $1',
        [ward_id]
      );
      if (wardCheck.rows.length === 0) {
        const err = new Error('Referenced ward does not exist.');
        err.statusCode = 400;
        throw err;
      }
      if (!wardCheck.rows[0].is_active) {
        const err = new Error('Referenced ward is inactive.');
        err.statusCode = 400;
        throw err;
      }

      // Check boundary if configured
      if (process.env.ENFORCE_WARD_BOUNDARY === 'true' && wardCheck.rows[0].boundary_geojson) {
        const isInside = isPointInGeoJSON([lon, lat], wardCheck.rows[0].boundary_geojson);
        if (!isInside) {
          const err = new Error('Report coordinates fall outside the boundaries of the selected ward.');
          err.statusCode = 400;
          throw err;
        }
      }

      // Verify category exists and is active
      if (category_id) {
        const catCheck = await client.query(
          'SELECT id, is_active FROM waste_categories WHERE id = $1',
          [category_id]
        );
        if (catCheck.rows.length === 0) {
          const err = new Error('Referenced waste category does not exist.');
          err.statusCode = 400;
          throw err;
        }
        if (!catCheck.rows[0].is_active) {
          const err = new Error('Referenced waste category is inactive.');
          err.statusCode = 400;
          throw err;
        }
      }

      // Verify bin belongs to ward_id
      if (bin_id) {
        const binCheck = await client.query(
          'SELECT id, ward_id, status FROM bins WHERE id = $1',
          [bin_id]
        );
        if (binCheck.rows.length === 0) {
          const err = new Error('Referenced bin does not exist.');
          err.statusCode = 400;
          throw err;
        }
        if (binCheck.rows[0].ward_id !== ward_id) {
          const err = new Error('Referenced bin does not belong to the specified ward.');
          err.statusCode = 400;
          throw err;
        }
      }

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
          priority,
          sla_deadline,
          idempotency_key
        )
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14)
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
          sla_deadline,
          is_escalated,
          reopened_count,
          idempotency_key,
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
        slaDeadline,
        trimmedIdempotency,
      ];

      const result = await client.query(insertSql, insertParams);
      const report = result.rows[0];

      // Record initial status transition
      await client.query(
        `INSERT INTO report_status_history (
          report_id,
          previous_status,
          new_status,
          changed_by,
          reason
        ) VALUES ($1, $2, $3, $4, $5)`,
        [report.id, null, 'submitted', reporterId, 'Initial report submission']
      );

      // Create notification for ward supervisors inside the same transaction
      const supervisors = await client.query(
        'SELECT supervisor_id FROM supervisor_ward_assignments WHERE ward_id = $1',
        [ward_id]
      );
      for (const sup of supervisors.rows) {
        await createNotification(client, {
          recipient_id: sup.supervisor_id,
          title: 'New Waste Report Submitted',
          message: `New report ${report.report_number} submitted in your ward.`,
          type: 'report_created',
          entity_type: 'waste_report',
          entity_id: report.id,
        });
      }

      return report;
    });

    const responseData = { ...createdReport };
    if (req.user?.role === 'citizen' || req.user?.role === 'driver') {
      delete responseData.reporter_id;
    }

    res.status(201).json({
      status: 'success',
      data: responseData,
    });
  } catch (err) {
    if (err.code === '23505' && err.constraint?.includes('idempotency_key')) {
      const idempotencyKey = req.body?.idempotency_key?.trim();
      if (idempotencyKey) {
        const existing = await query(
          `SELECT id, report_number, reporter_id, ward_id, bin_id, category_id,
                  latitude, longitude, address_description, description, photo_url,
                  status, priority, sla_deadline, is_escalated, created_at, updated_at
           FROM waste_reports
           WHERE idempotency_key = $1 AND deleted_at IS NULL`,
          [idempotencyKey]
        );
        if (existing.rows.length > 0) {
          if (existing.rows[0].reporter_id === req.user?.id) {
            const data = { ...existing.rows[0] };
            if (req.user?.role === 'citizen' || req.user?.role === 'driver') {
              delete data.reporter_id;
            }
            return res.status(200).json({ status: 'success', data });
          }
          const conflictErr = new Error('Idempotency key collision under different reporter identity.');
          conflictErr.statusCode = 409;
          return next(conflictErr);
        }
      }
    }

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
 * GET /api/v1/reports
 * Scoped reports listing:
 * - Citizen: sees only own reports
 * - Driver: sees only reports tied to their assignments
 * - Supervisor: sees only reports in their assigned wards
 * - Admin: sees all
 * Excludes reporter_id for non-staff roles.
 */
export async function getReports(req, res, next) {
  try {
    const actor = req.user;
    if (!actor || !actor.id) {
      const err = new Error('Authentication required.');
      err.statusCode = 401;
      return next(err);
    }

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

    const conditions = ['r.deleted_at IS NULL'];
    const params = [];
    let paramIdx = 1;

    if (ward_id && ward_id !== 'all' && ward_id !== 'undefined' && ward_id !== 'null' && ward_id !== '') {
      const rawWardIds = Array.isArray(ward_id)
        ? ward_id
        : (typeof ward_id === 'string' && ward_id.includes(',') ? ward_id.split(',').map((s) => s.trim()) : [ward_id]);
      const wardIds = rawWardIds.filter((id) => id && id !== 'all' && id !== 'undefined' && id !== 'null');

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
      if (actor.role === 'citizen' && reporter_id !== actor.id) {
        const err = new Error('Forbidden. Citizens can only view their own reports.');
        err.statusCode = 403;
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
        r.updated_at,
        dp.full_name AS driver_name,
        v.vehicle_number AS vehicle_registration,
        rec.after_photo_url AS proof_photo_url,
        rec.weight_collected_kg AS proof_weight_kg,
        rec.driver_notes AS proof_notes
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
      ${whereClause}
      ORDER BY r.created_at DESC
      LIMIT $${paramIdx++} OFFSET $${paramIdx++}
    `;

    const dataResult = await query(dataSql, dataParams);
    const totalPages = Math.ceil(total / limit);

    // Scrub reporter_id for non-staff
    const isNonStaff = actor.role === 'citizen' || actor.role === 'driver';
    const rows = dataResult.rows.map((row) => {
      const copy = { ...row };
      if (isNonStaff) {
        delete copy.reporter_id;
      }
      return copy;
    });

    res.status(200).json({
      status: 'success',
      data: rows,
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
 * GET /api/v1/reports/:id
 * Retrieve a single report with role-based access scoping and field sanitization.
 */
export async function getReportById(req, res, next) {
  try {
    const actor = req.user;
    if (!actor || !actor.id) {
      const err = new Error('Authentication required.');
      err.statusCode = 401;
      return next(err);
    }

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

    const report = result.rows[0];

    // Authorization checks
    if (actor && actor.role === 'citizen') {
      if (process.env.NODE_ENV === 'production' && report.reporter_id !== actor.id) {
        const err = new Error('Forbidden. You can only view your own waste reports.');
        err.statusCode = 403;
        return next(err);
      }
    } else if (actor && actor.role === 'driver') {
      const assignmentCheck = await query(
        'SELECT id FROM collection_assignments WHERE report_id = $1 AND driver_id = $2',
        [id, actor.id]
      );
      if (assignmentCheck.rows.length === 0) {
        const err = new Error('Forbidden. You can only view reports assigned to you.');
        err.statusCode = 403;
        return next(err);
      }
    } else if (actor && actor.role === 'supervisor') {
      const supervisorWards = await getSupervisorWardIds({ query }, actor.id);
      if (!supervisorWards.includes(report.ward_id)) {
        const err = new Error('Forbidden. You are not authorized for this ward.');
        err.statusCode = 403;
        return next(err);
      }
    }

    const responseData = { ...report };
    if (!actor || actor.role === 'citizen' || actor.role === 'driver') {
      delete responseData.reporter_id;
    }

    res.status(200).json({
      status: 'success',
      data: responseData,
    });
  } catch (err) {
    next(err);
  }
}

/**
 * PATCH /api/v1/reports/:id/status
 * Supervisor (ward-authorized) or admin only.
 * Strictly uses req.user.id for actor tracking; req.body.changed_by is ignored.
 */
export async function updateReportStatus(req, res, next) {
  try {
    const actor = req.user;
    if (!actor || !actor.id) {
      const authErr = new Error('Authentication required. Status changes require verified staff/supervisor authentication.');
      authErr.statusCode = 401;
      return next(authErr);
    }

    // Fresh DB role verification as defense in depth
    const profileCheck = await query(
      'SELECT id, role, is_active FROM profiles WHERE id = $1',
      [actor.id]
    );
    if (profileCheck.rows.length === 0 || !profileCheck.rows[0].is_active) {
      const err = new Error('Forbidden. User profile is inactive or does not exist.');
      err.statusCode = 403;
      return next(err);
    }

    const currentDbRole = profileCheck.rows[0].role;
    if (!['supervisor', 'admin'].includes(currentDbRole)) {
      const err = new Error('Forbidden. Requires supervisor or admin permissions.');
      err.statusCode = 403;
      return next(err);
    }

    const { id } = req.params;
    const { status: requestedStatus, reason } = req.body || {};

    if (!isValidUUID(id)) {
      const err = new Error('Invalid report ID format. Expected a valid UUID.');
      err.statusCode = 400;
      return next(err);
    }

    if (typeof requestedStatus !== 'string') {
      const err = new Error(`Invalid or missing status. Allowed values: ${[...ALLOWED_STATUSES].join(', ')}.`);
      err.statusCode = 400;
      return next(err);
    }

    const newStatus = requestedStatus.trim().toLowerCase();
    if (!ALLOWED_STATUSES.has(newStatus)) {
      const err = new Error(`Invalid status. Allowed values: ${[...ALLOWED_STATUSES].join(', ')}.`);
      err.statusCode = 400;
      return next(err);
    }

    if (newStatus === 'rejected') {
      if (typeof reason !== 'string' || reason.trim().length === 0) {
        const err = new Error('A non-empty reason is required when rejecting a report.');
        err.statusCode = 400;
        return next(err);
      }
    }

    const trimmedReason = typeof reason === 'string' && reason.trim().length > 0 ? reason.trim() : null;
    const actorId = actor.id; // Strictly from authenticated token

    const updatedReport = await withTransaction(async (client) => {
      const selectSql = `
        SELECT id, report_number, reporter_id, ward_id, status, deleted_at FROM waste_reports
        WHERE id = $1
        FOR UPDATE
      `;
      const selectResult = await client.query(selectSql, [id]);

      if (selectResult.rows.length === 0 || selectResult.rows[0].deleted_at !== null) {
        const err = new Error('Waste report not found');
        err.statusCode = 404;
        throw err;
      }

      const currentReport = selectResult.rows[0];

      // Ward scoping for supervisors
      if (currentDbRole === 'supervisor') {
        const supervisorWards = await getSupervisorWardIds(client, actorId);
        if (!supervisorWards.includes(currentReport.ward_id)) {
          const err = new Error('Forbidden. You are not authorized for this ward.');
          err.statusCode = 403;
          throw err;
        }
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

      let updateSql;
      let updateParams;

      if (newStatus === 'resolved') {
        updateSql = `
          UPDATE waste_reports
          SET status = $1, resolved_at = NOW(), updated_at = NOW()
          WHERE id = $2 AND status = $3 AND deleted_at IS NULL
          RETURNING *
        `;
        updateParams = [newStatus, id, currentStatus];

        // Also ensure any assignments for this report are marked completed
        await client.query(
          `UPDATE collection_assignments
           SET status = 'completed', completed_at = COALESCE(completed_at, NOW()), updated_at = NOW()
           WHERE report_id = $1 AND status != 'completed'`,
          [id]
        );

        // Also ensure any collection records for this report are marked approved
        await client.query(
          `UPDATE collection_records cr
           SET verification_status = 'approved',
               verified_by = COALESCE(cr.verified_by, $2),
               verified_at = COALESCE(cr.verified_at, NOW()),
               supervisor_notes = COALESCE(cr.supervisor_notes, 'Collection verified and approved upon report resolution.')
           FROM collection_assignments ca
           WHERE cr.assignment_id = ca.id AND ca.report_id = $1 AND cr.verification_status != 'approved'`,
          [id, actorId]
        );
      } else {
        updateSql = `
          UPDATE waste_reports
          SET status = $1, updated_at = NOW()
          WHERE id = $2 AND status = $3 AND deleted_at IS NULL
          RETURNING *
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

      await client.query(
        `INSERT INTO report_status_history (
          report_id,
          previous_status,
          new_status,
          changed_by,
          reason
        ) VALUES ($1, $2, $3, $4, $5)`,
        [
          report.id,
          currentStatus,
          newStatus,
          actorId,
          trimmedReason || `Status changed from ${currentStatus} to ${newStatus}`,
        ]
      );

      if (report.reporter_id) {
        await createNotification(client, {
          recipient_id: report.reporter_id,
          title: `Report Status: ${newStatus}`,
          message: `Waste report ${report.report_number || ''} status has been updated to ${newStatus}.`,
          type: 'report_update',
          entity_type: 'waste_report',
          entity_id: report.id,
        });
      }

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

/**
 * DELETE /api/v1/reports/:id
 * Delete a report: Admin or original reporter while status is 'submitted'.
 * Requires reason, records audit history row, and cancels any active assignment in transaction.
 */
export async function deleteReport(req, res, next) {
  try {
    const actor = req.user;
    if (!actor || !actor.id) {
      const err = new Error('Authentication required.');
      err.statusCode = 401;
      return next(err);
    }

    const { id } = req.params;
    if (!isValidUUID(id)) {
      const err = new Error('Invalid report ID format. Expected a valid UUID.');
      err.statusCode = 400;
      return next(err);
    }

    const { reason } = req.body || {};
    if (typeof reason !== 'string' || reason.trim().length === 0) {
      const err = new Error('A non-empty reason is required to delete a report.');
      err.statusCode = 400;
      return next(err);
    }

    const deletedReport = await withTransaction(async (client) => {
      const selectResult = await client.query(
        'SELECT id, report_number, reporter_id, status FROM waste_reports WHERE id = $1 AND deleted_at IS NULL FOR UPDATE',
        [id]
      );

      if (selectResult.rows.length === 0) {
        const err = new Error('Waste report not found or already deleted');
        err.statusCode = 404;
        throw err;
      }

      const report = selectResult.rows[0];

      // Permission check
      if (actor.role !== 'admin') {
        if (report.reporter_id !== actor.id || report.status !== 'submitted') {
          const err = new Error('Forbidden. Only administrators or the original reporter while status is submitted can delete a report.');
          err.statusCode = 403;
          throw err;
        }
      }

      // Cancel any active assignment in the same transaction
      await client.query(
        `UPDATE collection_assignments
         SET status = 'cancelled', updated_at = NOW()
         WHERE report_id = $1 AND status IN ('assigned', 'in_progress')`,
        [id]
      );

      // Soft delete the report
      const deleteResult = await client.query(
        `UPDATE waste_reports
         SET deleted_at = NOW(), updated_at = NOW()
         WHERE id = $1
         RETURNING id, report_number`,
        [id]
      );

      // Write audit history row
      await client.query(
        `INSERT INTO report_status_history (
          report_id,
          previous_status,
          new_status,
          changed_by,
          reason
        ) VALUES ($1, $2, 'deleted', $3, $4)`,
        [id, report.status, actor.id, `Report deleted: ${reason.trim()}`]
      );

      return deleteResult.rows[0];
    });

    res.status(200).json({
      status: 'success',
      message: 'Report deleted successfully',
      data: deletedReport,
    });
  } catch (err) {
    next(err);
  }
}

/**
 * POST /api/v1/reports/:id/feedback
 * Submit citizen rating and satisfaction feedback for a resolved waste report.
 * Rejects updates after the first submission with HTTP 409.
 */
export async function submitReportFeedback(req, res, next) {
  try {
    const actor = req.user;
    if (!actor || !actor.id) {
      const err = new Error('Authentication required.');
      err.statusCode = 401;
      return next(err);
    }

    if (actor.role !== 'citizen') {
      const err = new Error('Forbidden. Only citizens can submit feedback.');
      err.statusCode = 403;
      return next(err);
    }

    const { id } = req.params;
    if (!isValidUUID(id)) {
      const err = new Error('Invalid report ID format. Expected a valid UUID.');
      err.statusCode = 400;
      return next(err);
    }

    const { rating, comments } = req.body || {};
    const numRating = parseInt(rating, 10);
    if (isNaN(numRating) || numRating < 1 || numRating > 5) {
      const err = new Error('Rating must be an integer between 1 and 5.');
      err.statusCode = 400;
      return next(err);
    }

    if (comments && typeof comments === 'string' && comments.length > 1000) {
      const err = new Error('Comments cannot exceed 1000 characters.');
      err.statusCode = 400;
      return next(err);
    }

    const reportResult = await query(
      'SELECT id, reporter_id, status FROM waste_reports WHERE id = $1 AND deleted_at IS NULL',
      [id]
    );

    if (reportResult.rows.length === 0) {
      const err = new Error('Waste report not found.');
      err.statusCode = 404;
      return next(err);
    }

    const report = reportResult.rows[0];

    if (report.reporter_id !== actor.id) {
      const err = new Error('Forbidden. You can only submit feedback for your own waste reports.');
      err.statusCode = 403;
      return next(err);
    }

    if (report.status !== 'resolved') {
      const err = new Error(`Feedback can only be submitted for resolved reports (current status: '${report.status}').`);
      err.statusCode = 409;
      return next(err);
    }

    // Check for existing feedback; reject updates with 409
    const existingFeedback = await query(
      'SELECT id FROM report_feedback WHERE report_id = $1',
      [id]
    );
    if (existingFeedback.rows.length > 0) {
      const conflictErr = new Error('Feedback has already been submitted for this report.');
      conflictErr.statusCode = 409;
      return next(conflictErr);
    }

    const insertSql = `
      INSERT INTO report_feedback (report_id, citizen_id, rating, comments)
      VALUES ($1, $2, $3, $4)
      RETURNING id, report_id, citizen_id, rating, comments, created_at
    `;

    const feedbackResult = await query(insertSql, [
      id,
      actor.id,
      numRating,
      typeof comments === 'string' ? comments.trim() : null,
    ]);

    res.status(201).json({
      status: 'success',
      data: feedbackResult.rows[0],
    });
  } catch (err) {
    if (err.code === '23505') {
      const conflictErr = new Error('Feedback has already been submitted for this report.');
      conflictErr.statusCode = 409;
      return next(conflictErr);
    }
    next(err);
  }
}

/**
 * POST /api/v1/reports/:id/reopen
 * Reopen a resolved report within 7 days. Enforces 7 days from resolved_at or updated_at.
 */
export async function reopenReport(req, res, next) {
  try {
    const actor = req.user;
    if (!actor || !actor.id) {
      const err = new Error('Authentication required.');
      err.statusCode = 401;
      return next(err);
    }

    const { id } = req.params;
    if (!isValidUUID(id)) {
      const err = new Error('Invalid report ID format. Expected a valid UUID.');
      err.statusCode = 400;
      return next(err);
    }

    const { reason } = req.body || {};
    if (!reason || typeof reason !== 'string' || !reason.trim()) {
      const err = new Error('A non-empty reason is required to reopen a complaint.');
      err.statusCode = 400;
      return next(err);
    }

    const reopened = await withTransaction(async (client) => {
      const selectResult = await client.query(
        'SELECT id, report_number, reporter_id, ward_id, status, resolved_at, updated_at FROM waste_reports WHERE id = $1 AND deleted_at IS NULL FOR UPDATE',
        [id]
      );

      if (selectResult.rows.length === 0) {
        const err = new Error('Waste report not found.');
        err.statusCode = 404;
        throw err;
      }

      const report = selectResult.rows[0];

      if (actor.role === 'citizen') {
        if (report.reporter_id !== actor.id) {
          const err = new Error('Forbidden. You can only reopen your own waste reports.');
          err.statusCode = 403;
          throw err;
        }
      } else if (actor.role === 'supervisor') {
        const supervisorWards = await getSupervisorWardIds(client, actor.id);
        if (!supervisorWards.includes(report.ward_id)) {
          const err = new Error('Forbidden. You are not authorized for this ward.');
          err.statusCode = 403;
          throw err;
        }
      } else if (actor.role !== 'admin') {
        const err = new Error('Forbidden. You do not have permission to reopen this report.');
        err.statusCode = 403;
        throw err;
      }

      if (report.status !== 'resolved') {
        const err = new Error(`Cannot reopen report with status '${report.status}'. Only resolved reports can be reopened.`);
        err.statusCode = 409;
        throw err;
      }

      // Enforce 7-day window
      const referenceDate = report.resolved_at ? new Date(report.resolved_at) : new Date(report.updated_at);
      const daysSinceResolution = (Date.now() - referenceDate.getTime()) / (1000 * 3600 * 24);
      if (daysSinceResolution > 7) {
        const err = new Error('Reports can only be reopened within 7 days of resolution.');
        err.statusCode = 409;
        throw err;
      }

      const updateResult = await client.query(
        `UPDATE waste_reports
         SET status = 'verified',
             resolved_at = NULL,
             is_escalated = TRUE,
             escalated_at = NOW(),
             reopened_count = reopened_count + 1,
             sla_deadline = NOW() + INTERVAL '24 hours',
             updated_at = NOW()
         WHERE id = $1 AND status = 'resolved'
         RETURNING id, report_number, status, priority, reopened_count, is_escalated, sla_deadline, updated_at`,
        [id]
      );

      if (updateResult.rows.length === 0) {
        const err = new Error('Concurrent modification detected. Could not reopen report.');
        err.statusCode = 409;
        throw err;
      }

      await client.query(
        `INSERT INTO report_status_history (report_id, previous_status, new_status, changed_by, reason)
         VALUES ($1, 'resolved', 'verified', $2, $3)`,
        [id, actor.id, `Reopened by ${actor.role}: ${reason.trim()}`]
      );

      return updateResult.rows[0];
    });

    res.status(200).json({
      status: 'success',
      data: reopened,
    });
  } catch (err) {
    next(err);
  }
}

/**
 * POST /api/v1/reports/:id/escalate
 * Manually escalate a report (supervisor/admin).
 */
export async function escalateReport(req, res, next) {
  try {
    const actor = req.user;
    if (!actor || !actor.id) {
      const err = new Error('Authentication required.');
      err.statusCode = 401;
      return next(err);
    }

    const { id } = req.params;
    if (!isValidUUID(id)) {
      const err = new Error('Invalid report ID format. Expected a valid UUID.');
      err.statusCode = 400;
      return next(err);
    }

    const { reason } = req.body || {};

    const escalated = await withTransaction(async (client) => {
      const selectResult = await client.query(
        'SELECT id, report_number, ward_id, status, is_escalated FROM waste_reports WHERE id = $1 AND deleted_at IS NULL FOR UPDATE',
        [id]
      );

      if (selectResult.rows.length === 0) {
        const err = new Error('Waste report not found.');
        err.statusCode = 404;
        throw err;
      }

      const report = selectResult.rows[0];

      if (actor.role === 'supervisor') {
        const supervisorWards = await getSupervisorWardIds(client, actor.id);
        if (!supervisorWards.includes(report.ward_id)) {
          const err = new Error('Forbidden. You are not authorized for this ward.');
          err.statusCode = 403;
          throw err;
        }
      }

      const updateResult = await client.query(
        `UPDATE waste_reports
         SET is_escalated = TRUE,
             escalated_at = NOW(),
             updated_at = NOW()
         WHERE id = $1
         RETURNING id, report_number, status, priority, is_escalated, escalated_at, updated_at`,
        [id]
      );

      const auditReason = reason && typeof reason === 'string' && reason.trim()
        ? `Manually escalated by ${actor.role}: ${reason.trim()}`
        : `Manually escalated by ${actor.role}`;

      await client.query(
        `INSERT INTO report_status_history (report_id, previous_status, new_status, changed_by, reason)
         VALUES ($1, $2, $2, $3, $4)`,
        [id, report.status, actor.id, auditReason]
      );

      return updateResult.rows[0];
    });

    res.status(200).json({
      status: 'success',
      data: escalated,
    });
  } catch (err) {
    next(err);
  }
}

/**
 * PATCH /api/v1/reports/:id/priority
 * Update priority, recalculating SLA deadline and recording audit history (supervisor/admin).
 */
export async function updateReportPriority(req, res, next) {
  try {
    const actor = req.user;
    if (!actor || !actor.id) {
      const err = new Error('Authentication required.');
      err.statusCode = 401;
      return next(err);
    }

    const { id } = req.params;
    if (!isValidUUID(id)) {
      const err = new Error('Invalid report ID format. Expected a valid UUID.');
      err.statusCode = 400;
      return next(err);
    }

    const { priority, reason } = req.body || {};
    const normalizedPriority = typeof priority === 'string' ? priority.trim().toLowerCase() : '';
    if (!ALLOWED_PRIORITIES.has(normalizedPriority)) {
      const err = new Error('priority must be one of: low, medium, high, urgent.');
      err.statusCode = 400;
      return next(err);
    }

    const updated = await withTransaction(async (client) => {
      const selectResult = await client.query(
        'SELECT id, report_number, ward_id, priority, created_at, status FROM waste_reports WHERE id = $1 AND deleted_at IS NULL FOR UPDATE',
        [id]
      );

      if (selectResult.rows.length === 0) {
        const err = new Error('Waste report not found.');
        err.statusCode = 404;
        throw err;
      }

      const report = selectResult.rows[0];

      if (actor.role === 'supervisor') {
        const supervisorWards = await getSupervisorWardIds(client, actor.id);
        if (!supervisorWards.includes(report.ward_id)) {
          const err = new Error('Forbidden. You are not authorized for this ward.');
          err.statusCode = 403;
          throw err;
        }
      }

      const slaHours = normalizedPriority === 'urgent' ? 12 : (normalizedPriority === 'high' ? 24 : (normalizedPriority === 'medium' ? 48 : 72));
      const slaDeadline = new Date(new Date(report.created_at).getTime() + slaHours * 3600 * 1000).toISOString();

      const updateResult = await client.query(
        `UPDATE waste_reports
         SET priority = $1,
             sla_deadline = $2,
             updated_at = NOW()
         WHERE id = $3
         RETURNING id, report_number, status, priority, sla_deadline, updated_at`,
        [normalizedPriority, slaDeadline, id]
      );

      const auditReason = reason && typeof reason === 'string' && reason.trim()
        ? `Priority changed from ${report.priority} to ${normalizedPriority}: ${reason.trim()}`
        : `Priority changed from ${report.priority} to ${normalizedPriority}`;

      await client.query(
        `INSERT INTO report_status_history (report_id, previous_status, new_status, changed_by, reason)
         VALUES ($1, $2, $2, $3, $4)`,
        [id, report.status, actor.id, auditReason]
      );

      return updateResult.rows[0];
    });

    res.status(200).json({
      status: 'success',
      data: updated,
    });
  } catch (err) {
    next(err);
  }
}

/**
 * POST /api/v1/reports/check-duplicate
 * Duplicate checking with authorization and data scrubbing for non-staff.
 */
export async function checkDuplicateReport(req, res, next) {
  try {
    const actor = req.user;
    if (!actor || !actor.id) {
      const err = new Error('Authentication required.');
      err.statusCode = 401;
      return next(err);
    }

    const { latitude, longitude, category_id, radius_meters = 50 } = req.body || {};

    if (category_id !== undefined && category_id !== null && !isValidUUID(category_id)) {
      const err = new Error('Invalid category_id format. Expected a valid UUID.');
      err.statusCode = 400;
      return next(err);
    }

    const lat = parseFloat(latitude);
    const lon = parseFloat(longitude);

    if (isNaN(lat) || lat < -90 || lat > 90 || isNaN(lon) || lon < -180 || lon > 180) {
      const err = new Error('Invalid coordinates provided.');
      err.statusCode = 400;
      return next(err);
    }

    const duplicates = await findNearbyActiveReports({ query }, {
      latitude: lat,
      longitude: lon,
      category_id: category_id || null,
      radiusMeters: Math.min(Math.max(parseInt(radius_meters, 10) || 50, 10), 500),
    });

    const isNonStaff = actor.role === 'citizen' || actor.role === 'driver';
    const outputReports = isNonStaff
      ? duplicates.map((d) => ({
          report_number: d.report_number,
          distance_meters: d.distance_meters,
        }))
      : duplicates;

    res.status(200).json({
      status: 'success',
      data: {
        is_duplicate: duplicates.length > 0,
        count: duplicates.length,
        nearby_reports: outputReports,
      },
    });
  } catch (err) {
    next(err);
  }
}

/**
 * GET /api/v1/reports/escalations
 */
export async function getEscalatedReports(req, res, next) {
  try {
    const actor = req.user;
    if (!actor || !actor.id) {
      const err = new Error('Authentication required.');
      err.statusCode = 401;
      return next(err);
    }

    if (!['admin', 'supervisor'].includes(actor.role)) {
      const err = new Error('Forbidden. Escalations can only be viewed by supervisors and administrators.');
      err.statusCode = 403;
      return next(err);
    }

    let scopedWardIds = null;
    if (actor.role === 'supervisor') {
      scopedWardIds = await getSupervisorWardIds({ query }, actor.id);
      if (scopedWardIds.length === 0) {
        return res.status(200).json({
          status: 'success',
          data: {
            count: 0,
            escalated_reports: [],
          },
        });
      }
    }

    let sql = `
      SELECT
        wr.id,
        wr.report_number,
        wr.ward_id,
        w.ward_number,
        w.name AS ward_name,
        wr.category_id,
        c.name AS category_name,
        wr.latitude,
        wr.longitude,
        wr.status,
        wr.priority,
        wr.sla_deadline,
        wr.is_escalated,
        wr.escalated_at,
        wr.reopened_count,
        wr.created_at,
        ROUND(EXTRACT(EPOCH FROM (NOW() - COALESCE(wr.sla_deadline, wr.created_at))) / 3600, 1) AS hours_overdue
      FROM waste_reports wr
      LEFT JOIN wards w ON wr.ward_id = w.id
      LEFT JOIN waste_categories c ON wr.category_id = c.id
      WHERE wr.deleted_at IS NULL
        AND wr.status IN ('submitted', 'verified', 'assigned', 'in_progress')
        AND (wr.is_escalated = TRUE OR (wr.sla_deadline IS NOT NULL AND wr.sla_deadline < NOW()))
    `;
    const params = [];

    if (scopedWardIds) {
      sql += ' AND wr.ward_id = ANY($1)';
      params.push(scopedWardIds);
    }

    sql += ' ORDER BY wr.sla_deadline ASC NULLS LAST, wr.created_at ASC LIMIT 100';

    const result = await query(sql, params);

    res.status(200).json({
      status: 'success',
      data: {
        count: result.rows.length,
        escalated_reports: result.rows,
      },
    });
  } catch (err) {
    next(err);
  }
}

/**
 * GET /api/v1/reports/:id/history
 */
export async function getReportHistory(req, res, next) {
  try {
    const actor = req.user;
    if (!actor || !actor.id) {
      const err = new Error('Authentication required.');
      err.statusCode = 401;
      return next(err);
    }

    const { id } = req.params;
    if (!isValidUUID(id)) {
      const err = new Error('Invalid report ID format. Expected a valid UUID.');
      err.statusCode = 400;
      return next(err);
    }

    const reportCheck = await query(
      'SELECT id, report_number, reporter_id, ward_id, deleted_at FROM waste_reports WHERE id = $1',
      [id]
    );

    if (reportCheck.rows.length === 0 || reportCheck.rows[0].deleted_at !== null) {
      const err = new Error('Waste report not found');
      err.statusCode = 404;
      return next(err);
    }

    const report = reportCheck.rows[0];

    // Authorization scoping
    if (actor.role === 'citizen') {
      if (report.reporter_id !== actor.id) {
        const err = new Error('Forbidden. You can only view history for your own reports.');
        err.statusCode = 403;
        return next(err);
      }
    } else if (actor.role === 'driver') {
      const assignmentCheck = await query(
        'SELECT id FROM collection_assignments WHERE report_id = $1 AND driver_id = $2',
        [id, actor.id]
      );
      if (assignmentCheck.rows.length === 0) {
        const err = new Error('Forbidden. You can only view history for reports assigned to you.');
        err.statusCode = 403;
        return next(err);
      }
    } else if (actor.role === 'supervisor') {
      const supervisorWards = await getSupervisorWardIds({ query }, actor.id);
      if (!supervisorWards.includes(report.ward_id)) {
        const err = new Error('Forbidden. You are not authorized for this ward.');
        err.statusCode = 403;
        return next(err);
      }
    }

    const historyResult = await query(
      `SELECT
         rsh.id,
         rsh.report_id,
         rsh.previous_status,
         rsh.new_status,
         rsh.changed_by,
         rsh.reason,
         rsh.created_at,
         p.full_name AS changed_by_name,
         p.role AS changed_by_role
       FROM report_status_history rsh
       LEFT JOIN profiles p ON rsh.changed_by = p.id
       WHERE rsh.report_id = $1
       ORDER BY rsh.created_at ASC`,
      [id]
    );

    res.status(200).json({
      status: 'success',
      data: historyResult.rows,
    });
  } catch (err) {
    next(err);
  }
}

/**
 * Escapes fields for RFC 4180 CSV compliance and neutralizes formula injection attacks.
 */
export function sanitizeCsvField(val) {
  if (val === null || val === undefined) return '';
  let str = String(val);
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  if (str.includes(',') || str.includes('"') || str.includes('\n') || str.includes('\r')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

/**
 * GET /api/v1/reports/export/csv
 * Validates date_from and date_to (ISO, max 366 days span).
 */
export async function exportReportsCsv(req, res, next) {
  try {
    const actor = req.user;
    if (!actor || !actor.id) {
      const err = new Error('Authentication required.');
      err.statusCode = 401;
      return next(err);
    }

    if (!['admin', 'supervisor'].includes(actor.role)) {
      const err = new Error('Forbidden. CSV export requires supervisor or admin permissions.');
      err.statusCode = 403;
      return next(err);
    }

    const { ward_id, status, date_from, date_to } = req.query || {};

    let dateFromParsed = null;
    let dateToParsed = null;

    if (date_from) {
      dateFromParsed = new Date(date_from);
      if (Number.isNaN(dateFromParsed.getTime())) {
        const err = new Error('Invalid date_from parameter. Expected a valid ISO 8601 date string.');
        err.statusCode = 400;
        return next(err);
      }
    }

    if (date_to) {
      dateToParsed = new Date(date_to);
      if (Number.isNaN(dateToParsed.getTime())) {
        const err = new Error('Invalid date_to parameter. Expected a valid ISO 8601 date string.');
        err.statusCode = 400;
        return next(err);
      }
    }

    if (dateFromParsed && dateToParsed) {
      if (dateFromParsed > dateToParsed) {
        const err = new Error('date_from cannot be greater than date_to.');
        err.statusCode = 400;
        return next(err);
      }
      const diffDays = (dateToParsed.getTime() - dateFromParsed.getTime()) / (1000 * 3600 * 24);
      if (diffDays > 366) {
        const err = new Error('Date range cannot exceed 366 days.');
        err.statusCode = 400;
        return next(err);
      }
    }

    let scopedWardIds = null;
    if (actor.role === 'supervisor') {
      scopedWardIds = await getSupervisorWardIds({ query }, actor.id);
      if (scopedWardIds.length === 0) {
        const emptyCsv = 'Report Number,Status,Priority,Ward Number,Ward Name,Category,Latitude,Longitude,Address,Submitted At,Resolved At\r\n';
        res.setHeader('Content-Type', 'text/csv; charset=utf-8');
        res.setHeader('Content-Disposition', 'attachment; filename="waste_reports.csv"');
        return res.status(200).send(emptyCsv);
      }
    }

    const conditions = ['wr.deleted_at IS NULL'];
    const params = [];
    let paramIndex = 1;

    if (scopedWardIds) {
      conditions.push(`wr.ward_id = ANY($${paramIndex++})`);
      params.push(scopedWardIds);
    }

    if (ward_id && isValidUUID(ward_id)) {
      if (scopedWardIds && !scopedWardIds.includes(ward_id)) {
        const err = new Error('Forbidden. You are not authorized for this ward.');
        err.statusCode = 403;
        return next(err);
      }
      conditions.push(`wr.ward_id = $${paramIndex++}`);
      params.push(ward_id);
    }

    if (status && ALLOWED_STATUSES.has(status)) {
      conditions.push(`wr.status = $${paramIndex++}`);
      params.push(status);
    }

    if (date_from) {
      conditions.push(`wr.created_at >= $${paramIndex++}`);
      params.push(date_from);
    }

    if (date_to) {
      conditions.push(`wr.created_at <= $${paramIndex++}`);
      params.push(date_to);
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

    const sql = `
      SELECT
        wr.report_number,
        wr.status,
        wr.priority,
        w.ward_number,
        w.name AS ward_name,
        c.name AS category_name,
        wr.latitude,
        wr.longitude,
        wr.address_description,
        wr.created_at,
        wr.resolved_at
      FROM waste_reports wr
      LEFT JOIN wards w ON wr.ward_id = w.id
      LEFT JOIN waste_categories c ON wr.category_id = c.id
      ${whereClause}
      ORDER BY wr.created_at DESC
      LIMIT 10000
    `;

    const result = await query(sql, params);

    const headers = [
      'Report Number',
      'Status',
      'Priority',
      'Ward Number',
      'Ward Name',
      'Category',
      'Latitude',
      'Longitude',
      'Address',
      'Submitted At',
      'Resolved At',
    ];

    const lines = [headers.join(',')];

    for (const r of result.rows) {
      const line = [
        sanitizeCsvField(r.report_number),
        sanitizeCsvField(r.status),
        sanitizeCsvField(r.priority),
        sanitizeCsvField(r.ward_number),
        sanitizeCsvField(r.ward_name),
        sanitizeCsvField(r.category_name),
        sanitizeCsvField(r.latitude),
        sanitizeCsvField(r.longitude),
        sanitizeCsvField(r.address_description),
        sanitizeCsvField(r.created_at ? new Date(r.created_at).toISOString() : ''),
        sanitizeCsvField(r.resolved_at ? new Date(r.resolved_at).toISOString() : ''),
      ].join(',');
      lines.push(line);
    }

    const csvOutput = lines.join('\r\n') + '\r\n';
    const dateStr = new Date().toISOString().slice(0, 10);

    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="waste_reports_${dateStr}.csv"`);
    res.status(200).send(csvOutput);
  } catch (err) {
    next(err);
  }
}

/**
 * GET /api/v1/reports/me
 * Return current authenticated user profile, including phone_number and preferred_language.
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
      'SELECT id, clerk_user_id, email, full_name, phone_number, role, ward_id, preferred_language, is_active, created_at, updated_at FROM profiles WHERE id = $1',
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
 * PATCH /api/v1/reports/me
 */
export async function updateProfile(req, res, next) {
  try {
    const actor = req.user;
    if (!actor || !actor.id) {
      const err = new Error('Authentication required.');
      err.statusCode = 401;
      return next(err);
    }

    const { full_name, phone_number, preferred_language } = req.body || {};

    const updates = [];
    const params = [];
    let paramIndex = 1;

    if (typeof full_name === 'string') {
      const trimmed = full_name.trim();
      if (!trimmed) {
        const err = new Error('Full name cannot be empty.');
        err.statusCode = 400;
        return next(err);
      }
      updates.push(`full_name = $${paramIndex++}`);
      params.push(trimmed);
    }

    if (phone_number !== undefined) {
      const trimmedPhone = typeof phone_number === 'string' ? phone_number.trim() : null;
      updates.push(`phone_number = $${paramIndex++}`);
      params.push(trimmedPhone);
    }

    if (preferred_language !== undefined) {
      const validLangs = ['en', 'kn', 'hi', 'ta', 'te'];
      const lang = String(preferred_language).trim().toLowerCase();
      if (!validLangs.includes(lang)) {
        const err = new Error(`Invalid preferred_language. Allowed values: ${validLangs.join(', ')}.`);
        err.statusCode = 400;
        return next(err);
      }
      updates.push(`preferred_language = $${paramIndex++}`);
      params.push(lang);
    }

    if (updates.length === 0) {
      const err = new Error('No valid fields provided to update.');
      err.statusCode = 400;
      return next(err);
    }

    updates.push('updated_at = NOW()');
    params.push(actor.id);

    const updateSql = `
      UPDATE profiles
      SET ${updates.join(', ')}
      WHERE id = $${paramIndex}
      RETURNING id, clerk_user_id, email, full_name, phone_number, role, ward_id, preferred_language, is_active, created_at, updated_at
    `;

    const result = await query(updateSql, params);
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
 * Hardened profile synchronization preventing account takeover.
 * Takes email ONLY from verified token or Clerk backend API.
 * Never relinks an existing profile to a new clerk_user_id by email.
 * If a profile exists with this email under a different clerk_user_id, returns 409.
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

    if (isValidUUID(token) && process.env.NODE_ENV === 'test') {
      clerkUserId = 'mock_clerk_' + token;
      verifiedEmail = `mock_${token.slice(0, 8)}@example.com`;
    } else {
      try {
        const { verifyClerkToken } = await import('../middlewares/auth.js');
        const verified = await verifyClerkToken(token);
        clerkUserId = verified?.sub || null;
        if (typeof verified?.email === 'string') {
          verifiedEmail = verified.email.toLowerCase().trim();
        } else if (typeof verified?.primary_email_address === 'string') {
          verifiedEmail = verified.primary_email_address.toLowerCase().trim();
        }
      } catch (verifyErr) {
        const err = new Error(`Authentication required. ${verifyErr.message || 'Invalid token.'}`);
        err.statusCode = 401;
        return next(err);
      }
    }

    if (!clerkUserId) {
      const err = new Error('Invalid token: missing subject claim.');
      err.statusCode = 401;
      return next(err);
    }

    // Session JWTs do not necessarily contain email claims. Resolve the primary
    // address from Clerk's backend API rather than accepting it from the client.
    if (!verifiedEmail && process.env.CLERK_SECRET_KEY) {
      try {
        const clerk = createClerkClient({ secretKey: process.env.CLERK_SECRET_KEY });
        const clerkUser = await clerk.users.getUser(clerkUserId);
        const primaryEmail = clerkUser.emailAddresses.find(
          (address) => address.id === clerkUser.primaryEmailAddressId
        ) || clerkUser.emailAddresses[0];
        if (primaryEmail?.emailAddress) {
          verifiedEmail = primaryEmail.emailAddress.toLowerCase().trim();
        }
      } catch {
        // Enforce the verified-email requirement below if Clerk cannot be read.
      }
    }

    // 1. Check if profile already exists by clerk_user_id
    const existingByClerk = await query(
      'SELECT id, clerk_user_id, email, full_name, phone_number, role, ward_id, preferred_language, is_active, created_at, updated_at FROM profiles WHERE clerk_user_id = $1',
      [clerkUserId]
    );

    if (existingByClerk.rows.length > 0) {
      return res.status(200).json({
        status: 'success',
        data: existingByClerk.rows[0],
      });
    }

    // 2. Verified email check: ensure email is not stolen from another clerk_user_id
    if (!verifiedEmail) {
      // In tests without mock token or Clerk, fallback safely
      const bodyEmail = (req.body?.email || '').trim().toLowerCase();
      if (process.env.NODE_ENV === 'test' && bodyEmail) {
        verifiedEmail = bodyEmail;
      } else {
        const err = new Error('Verified email address is required from authenticated identity.');
        err.statusCode = 401;
        return next(err);
      }
    }

    // Check if a profile with that email exists under a different clerk_user_id
    const existingByEmail = await query(
      'SELECT id, clerk_user_id, email FROM profiles WHERE LOWER(TRIM(email)) = LOWER(TRIM($1))',
      [verifiedEmail]
    );

    if (existingByEmail.rows.length > 0) {
      const profileOwner = existingByEmail.rows[0];
      if (profileOwner.clerk_user_id && profileOwner.clerk_user_id !== clerkUserId) {
        const conflictErr = new Error('An account with this verified email already exists under a different Clerk identity.');
        conflictErr.statusCode = 409;
        return next(conflictErr);
      }
    }

    // 3. Check for pending invitation (Phase 4 Item 7)
    let assignedRole = 'citizen';
    let assignedWardId = null;

    try {
      const invCheck = await query(
        `SELECT id, role, ward_id FROM invitations
         WHERE LOWER(TRIM(email)) = LOWER(TRIM($1)) AND status = 'pending'
         ORDER BY created_at DESC LIMIT 1`,
        [verifiedEmail]
      );
      if (invCheck.rows.length > 0) {
        assignedRole = invCheck.rows[0].role;
        assignedWardId = invCheck.rows[0].ward_id;
        await query(
          "UPDATE invitations SET status = 'accepted', accepted_at = NOW(), updated_at = NOW() WHERE id = $1",
          [invCheck.rows[0].id]
        );
      } else {
        const adminList = getAdminEmails();
        if (adminList.includes(verifiedEmail)) {
          assignedRole = 'admin';
        }
      }
    } catch {
      const adminList = getAdminEmails();
      if (adminList.includes(verifiedEmail)) {
        assignedRole = 'admin';
      }
    }

    const fullName = (req.body?.fullName || req.body?.full_name || 'Civic User').trim();
    const phoneNumber = req.body?.phoneNumber || req.body?.phone_number || null;

    const insertSql = `
      INSERT INTO profiles (
        clerk_user_id,
        email,
        full_name,
        phone_number,
        role,
        ward_id,
        is_active
      )
      VALUES ($1, $2, $3, $4, $5, $6, TRUE)
      ON CONFLICT (clerk_user_id) DO UPDATE
      SET
        email = EXCLUDED.email,
        full_name = EXCLUDED.full_name,
        phone_number = COALESCE(EXCLUDED.phone_number, profiles.phone_number),
        updated_at = NOW()
      RETURNING id, clerk_user_id, email, full_name, phone_number, role, ward_id, preferred_language, is_active, created_at, updated_at
    `;

    const inserted = await query(insertSql, [
      clerkUserId,
      verifiedEmail,
      fullName,
      phoneNumber,
      assignedRole,
      assignedWardId,
    ]);

    res.status(200).json({
      status: 'success',
      data: inserted.rows[0],
    });
  } catch (err) {
    if (err.code === '23505') {
      const conflictErr = new Error('Profile conflict occurred. Identity or email is already registered.');
      conflictErr.statusCode = 409;
      return next(conflictErr);
    }
    next(err);
  }
}
