import { query, withTransaction } from '../config/database.js';
import { getSupervisorWardIds } from '../services/wardAuthorization.js';
import { createNotification } from '../services/notifications.js';
import { isValidUUID } from '../utils/validation.js';

const ALLOWED_BIN_STATUSES = new Set(['active', 'full', 'damaged', 'maintenance', 'inactive']);

/**
 * GET /api/v1/bins
 * Ward-scoped list of waste bins with pagination.
 */
export async function getBins(req, res, next) {
  try {
    const actor = req.user;
    if (!actor || !actor.id) {
      const err = new Error('Authentication required.');
      err.statusCode = 401;
      return next(err);
    }

    if (!['supervisor', 'admin', 'driver'].includes(actor.role)) {
      const err = new Error('Forbidden. Only authorized staff can view bins.');
      err.statusCode = 403;
      return next(err);
    }

    const { ward_id, status } = req.query;
    let page = parseInt(req.query.page, 10);
    if (isNaN(page) || page < 1) page = 1;

    let limit = parseInt(req.query.limit, 10);
    if (isNaN(limit) || limit < 1) limit = 20;
    if (limit > 100) limit = 100;

    const conditions = [];
    const params = [];
    let paramIdx = 1;

    // Ward scoping
    if (actor.role === 'supervisor') {
      const supervisorWards = await getSupervisorWardIds({ query }, actor.id);
      if (supervisorWards.length === 0) {
        return res.status(200).json({
          status: 'success',
          data: [],
          pagination: { page, limit, total: 0, totalPages: 0 },
        });
      }
      if (ward_id) {
        if (!isValidUUID(ward_id)) {
          const err = new Error('Invalid ward_id format. Expected a valid UUID.');
          err.statusCode = 400;
          return next(err);
        }
        if (!supervisorWards.includes(ward_id)) {
          const err = new Error('Forbidden. You are not authorized for this ward.');
          err.statusCode = 403;
          return next(err);
        }
        conditions.push(`b.ward_id = $${paramIdx++}`);
        params.push(ward_id);
      } else {
        conditions.push(`b.ward_id = ANY($${paramIdx++})`);
        params.push(supervisorWards);
      }
    } else if (ward_id) {
      if (!isValidUUID(ward_id)) {
        const err = new Error('Invalid ward_id format. Expected a valid UUID.');
        err.statusCode = 400;
        return next(err);
      }
      conditions.push(`b.ward_id = $${paramIdx++}`);
      params.push(ward_id);
    }

    if (status) {
      const normStatus = status.trim().toLowerCase();
      if (!ALLOWED_BIN_STATUSES.has(normStatus)) {
        const err = new Error(`Invalid status filter. Allowed values: ${[...ALLOWED_BIN_STATUSES].join(', ')}.`);
        err.statusCode = 400;
        return next(err);
      }
      conditions.push(`b.status = $${paramIdx++}`);
      params.push(normStatus);
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

    const countSql = `SELECT COUNT(*)::int AS total FROM bins b ${whereClause}`;
    const countResult = await query(countSql, params);
    const total = countResult.rows[0]?.total || 0;
    const totalPages = Math.ceil(total / limit);

    const offset = (page - 1) * limit;
    const dataParams = [...params, limit, offset];
    const dataSql = `
      SELECT
        b.id,
        b.bin_code,
        b.ward_id,
        w.name AS ward_name,
        w.ward_number,
        b.category_id,
        c.name AS category_name,
        b.latitude,
        b.longitude,
        b.address_description,
        b.capacity_liters,
        b.fill_level_percentage,
        b.status,
        b.last_cleaned_at,
        b.created_at,
        b.updated_at
      FROM bins b
      LEFT JOIN wards w ON b.ward_id = w.id
      LEFT JOIN waste_categories c ON b.category_id = c.id
      ${whereClause}
      ORDER BY b.created_at DESC
      LIMIT $${paramIdx++} OFFSET $${paramIdx++}
    `;

    const dataResult = await query(dataSql, dataParams);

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
 * GET /api/v1/bins/:id
 */
export async function getBinById(req, res, next) {
  try {
    const actor = req.user;
    if (!actor || !actor.id) {
      const err = new Error('Authentication required.');
      err.statusCode = 401;
      return next(err);
    }

    const { id } = req.params;
    if (!isValidUUID(id)) {
      const err = new Error('Invalid bin ID format. Expected a valid UUID.');
      err.statusCode = 400;
      return next(err);
    }

    const result = await query(
      `SELECT
         b.id,
         b.bin_code,
         b.ward_id,
         w.name AS ward_name,
         w.ward_number,
         b.category_id,
         c.name AS category_name,
         b.latitude,
         b.longitude,
         b.address_description,
         b.capacity_liters,
         b.fill_level_percentage,
         b.status,
         b.last_cleaned_at,
         b.created_at,
         b.updated_at
       FROM bins b
       LEFT JOIN wards w ON b.ward_id = w.id
       LEFT JOIN waste_categories c ON b.category_id = c.id
       WHERE b.id = $1`,
      [id]
    );

    if (result.rows.length === 0) {
      const err = new Error('Bin not found');
      err.statusCode = 404;
      return next(err);
    }

    const bin = result.rows[0];

    // Ward scoping for supervisors
    if (actor.role === 'supervisor') {
      const supervisorWards = await getSupervisorWardIds({ query }, actor.id);
      if (!supervisorWards.includes(bin.ward_id)) {
        const err = new Error('Forbidden. You are not authorized for this ward.');
        err.statusCode = 403;
        return next(err);
      }
    }

    res.status(200).json({
      status: 'success',
      data: bin,
    });
  } catch (err) {
    next(err);
  }
}

/**
 * POST /api/v1/bins
 * Create a new bin (Admin, or Supervisor for assigned ward).
 */
export async function createBin(req, res, next) {
  try {
    const actor = req.user;
    if (!actor || !actor.id) {
      const err = new Error('Authentication required.');
      err.statusCode = 401;
      return next(err);
    }

    if (!['supervisor', 'admin'].includes(actor.role)) {
      const err = new Error('Forbidden. Only supervisors and admins can create bins.');
      err.statusCode = 403;
      return next(err);
    }

    const {
      bin_code,
      ward_id,
      category_id,
      latitude,
      longitude,
      address_description,
      capacity_liters = 240,
    } = req.body || {};

    if (!bin_code || typeof bin_code !== 'string' || !bin_code.trim()) {
      const err = new Error('bin_code is required.');
      err.statusCode = 400;
      return next(err);
    }

    if (!ward_id || !isValidUUID(ward_id)) {
      const err = new Error('Valid ward_id UUID is required.');
      err.statusCode = 400;
      return next(err);
    }

    if (category_id && !isValidUUID(category_id)) {
      const err = new Error('category_id must be a valid UUID.');
      err.statusCode = 400;
      return next(err);
    }

    const lat = parseFloat(latitude);
    const lon = parseFloat(longitude);
    if (isNaN(lat) || lat < -90 || lat > 90 || isNaN(lon) || lon < -180 || lon > 180) {
      const err = new Error('Valid latitude (-90 to 90) and longitude (-180 to 180) are required.');
      err.statusCode = 400;
      return next(err);
    }

    // Ward authorization for supervisor
    if (actor.role === 'supervisor') {
      const supervisorWards = await getSupervisorWardIds({ query }, actor.id);
      if (!supervisorWards.includes(ward_id)) {
        const err = new Error('Forbidden. You are not authorized for this ward.');
        err.statusCode = 403;
        return next(err);
      }
    }

    // Verify ward exists and is active
    const wardCheck = await query('SELECT id, is_active FROM wards WHERE id = $1', [ward_id]);
    if (wardCheck.rows.length === 0 || !wardCheck.rows[0].is_active) {
      const err = new Error('Ward not found or inactive.');
      err.statusCode = 400;
      return next(err);
    }

    // Check bin_code uniqueness
    const codeCheck = await query('SELECT id FROM bins WHERE bin_code = $1', [bin_code.trim()]);
    if (codeCheck.rows.length > 0) {
      const err = new Error(`Bin with code '${bin_code.trim()}' already exists.`);
      err.statusCode = 409;
      return next(err);
    }

    const insertSql = `
      INSERT INTO bins (
        bin_code,
        ward_id,
        category_id,
        latitude,
        longitude,
        address_description,
        capacity_liters
      )
      VALUES ($1, $2, $3, $4, $5, $6, $7)
      RETURNING *
    `;

    const result = await query(insertSql, [
      bin_code.trim(),
      ward_id,
      category_id || null,
      lat,
      lon,
      address_description ? String(address_description).trim().slice(0, 500) : null,
      Math.max(1, parseInt(capacity_liters, 10) || 240),
    ]);

    res.status(201).json({
      status: 'success',
      data: result.rows[0],
    });
  } catch (err) {
    if (err.code === '23505') {
      const conflictErr = new Error('A bin with this bin_code already exists.');
      conflictErr.statusCode = 409;
      return next(conflictErr);
    }
    next(err);
  }
}

/**
 * PATCH /api/v1/bins/:id
 * Update bin details or status (Admin, or Supervisor for assigned ward).
 */
export async function updateBin(req, res, next) {
  try {
    const actor = req.user;
    if (!actor || !actor.id) {
      const err = new Error('Authentication required.');
      err.statusCode = 401;
      return next(err);
    }

    if (!['supervisor', 'admin'].includes(actor.role)) {
      const err = new Error('Forbidden. Only supervisors and admins can update bins.');
      err.statusCode = 403;
      return next(err);
    }

    const { id } = req.params;
    if (!isValidUUID(id)) {
      const err = new Error('Invalid bin ID format. Expected a valid UUID.');
      err.statusCode = 400;
      return next(err);
    }

    const currentResult = await query('SELECT * FROM bins WHERE id = $1', [id]);
    if (currentResult.rows.length === 0) {
      const err = new Error('Bin not found');
      err.statusCode = 404;
      return next(err);
    }
    const currentBin = currentResult.rows[0];

    // Supervisor ward authorization
    if (actor.role === 'supervisor') {
      const supervisorWards = await getSupervisorWardIds({ query }, actor.id);
      if (!supervisorWards.includes(currentBin.ward_id)) {
        const err = new Error('Forbidden. You are not authorized for this ward.');
        err.statusCode = 403;
        return next(err);
      }
    }

    const { status, address_description, capacity_liters, category_id } = req.body || {};

    const updates = [];
    const params = [];
    let paramIdx = 1;

    if (status !== undefined) {
      const normStatus = String(status).trim().toLowerCase();
      if (!ALLOWED_BIN_STATUSES.has(normStatus)) {
        const err = new Error(`Invalid status. Allowed values: ${[...ALLOWED_BIN_STATUSES].join(', ')}.`);
        err.statusCode = 400;
        return next(err);
      }
      updates.push(`status = $${paramIdx++}`);
      params.push(normStatus);
    }

    if (address_description !== undefined) {
      updates.push(`address_description = $${paramIdx++}`);
      params.push(address_description ? String(address_description).trim().slice(0, 500) : null);
    }

    if (capacity_liters !== undefined) {
      const cap = parseInt(capacity_liters, 10);
      if (isNaN(cap) || cap <= 0) {
        const err = new Error('capacity_liters must be a positive integer.');
        err.statusCode = 400;
        return next(err);
      }
      updates.push(`capacity_liters = $${paramIdx++}`);
      params.push(cap);
    }

    if (category_id !== undefined) {
      if (category_id !== null && !isValidUUID(category_id)) {
        const err = new Error('category_id must be a valid UUID or null.');
        err.statusCode = 400;
        return next(err);
      }
      updates.push(`category_id = $${paramIdx++}`);
      params.push(category_id || null);
    }

    if (updates.length === 0) {
      return res.status(200).json({
        status: 'success',
        data: currentBin,
      });
    }

    updates.push(`updated_at = NOW()`);
    params.push(id);

    const updateSql = `
      UPDATE bins
      SET ${updates.join(', ')}
      WHERE id = $${paramIdx}
      RETURNING *
    `;

    const result = await query(updateSql, params);

    res.status(200).json({
      status: 'success',
      data: result.rows[0],
    });
  } catch (err) {
    next(err);
  }
}

/**
 * POST /api/v1/bins/:id/fill-level
 * Ingest telemetry fill level for a bin.
 * Can be authenticated via BIN_INGEST_API_KEY header or driver/supervisor/admin user.
 */
export async function updateBinFillLevel(req, res, next) {
  try {
    const { id } = req.params;
    if (!isValidUUID(id)) {
      const err = new Error('Invalid bin ID format. Expected a valid UUID.');
      err.statusCode = 400;
      return next(err);
    }

    // Auth check: API key header or user auth
    const apiKey = req.headers['bin-ingest-api-key'] || req.headers['x-api-key'];
    const configuredApiKey = process.env.BIN_INGEST_API_KEY;
    const isApiKeyValid = configuredApiKey && apiKey && apiKey.trim() === configuredApiKey.trim();

    if (!isApiKeyValid) {
      const actor = req.user;
      if (!actor || !actor.id) {
        const err = new Error('Authentication required: Valid BIN_INGEST_API_KEY header or user credentials required.');
        err.statusCode = 401;
        return next(err);
      }
      if (!['driver', 'supervisor', 'admin'].includes(actor.role)) {
        const err = new Error('Forbidden. Only authorized staff can update bin fill level.');
        err.statusCode = 403;
        return next(err);
      }
    }

    const { fill_level_percentage } = req.body || {};
    const fillLevel = parseInt(fill_level_percentage, 10);
    if (isNaN(fillLevel) || fillLevel < 0 || fillLevel > 100) {
      const err = new Error('fill_level_percentage must be an integer between 0 and 100.');
      err.statusCode = 400;
      return next(err);
    }

    const updatedBin = await withTransaction(async (client) => {
      const binResult = await client.query(
        'SELECT id, bin_code, ward_id, status, fill_level_percentage FROM bins WHERE id = $1 FOR UPDATE',
        [id]
      );

      if (binResult.rows.length === 0) {
        const err = new Error('Bin not found');
        err.statusCode = 404;
        throw err;
      }

      const bin = binResult.rows[0];
      const isNowFull = fillLevel >= 90;
      const newStatus = isNowFull ? 'full' : (bin.status === 'full' ? 'active' : bin.status);

      const updateRes = await client.query(
        `UPDATE bins
         SET fill_level_percentage = $1,
             status = $2,
             updated_at = NOW()
         WHERE id = $3
         RETURNING *`,
        [fillLevel, newStatus, id]
      );

      // If full (>=90%), trigger deduplicated bin_alert notification to ward supervisors
      if (isNowFull) {
        // Deduplicate notification: check if a bin_alert for this bin was created in the last 30 minutes
        const recentNotif = await client.query(
          `SELECT id FROM notifications
           WHERE entity_type = 'bin'
             AND entity_id = $1
             AND type = 'bin_alert'
             AND created_at > NOW() - INTERVAL '30 minutes'
           LIMIT 1`,
          [id]
        );

        if (recentNotif.rows.length === 0 && bin.ward_id) {
          const supResult = await client.query(
            `SELECT supervisor_id FROM supervisor_ward_assignments WHERE ward_id = $1
             UNION
             SELECT id FROM profiles WHERE role = 'supervisor' AND ward_id = $1 AND is_active = TRUE`,
            [bin.ward_id]
          );
          const supervisorIds = supResult.rows.map((r) => r.supervisor_id || r.id);

          for (const supervisorId of supervisorIds) {
            await createNotification(client, {
              recipient_id: supervisorId,
              title: `Bin Alert: ${bin.bin_code} Full (${fillLevel}%)`,
              message: `Bin ${bin.bin_code} has reached ${fillLevel}% capacity and requires scheduled collection.`,
              type: 'bin_alert',
              entity_type: 'bin',
              entity_id: id,
            });
          }
        }
      }

      return updateRes.rows[0];
    });

    res.status(200).json({
      status: 'success',
      data: updatedBin,
    });
  } catch (err) {
    next(err);
  }
}
