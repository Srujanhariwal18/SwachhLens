import { query, withTransaction } from '../config/database.js';

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isValidUUID(id) {
  return typeof id === 'string' && UUID_REGEX.test(id.trim());
}

export const ALLOWED_ASSIGNMENT_STATUSES = new Set([
  'assigned',
  'in_progress',
  'completed',
  'cancelled',
]);

/**
 * Generate a unique assignment code with format: ASN-YYYYMMDD-XXXX
 */
export function generateAssignmentCode() {
  const dateStr = new Date().toISOString().slice(0, 10).replace(/-/g, '');
  const randomSuffix = Math.random().toString(36).substring(2, 6).toUpperCase();
  return `ASN-${dateStr}-${randomSuffix}`;
}

/**
 * Create a new collection assignment.
 * Atomically validates driver, vehicle, report, and bin rows,
 * inserts into collection_assignments, updates waste_reports status to 'assigned',
 * and records an entry in report_status_history.
 */
export async function createAssignment(req, res, next) {
  try {
    // 1. Identity & Authorization Verification
    // assigned_by must come strictly from the verified authenticated user (req.user.id).
    // Client-supplied assigned_by or roles are never trusted.
    const actor = req.user;
    if (!actor || !actor.id || !isValidUUID(actor.id)) {
      const authErr = new Error(
        'Authentication required. Collection assignments must be dispatched by a verified authenticated supervisor or admin.'
      );
      authErr.statusCode = 401;
      return next(authErr);
    }
    const assignedBy = actor.id;

    const {
      vehicle_id,
      driver_id,
      report_id,
      bin_id,
      scheduled_date,
      notes,
    } = req.body || {};

    // 2. Validate Target Constraints
    if (!report_id && !bin_id) {
      const err = new Error('Assignment must target at least one of: report_id or bin_id.');
      err.statusCode = 400;
      return next(err);
    }

    if (report_id && !isValidUUID(report_id)) {
      const err = new Error('Invalid report_id format. Expected a valid UUID.');
      err.statusCode = 400;
      return next(err);
    }

    if (bin_id && !isValidUUID(bin_id)) {
      const err = new Error('Invalid bin_id format. Expected a valid UUID.');
      err.statusCode = 400;
      return next(err);
    }

    // 3. Validate Vehicle & Driver IDs
    if (!vehicle_id || !isValidUUID(vehicle_id)) {
      const err = new Error('vehicle_id is required and must be a valid UUID.');
      err.statusCode = 400;
      return next(err);
    }

    if (!driver_id || !isValidUUID(driver_id)) {
      const err = new Error('driver_id is required and must be a valid UUID.');
      err.statusCode = 400;
      return next(err);
    }

    // 4. Validate scheduled_date
    let scheduledDate;
    if (scheduled_date !== undefined && scheduled_date !== null) {
      if (
        typeof scheduled_date !== 'string' ||
        !/^\d{4}-\d{2}-\d{2}$/.test(scheduled_date.trim()) ||
        Number.isNaN(Date.parse(scheduled_date.trim()))
      ) {
        const err = new Error('Invalid scheduled_date. Expected a valid date in YYYY-MM-DD format.');
        err.statusCode = 400;
        return next(err);
      }
      scheduledDate = scheduled_date.trim();
    } else {
      scheduledDate = new Date().toISOString().split('T')[0];
    }

    const trimmedNotes = typeof notes === 'string' && notes.trim().length > 0 ? notes.trim() : null;

    // 5. Execute Atomic Multi-Step Transaction
    const createdAssignment = await withTransaction(async (client) => {
      // Step A: Validate Driver Profile
      const driverResult = await client.query(
        'SELECT id, full_name, role, is_active, ward_id FROM profiles WHERE id = $1',
        [driver_id]
      );

      if (driverResult.rows.length === 0) {
        const err = new Error('Driver profile not found.');
        err.statusCode = 400;
        throw err;
      }

      const driverProfile = driverResult.rows[0];
      if (!driverProfile.is_active) {
        const err = new Error('Driver is inactive and cannot be assigned tasks.');
        err.statusCode = 400;
        throw err;
      }

      if (driverProfile.role !== 'driver') {
        const err = new Error('The specified profile does not have the driver role.');
        err.statusCode = 400;
        throw err;
      }

      // Step B: Validate Collection Vehicle
      const vehicleResult = await client.query(
        'SELECT id, vehicle_number, vehicle_type, status, ward_id, assigned_driver_id FROM collection_vehicles WHERE id = $1 FOR UPDATE',
        [vehicle_id]
      );

      if (vehicleResult.rows.length === 0) {
        const err = new Error('Collection vehicle not found.');
        err.statusCode = 400;
        throw err;
      }

      const vehicle = vehicleResult.rows[0];
      if (vehicle.status !== 'available') {
        const err = new Error(`Vehicle is not available for assignment (current status: ${vehicle.status}).`);
        err.statusCode = 400;
        throw err;
      }

      // Enforce vehicle assigned_driver_id constraint if present
      if (vehicle.assigned_driver_id !== null && vehicle.assigned_driver_id !== driver_id) {
        const err = new Error('Vehicle is assigned to a different driver.');
        err.statusCode = 400;
        throw err;
      }

      // Step C: Validate Report (if provided)
      let report = null;
      if (report_id) {
        const reportResult = await client.query(
          'SELECT id, report_number, ward_id, bin_id, status, deleted_at FROM waste_reports WHERE id = $1 FOR UPDATE',
          [report_id]
        );

        if (reportResult.rows.length === 0 || reportResult.rows[0].deleted_at !== null) {
          const err = new Error('Waste report not found');
          err.statusCode = 404;
          throw err;
        }

        report = reportResult.rows[0];
        if (report.status !== 'verified') {
          const err = new Error(
            `Cannot assign report with status '${report.status}'. Reports must be in 'verified' status before assignment.`
          );
          err.statusCode = 409;
          throw err;
        }
      }

      // Step D: Validate Bin (if provided)
      let bin = null;
      if (bin_id) {
        const binResult = await client.query(
          'SELECT id, bin_code, ward_id, status FROM bins WHERE id = $1 FOR UPDATE',
          [bin_id]
        );

        if (binResult.rows.length === 0) {
          const err = new Error('Bin not found.');
          err.statusCode = 404;
          throw err;
        }

        bin = binResult.rows[0];
        if (bin.status === 'inactive') {
          const err = new Error('Bin is inactive and cannot be assigned for collection.');
          err.statusCode = 400;
          throw err;
        }
      }

      // Step E: Validate Report & Bin Compatibility (if both provided)
      if (report && bin) {
        if (report.bin_id !== null && report.bin_id !== bin.id) {
          const err = new Error('The specified report is associated with a different bin.');
          err.statusCode = 400;
          throw err;
        }

        if (report.ward_id !== bin.ward_id) {
          const err = new Error('Report ward does not match bin ward.');
          err.statusCode = 400;
          throw err;
        }
      }

      // Step F: Pre-check for Active Assignments on Report or Bin
      const activeCheckSql = `
        SELECT id, assignment_code, status, report_id, bin_id
        FROM collection_assignments
        WHERE status IN ('assigned', 'in_progress')
          AND (
            ($1::uuid IS NOT NULL AND report_id = $1::uuid)
            OR
            ($2::uuid IS NOT NULL AND bin_id = $2::uuid)
          )
      `;
      const activeCheckResult = await client.query(activeCheckSql, [report_id || null, bin_id || null]);
      if (activeCheckResult.rows.length > 0) {
        const conflictErr = new Error('An active assignment already exists for the specified report or bin.');
        conflictErr.statusCode = 409;
        throw conflictErr;
      }

      // Step G: Insert Assignment
      let assignment = null;
      let attempts = 0;
      const maxAttempts = 3;

      while (!assignment && attempts < maxAttempts) {
        attempts++;
        const assignmentCode = generateAssignmentCode();

        const insertSql = `
          INSERT INTO collection_assignments (
            assignment_code,
            report_id,
            bin_id,
            vehicle_id,
            driver_id,
            assigned_by,
            scheduled_date,
            status,
            notes
          )
          VALUES ($1, $2, $3, $4, $5, $6, $7, 'assigned', $8)
          RETURNING
            id,
            assignment_code,
            report_id,
            bin_id,
            vehicle_id,
            driver_id,
            assigned_by,
            scheduled_date,
            status,
            notes,
            started_at,
            completed_at,
            created_at,
            updated_at
        `;

        try {
          const insertResult = await client.query(insertSql, [
            assignmentCode,
            report_id || null,
            bin_id || null,
            vehicle_id,
            driver_id,
            assignedBy,
            scheduledDate,
            trimmedNotes,
          ]);
          assignment = insertResult.rows[0];
        } catch (insertErr) {
          // Retry on code collision
          if (insertErr.code === '23505' && insertErr.constraint?.includes('assignment_code') && attempts < maxAttempts) {
            continue;
          }
          throw insertErr;
        }
      }

      // Step H: Atomically update report status and append audit history if targeting report
      if (report_id) {
        const updateReportSql = `
          UPDATE waste_reports
          SET status = 'assigned', updated_at = NOW()
          WHERE id = $1 AND status = 'verified' AND deleted_at IS NULL
          RETURNING id
        `;
        const updateResult = await client.query(updateReportSql, [report_id]);

        if (updateResult.rows.length === 0) {
          const conflictErr = new Error('Concurrent status modification detected for waste report.');
          conflictErr.statusCode = 409;
          throw conflictErr;
        }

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
          report_id,
          'verified',
          'assigned',
          assignedBy,
          trimmedNotes || `Assigned for collection dispatch (${assignment.assignment_code})`,
        ]);
      }

      return assignment;
    });

    res.status(201).json({
      status: 'success',
      data: createdAssignment,
    });
  } catch (err) {
    if (err.code === '23505') {
      let message = 'A conflicting assignment already exists.';
      if (err.constraint?.includes('report')) {
        message = 'An active assignment already exists for this report.';
      } else if (err.constraint?.includes('bin')) {
        message = 'An active assignment already exists for this bin.';
      } else if (err.constraint?.includes('assignment_code')) {
        message = 'Assignment code collision detected. Please try again.';
      }
      const conflictErr = new Error(message);
      conflictErr.statusCode = 409;
      return next(conflictErr);
    }

    if (err.code === '23503') {
      const fkErr = new Error('Referenced entity does not exist.');
      fkErr.statusCode = 400;
      return next(fkErr);
    }

    next(err);
  }
}

/**
 * List collection assignments with pagination and schema-supported filtering.
 */
export async function getAssignments(req, res, next) {
  try {
    const {
      page: rawPage = '1',
      limit: rawLimit = '20',
      status,
      driver_id,
      vehicle_id,
      report_id,
      bin_id,
      scheduled_date,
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

    const conditions = [];
    const params = [];
    let paramIdx = 1;

    if (status) {
      const normalizedStatus = status.trim().toLowerCase();
      if (!ALLOWED_ASSIGNMENT_STATUSES.has(normalizedStatus)) {
        const err = new Error(
          `Invalid status filter. Allowed values: ${[...ALLOWED_ASSIGNMENT_STATUSES].join(', ')}.`
        );
        err.statusCode = 400;
        return next(err);
      }
      conditions.push(`a.status = $${paramIdx++}`);
      params.push(normalizedStatus);
    }

    if (driver_id) {
      if (!isValidUUID(driver_id)) {
        const err = new Error('Invalid driver_id filter. Expected a valid UUID.');
        err.statusCode = 400;
        return next(err);
      }
      conditions.push(`a.driver_id = $${paramIdx++}`);
      params.push(driver_id);
    }

    if (vehicle_id) {
      if (!isValidUUID(vehicle_id)) {
        const err = new Error('Invalid vehicle_id filter. Expected a valid UUID.');
        err.statusCode = 400;
        return next(err);
      }
      conditions.push(`a.vehicle_id = $${paramIdx++}`);
      params.push(vehicle_id);
    }

    if (report_id) {
      if (!isValidUUID(report_id)) {
        const err = new Error('Invalid report_id filter. Expected a valid UUID.');
        err.statusCode = 400;
        return next(err);
      }
      conditions.push(`a.report_id = $${paramIdx++}`);
      params.push(report_id);
    }

    if (bin_id) {
      if (!isValidUUID(bin_id)) {
        const err = new Error('Invalid bin_id filter. Expected a valid UUID.');
        err.statusCode = 400;
        return next(err);
      }
      conditions.push(`a.bin_id = $${paramIdx++}`);
      params.push(bin_id);
    }

    if (scheduled_date) {
      if (
        typeof scheduled_date !== 'string' ||
        !/^\d{4}-\d{2}-\d{2}$/.test(scheduled_date.trim()) ||
        Number.isNaN(Date.parse(scheduled_date.trim()))
      ) {
        const err = new Error('Invalid scheduled_date filter. Expected a valid date in YYYY-MM-DD format.');
        err.statusCode = 400;
        return next(err);
      }
      conditions.push(`a.scheduled_date = $${paramIdx++}`);
      params.push(scheduled_date.trim());
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

    const countSql = `SELECT COUNT(*)::int AS total FROM collection_assignments a ${whereClause}`;
    const countResult = await query(countSql, params);
    const total = countResult.rows[0]?.total ?? 0;

    const offset = (page - 1) * limit;
    const dataParams = [...params, limit, offset];
    const dataSql = `
      SELECT
        a.id,
        a.assignment_code,
        a.report_id,
        r.report_number,
        r.status AS report_status,
        a.bin_id,
        b.bin_code,
        a.vehicle_id,
        v.vehicle_number,
        v.vehicle_type,
        a.driver_id,
        p_drv.full_name AS driver_name,
        p_drv.phone_number AS driver_phone,
        a.assigned_by,
        p_asg.full_name AS assigned_by_name,
        a.scheduled_date,
        a.status,
        a.notes,
        a.started_at,
        a.completed_at,
        a.created_at,
        a.updated_at
      FROM collection_assignments a
      LEFT JOIN waste_reports r ON a.report_id = r.id AND r.deleted_at IS NULL
      LEFT JOIN bins b ON a.bin_id = b.id
      LEFT JOIN collection_vehicles v ON a.vehicle_id = v.id
      LEFT JOIN profiles p_drv ON a.driver_id = p_drv.id
      LEFT JOIN profiles p_asg ON a.assigned_by = p_asg.id
      ${whereClause}
      ORDER BY a.created_at DESC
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
 * Get a single collection assignment by ID.
 */
export async function getAssignmentById(req, res, next) {
  try {
    const { id } = req.params;

    if (!isValidUUID(id)) {
      const err = new Error('Invalid assignment ID format. Expected a valid UUID.');
      err.statusCode = 400;
      return next(err);
    }

    const sql = `
      SELECT
        a.id,
        a.assignment_code,
        a.report_id,
        r.report_number,
        r.status AS report_status,
        r.address_description AS report_address,
        a.bin_id,
        b.bin_code,
        b.address_description AS bin_address,
        a.vehicle_id,
        v.vehicle_number,
        v.vehicle_type,
        a.driver_id,
        p_drv.full_name AS driver_name,
        p_drv.phone_number AS driver_phone,
        a.assigned_by,
        p_asg.full_name AS assigned_by_name,
        a.scheduled_date,
        a.status,
        a.notes,
        a.started_at,
        a.completed_at,
        a.created_at,
        a.updated_at
      FROM collection_assignments a
      LEFT JOIN waste_reports r ON a.report_id = r.id AND r.deleted_at IS NULL
      LEFT JOIN bins b ON a.bin_id = b.id
      LEFT JOIN collection_vehicles v ON a.vehicle_id = v.id
      LEFT JOIN profiles p_drv ON a.driver_id = p_drv.id
      LEFT JOIN profiles p_asg ON a.assigned_by = p_asg.id
      WHERE a.id = $1
    `;

    const result = await query(sql, [id]);

    if (result.rows.length === 0) {
      const err = new Error('Collection assignment not found');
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

