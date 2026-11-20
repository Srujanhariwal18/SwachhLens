import { query, withTransaction } from '../config/database.js';
import { calculateDistanceMeters } from '../services/duplicateDetection.js';
import { getSupervisorWardIds } from '../services/wardAuthorization.js';
import { isValidUUID } from '../utils/validation.js';

const ALLOWED_VEHICLE_TYPES = new Set(['compactor', 'tipper_truck', 'mini_truck', 'electric_cart']);
const ALLOWED_VEHICLE_STATUSES = new Set(['available', 'on_route', 'maintenance', 'inactive']);

// In-memory rate limiting map for vehicle location pings (min 5s between pings per vehicle)
const vehicleLocationPings = new Map();

export function resetVehiclePingRateLimits() {
  vehicleLocationPings.clear();
}

/**
 * GET /api/v1/vehicles
 * List collection vehicles with ward-scoping and pagination.
 */
export async function getVehicles(req, res, next) {
  try {
    const actor = req.user;
    if (!actor || !actor.id) {
      const err = new Error('Authentication required.');
      err.statusCode = 401;
      return next(err);
    }

    if (!['driver', 'supervisor', 'admin'].includes(actor.role)) {
      const err = new Error('Forbidden. Only staff members can view vehicles.');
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

    if (actor.role === 'driver') {
      conditions.push(`v.assigned_driver_id = $${paramIdx++}`);
      params.push(actor.id);
    } else if (actor.role === 'supervisor') {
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
        conditions.push(`v.ward_id = $${paramIdx++}`);
        params.push(ward_id);
      } else {
        conditions.push(`(v.ward_id = ANY($${paramIdx++}) OR v.ward_id IS NULL)`);
        params.push(supervisorWards);
      }
    } else if (ward_id) {
      if (!isValidUUID(ward_id)) {
        const err = new Error('Invalid ward_id format. Expected a valid UUID.');
        err.statusCode = 400;
        return next(err);
      }
      conditions.push(`v.ward_id = $${paramIdx++}`);
      params.push(ward_id);
    }

    if (status) {
      const normStatus = status.trim().toLowerCase();
      if (!ALLOWED_VEHICLE_STATUSES.has(normStatus)) {
        const err = new Error(`Invalid status filter. Allowed values: ${[...ALLOWED_VEHICLE_STATUSES].join(', ')}.`);
        err.statusCode = 400;
        return next(err);
      }
      conditions.push(`v.status = $${paramIdx++}`);
      params.push(normStatus);
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

    const countSql = `SELECT COUNT(*)::int AS total FROM collection_vehicles v ${whereClause}`;
    const countResult = await query(countSql, params);
    const total = countResult.rows[0]?.total || 0;
    const totalPages = Math.ceil(total / limit);

    const offset = (page - 1) * limit;
    const dataParams = [...params, limit, offset];
    const dataSql = `
      SELECT
        v.id,
        v.vehicle_number,
        v.vehicle_type,
        v.capacity_kg,
        v.ward_id,
        w.name AS ward_name,
        w.ward_number,
        v.assigned_driver_id,
        p.full_name AS driver_name,
        p.phone_number AS driver_phone,
        v.status,
        v.current_latitude,
        v.current_longitude,
        v.last_gps_at,
        v.created_at,
        v.updated_at
      FROM collection_vehicles v
      LEFT JOIN wards w ON v.ward_id = w.id
      LEFT JOIN profiles p ON v.assigned_driver_id = p.id
      ${whereClause}
      ORDER BY v.vehicle_number ASC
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
 * GET /api/v1/vehicles/:id
 */
export async function getVehicleById(req, res, next) {
  try {
    const actor = req.user;
    if (!actor || !actor.id) {
      const err = new Error('Authentication required.');
      err.statusCode = 401;
      return next(err);
    }

    const { id } = req.params;
    if (!isValidUUID(id)) {
      const err = new Error('Invalid vehicle ID format. Expected a valid UUID.');
      err.statusCode = 400;
      return next(err);
    }

    const result = await query(
      `SELECT
         v.id,
         v.vehicle_number,
         v.vehicle_type,
         v.capacity_kg,
         v.ward_id,
         w.name AS ward_name,
         w.ward_number,
         v.assigned_driver_id,
         p.full_name AS driver_name,
         p.phone_number AS driver_phone,
         v.status,
         v.current_latitude,
         v.current_longitude,
         v.last_gps_at,
         v.created_at,
         v.updated_at
       FROM collection_vehicles v
       LEFT JOIN wards w ON v.ward_id = w.id
       LEFT JOIN profiles p ON v.assigned_driver_id = p.id
       WHERE v.id = $1`,
      [id]
    );

    if (result.rows.length === 0) {
      const err = new Error('Collection vehicle not found.');
      err.statusCode = 404;
      return next(err);
    }

    const vehicle = result.rows[0];

    if (actor.role === 'driver' && vehicle.assigned_driver_id !== actor.id) {
      const err = new Error('Forbidden. You can only view your assigned vehicle.');
      err.statusCode = 403;
      return next(err);
    }

    if (actor.role === 'supervisor' && vehicle.ward_id) {
      const supervisorWards = await getSupervisorWardIds({ query }, actor.id);
      if (!supervisorWards.includes(vehicle.ward_id)) {
        const err = new Error('Forbidden. You are not authorized for this ward.');
        err.statusCode = 403;
        return next(err);
      }
    }

    res.status(200).json({
      status: 'success',
      data: vehicle,
    });
  } catch (err) {
    next(err);
  }
}

/**
 * POST /api/v1/vehicles
 * Create a new collection vehicle (Admin only).
 */
export async function createVehicle(req, res, next) {
  try {
    const actor = req.user;
    if (!actor || !actor.id) {
      const err = new Error('Authentication required.');
      err.statusCode = 401;
      return next(err);
    }

    if (actor.role !== 'admin') {
      const err = new Error('Forbidden. Only administrators can register collection vehicles.');
      err.statusCode = 403;
      return next(err);
    }

    const {
      vehicle_number,
      vehicle_type,
      capacity_kg,
      ward_id,
      assigned_driver_id,
    } = req.body || {};

    if (!vehicle_number || typeof vehicle_number !== 'string' || !vehicle_number.trim()) {
      const err = new Error('vehicle_number is required.');
      err.statusCode = 400;
      return next(err);
    }

    const normType = typeof vehicle_type === 'string' ? vehicle_type.trim().toLowerCase() : '';
    if (!ALLOWED_VEHICLE_TYPES.has(normType)) {
      const err = new Error(`vehicle_type must be one of: ${[...ALLOWED_VEHICLE_TYPES].join(', ')}.`);
      err.statusCode = 400;
      return next(err);
    }

    const capKg = parseFloat(capacity_kg);
    if (isNaN(capKg) || capKg <= 0) {
      const err = new Error('capacity_kg must be a positive number.');
      err.statusCode = 400;
      return next(err);
    }

    if (ward_id && !isValidUUID(ward_id)) {
      const err = new Error('ward_id must be a valid UUID.');
      err.statusCode = 400;
      return next(err);
    }

    if (assigned_driver_id) {
      if (!isValidUUID(assigned_driver_id)) {
        const err = new Error('assigned_driver_id must be a valid UUID.');
        err.statusCode = 400;
        return next(err);
      }
      const driverCheck = await query(
        'SELECT id, role, is_active FROM profiles WHERE id = $1',
        [assigned_driver_id]
      );
      if (driverCheck.rows.length === 0 || driverCheck.rows[0].role !== 'driver' || !driverCheck.rows[0].is_active) {
        const err = new Error('assigned_driver_id must refer to an active driver profile.');
        err.statusCode = 400;
        return next(err);
      }
    }

    const insertSql = `
      INSERT INTO collection_vehicles (
        vehicle_number,
        vehicle_type,
        capacity_kg,
        ward_id,
        assigned_driver_id
      )
      VALUES ($1, $2, $3, $4, $5)
      RETURNING *
    `;

    const result = await query(insertSql, [
      vehicle_number.trim(),
      normType,
      capKg,
      ward_id || null,
      assigned_driver_id || null,
    ]);

    res.status(201).json({
      status: 'success',
      data: result.rows[0],
    });
  } catch (err) {
    if (err.code === '23505') {
      const conflictErr = new Error('A vehicle with this registration number or driver is already assigned.');
      conflictErr.statusCode = 409;
      return next(conflictErr);
    }
    next(err);
  }
}

/**
 * PATCH /api/v1/vehicles/:id
 * Update vehicle configuration (Admin only).
 */
export async function updateVehicle(req, res, next) {
  try {
    const actor = req.user;
    if (!actor || !actor.id) {
      const err = new Error('Authentication required.');
      err.statusCode = 401;
      return next(err);
    }

    if (actor.role !== 'admin') {
      const err = new Error('Forbidden. Only administrators can update vehicles.');
      err.statusCode = 403;
      return next(err);
    }

    const { id } = req.params;
    if (!isValidUUID(id)) {
      const err = new Error('Invalid vehicle ID format. Expected a valid UUID.');
      err.statusCode = 400;
      return next(err);
    }

    const currentCheck = await query('SELECT * FROM collection_vehicles WHERE id = $1', [id]);
    if (currentCheck.rows.length === 0) {
      const err = new Error('Collection vehicle not found.');
      err.statusCode = 404;
      return next(err);
    }

    const { vehicle_type, capacity_kg, ward_id, status } = req.body || {};
    const updates = [];
    const params = [];
    let paramIdx = 1;

    if (vehicle_type !== undefined) {
      const normType = String(vehicle_type).trim().toLowerCase();
      if (!ALLOWED_VEHICLE_TYPES.has(normType)) {
        const err = new Error(`vehicle_type must be one of: ${[...ALLOWED_VEHICLE_TYPES].join(', ')}.`);
        err.statusCode = 400;
        return next(err);
      }
      updates.push(`vehicle_type = $${paramIdx++}`);
      params.push(normType);
    }

    if (capacity_kg !== undefined) {
      const cap = parseFloat(capacity_kg);
      if (isNaN(cap) || cap <= 0) {
        const err = new Error('capacity_kg must be a positive number.');
        err.statusCode = 400;
        return next(err);
      }
      updates.push(`capacity_kg = $${paramIdx++}`);
      params.push(cap);
    }

    if (ward_id !== undefined) {
      if (ward_id !== null && !isValidUUID(ward_id)) {
        const err = new Error('ward_id must be a valid UUID or null.');
        err.statusCode = 400;
        return next(err);
      }
      updates.push(`ward_id = $${paramIdx++}`);
      params.push(ward_id || null);
    }

    if (status !== undefined) {
      const normStatus = String(status).trim().toLowerCase();
      if (!ALLOWED_VEHICLE_STATUSES.has(normStatus)) {
        const err = new Error(`status must be one of: ${[...ALLOWED_VEHICLE_STATUSES].join(', ')}.`);
        err.statusCode = 400;
        return next(err);
      }
      updates.push(`status = $${paramIdx++}`);
      params.push(normStatus);
    }

    if (updates.length === 0) {
      return res.status(200).json({
        status: 'success',
        data: currentCheck.rows[0],
      });
    }

    updates.push(`updated_at = NOW()`);
    params.push(id);

    const result = await query(
      `UPDATE collection_vehicles
       SET ${updates.join(', ')}
       WHERE id = $${paramIdx}
       RETURNING *`,
      params
    );

    res.status(200).json({
      status: 'success',
      data: result.rows[0],
    });
  } catch (err) {
    next(err);
  }
}

/**
 * PATCH /api/v1/vehicles/:id/driver
 * Assign or unassign driver (Admin or Supervisor for vehicle's ward).
 */
export async function assignVehicleDriver(req, res, next) {
  try {
    const actor = req.user;
    if (!actor || !actor.id) {
      const err = new Error('Authentication required.');
      err.statusCode = 401;
      return next(err);
    }

    if (!['supervisor', 'admin'].includes(actor.role)) {
      const err = new Error('Forbidden. Only supervisors and admins can assign drivers to vehicles.');
      err.statusCode = 403;
      return next(err);
    }

    const { id } = req.params;
    if (!isValidUUID(id)) {
      const err = new Error('Invalid vehicle ID format. Expected a valid UUID.');
      err.statusCode = 400;
      return next(err);
    }

    const vehicleResult = await query('SELECT * FROM collection_vehicles WHERE id = $1', [id]);
    if (vehicleResult.rows.length === 0) {
      const err = new Error('Collection vehicle not found.');
      err.statusCode = 404;
      return next(err);
    }
    const vehicle = vehicleResult.rows[0];

    if (actor.role === 'supervisor' && vehicle.ward_id) {
      const supervisorWards = await getSupervisorWardIds({ query }, actor.id);
      if (!supervisorWards.includes(vehicle.ward_id)) {
        const err = new Error('Forbidden. You are not authorized for this ward.');
        err.statusCode = 403;
        return next(err);
      }
    }

    const { driver_id } = req.body || {};

    if (driver_id !== null && driver_id !== undefined) {
      if (!isValidUUID(driver_id)) {
        const err = new Error('driver_id must be a valid UUID.');
        err.statusCode = 400;
        return next(err);
      }

      const driverCheck = await query(
        'SELECT id, role, is_active FROM profiles WHERE id = $1',
        [driver_id]
      );

      if (driverCheck.rows.length === 0) {
        const err = new Error('Driver profile not found.');
        err.statusCode = 404;
        return next(err);
      }

      if (driverCheck.rows[0].role !== 'driver') {
        const err = new Error('Assigned user must have the driver role.');
        err.statusCode = 400;
        return next(err);
      }

      if (!driverCheck.rows[0].is_active) {
        const err = new Error('Driver profile is inactive.');
        err.statusCode = 400;
        return next(err);
      }

      // Check if driver is already assigned to another vehicle
      const existingAssignment = await query(
        'SELECT id, vehicle_number FROM collection_vehicles WHERE assigned_driver_id = $1 AND id != $2',
        [driver_id, id]
      );

      if (existingAssignment.rows.length > 0) {
        const err = new Error(`Driver is already assigned to vehicle ${existingAssignment.rows[0].vehicle_number}.`);
        err.statusCode = 409;
        return next(err);
      }
    }

    const result = await query(
      `UPDATE collection_vehicles
       SET assigned_driver_id = $1,
           updated_at = NOW()
       WHERE id = $2
       RETURNING *`,
      [driver_id || null, id]
    );

    res.status(200).json({
      status: 'success',
      data: result.rows[0],
    });
  } catch (err) {
    if (err.code === '23505') {
      const conflictErr = new Error('Driver is already assigned to another vehicle.');
      conflictErr.statusCode = 409;
      return next(conflictErr);
    }
    next(err);
  }
}

/**
 * GET /api/v1/vehicles/:id/history
 * Returns the last N locations for a vehicle (ward-authorized).
 */
export async function getVehicleHistory(req, res, next) {
  try {
    const actor = req.user;
    if (!actor || !actor.id) {
      const err = new Error('Authentication required.');
      err.statusCode = 401;
      return next(err);
    }

    const { id } = req.params;
    if (!isValidUUID(id)) {
      const err = new Error('Invalid vehicle ID format. Expected a valid UUID.');
      err.statusCode = 400;
      return next(err);
    }

    const vehicleResult = await query('SELECT id, ward_id, assigned_driver_id FROM collection_vehicles WHERE id = $1', [id]);
    if (vehicleResult.rows.length === 0) {
      const err = new Error('Collection vehicle not found.');
      err.statusCode = 404;
      return next(err);
    }
    const vehicle = vehicleResult.rows[0];

    if (actor.role === 'driver' && vehicle.assigned_driver_id !== actor.id) {
      const err = new Error('Forbidden. You can only view history for your assigned vehicle.');
      err.statusCode = 403;
      return next(err);
    }

    if (actor.role === 'supervisor' && vehicle.ward_id) {
      const supervisorWards = await getSupervisorWardIds({ query }, actor.id);
      if (!supervisorWards.includes(vehicle.ward_id)) {
        const err = new Error('Forbidden. You are not authorized for this ward.');
        err.statusCode = 403;
        return next(err);
      }
    }

    let limit = parseInt(req.query.limit, 10);
    if (isNaN(limit) || limit < 1) limit = 50;
    if (limit > 200) limit = 200;

    const historyResult = await query(
      `SELECT
         id,
         vehicle_id,
         driver_id,
         latitude,
         longitude,
         speed_kmh,
         heading,
         recorded_at
       FROM vehicle_locations
       WHERE vehicle_id = $1
       ORDER BY recorded_at DESC
       LIMIT $2`,
      [id, limit]
    );

    res.status(200).json({
      status: 'success',
      data: historyResult.rows,
      limit,
    });
  } catch (err) {
    next(err);
  }
}

/**
 * POST /api/v1/vehicles/:id/location
 * Ingest live GPS coordinates from collection vehicles.
 * Driver must be assigned to the vehicle (or have an active assignment), or admin.
 * Includes per-vehicle rate limit (min 5s between pings).
 */
export async function updateVehicleLocation(req, res, next) {
  try {
    const actor = req.user;
    if (!actor || !actor.id) {
      const err = new Error('Authentication required.');
      err.statusCode = 401;
      return next(err);
    }

    if (!['driver', 'admin'].includes(actor.role)) {
      const err = new Error('Forbidden. Only drivers and administrators can report vehicle location.');
      err.statusCode = 403;
      return next(err);
    }

    const { id } = req.params;
    if (!isValidUUID(id)) {
      const err = new Error('Invalid vehicle ID format. Expected a valid UUID.');
      err.statusCode = 400;
      return next(err);
    }

    // Per-vehicle rate limit (min 5s between pings), disabled in test unless explicitly testing
    const now = Date.now();
    if (process.env.NODE_ENV !== 'test' || req.headers['x-test-rate-limit'] === 'true') {
      const lastPing = vehicleLocationPings.get(id);
      if (lastPing && now - lastPing < 5000) {
        const err = new Error('Rate limit exceeded. Minimum 5 seconds required between location pings for this vehicle.');
        err.statusCode = 429;
        return next(err);
      }
      vehicleLocationPings.set(id, now);
    }

    const { latitude, longitude, speed_kmh, heading } = req.body || {};

    const lat = parseFloat(latitude);
    const lon = parseFloat(longitude);

    if (isNaN(lat) || lat < -90 || lat > 90) {
      const err = new Error('latitude must be a valid number between -90 and 90.');
      err.statusCode = 400;
      return next(err);
    }

    if (isNaN(lon) || lon < -180 || lon > 180) {
      const err = new Error('longitude must be a valid number between -180 and 180.');
      err.statusCode = 400;
      return next(err);
    }

    let speed = null;
    if (speed_kmh !== undefined && speed_kmh !== null) {
      speed = parseFloat(speed_kmh);
      if (isNaN(speed) || speed < 0) {
        const err = new Error('speed_kmh must be a non-negative number.');
        err.statusCode = 400;
        return next(err);
      }
    }

    let hdg = null;
    if (heading !== undefined && heading !== null) {
      hdg = parseFloat(heading);
      if (isNaN(hdg) || hdg < 0 || hdg > 360) {
        const err = new Error('heading must be between 0 and 360 degrees.');
        err.statusCode = 400;
        return next(err);
      }
    }

    const updated = await withTransaction(async (client) => {
      // 1. Verify vehicle exists and driver authorization
      const vehicleCheck = await client.query(
        'SELECT id, vehicle_number, status FROM collection_vehicles WHERE id = $1',
        [id]
      );

      if (vehicleCheck.rows.length === 0) {
        const err = new Error('Collection vehicle not found.');
        err.statusCode = 404;
        throw err;
      }

      if (actor.role === 'driver') {
        const driverCheck = await client.query(
          'SELECT assigned_driver_id FROM collection_vehicles WHERE id = $1',
          [id]
        );
        const assignedDriverId = driverCheck.rows[0]?.assigned_driver_id;
        if (assignedDriverId && assignedDriverId !== actor.id) {
          const assignmentCheck = await client.query(
            `SELECT id FROM collection_assignments
             WHERE vehicle_id = $1 AND driver_id = $2 AND status = 'in_progress'
             LIMIT 1`,
            [id, actor.id]
          );
          if (assignmentCheck.rows.length === 0) {
            const err = new Error('Forbidden. You are not the assigned driver for this vehicle.');
            err.statusCode = 403;
            throw err;
          }
        }
      }

      // 2. Update current coordinates on collection_vehicles
      const updateResult = await client.query(
        `UPDATE collection_vehicles
         SET current_latitude = $1,
             current_longitude = $2,
             last_gps_at = NOW(),
             updated_at = NOW()
         WHERE id = $3
         RETURNING id, vehicle_number, vehicle_type, status, current_latitude, current_longitude, last_gps_at`,
        [lat, lon, id]
      );

      // 3. Insert historical telemetry row
      await client.query(
        `INSERT INTO vehicle_locations (vehicle_id, driver_id, latitude, longitude, speed_kmh, heading)
         VALUES ($1, $2, $3, $4, $5, $6)`,
        [id, actor.id, lat, lon, speed, hdg]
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
 * GET /api/v1/vehicles/locations
 * Return live coordinates for all active vehicles, including stale location detection.
 */
export async function getVehicleLocations(req, res, next) {
  try {
    const actor = req.user;
    if (!actor || !actor.id) {
      const err = new Error('Authentication required.');
      err.statusCode = 401;
      return next(err);
    }

    if (!['driver', 'supervisor', 'admin'].includes(actor.role)) {
      const err = new Error('Forbidden. Only municipal staff can view live vehicle locations.');
      err.statusCode = 403;
      return next(err);
    }

    const conditions = [];
    const params = [];

    if (actor.role === 'driver') {
      conditions.push('assigned_driver_id = $1');
      params.push(actor.id);
    } else if (actor.role === 'supervisor') {
      const supervisorWards = await getSupervisorWardIds({ query }, actor.id);
      if (supervisorWards.length === 0) {
        return res.status(200).json({ status: 'success', data: [] });
      }
      conditions.push('ward_id = ANY($1)');
      params.push(supervisorWards);
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    const sql = `
      SELECT
        id,
        vehicle_number,
        vehicle_type,
        capacity_kg,
        status,
        current_latitude,
        current_longitude,
        last_gps_at
      FROM collection_vehicles
      ${whereClause}
      ORDER BY vehicle_number ASC
    `;

    const result = await query(sql, params);

    const STALE_THRESHOLD_MS = 10 * 60 * 1000; // 10 minutes
    const now = Date.now();
    const rows = result.rows.map((v) => {
      const lastGpsTime = v.last_gps_at ? new Date(v.last_gps_at).getTime() : 0;
      const is_stale = !v.last_gps_at || now - lastGpsTime > STALE_THRESHOLD_MS;
      return {
        ...v,
        is_stale,
      };
    });

    res.status(200).json({
      status: 'success',
      data: rows,
    });
  } catch (err) {
    next(err);
  }
}

/**
 * GET /api/v1/vehicles/:id/capacity
 */
export async function getVehicleCapacity(req, res, next) {
  try {
    const actor = req.user;
    if (!actor || !actor.id) {
      const err = new Error('Authentication required.');
      err.statusCode = 401;
      return next(err);
    }

    const { id } = req.params;
    if (!isValidUUID(id)) {
      const err = new Error('Invalid vehicle ID format. Expected a valid UUID.');
      err.statusCode = 400;
      return next(err);
    }

    const vehicleResult = await query(
      `SELECT id, vehicle_number, vehicle_type, capacity_kg, status
       FROM collection_vehicles WHERE id = $1`,
      [id]
    );

    if (vehicleResult.rows.length === 0) {
      const err = new Error('Collection vehicle not found.');
      err.statusCode = 404;
      return next(err);
    }

    const vehicle = vehicleResult.rows[0];
    const capacityKg = parseFloat(vehicle.capacity_kg) || 0;

    // Sum weight collected today by this vehicle
    const weightResult = await query(
      `SELECT
         COALESCE(SUM(cr.weight_collected_kg), 0)::numeric(10,2) AS weight_collected_today,
         COUNT(ca.id) FILTER (WHERE ca.status IN ('assigned', 'in_progress'))::int AS active_tasks_count,
         COUNT(ca.id) FILTER (WHERE ca.status = 'completed')::int AS completed_tasks_count
       FROM collection_assignments ca
       LEFT JOIN collection_records cr ON cr.assignment_id = ca.id
       WHERE ca.vehicle_id = $1 AND ca.scheduled_date = CURRENT_DATE`,
      [id]
    );

    const stats = weightResult.rows[0] || {
      weight_collected_today: 0,
      active_tasks_count: 0,
      completed_tasks_count: 0,
    };

    const collectedWeight = parseFloat(stats.weight_collected_today) || 0;
    const utilization = capacityKg > 0 ? Number(((collectedWeight / capacityKg) * 100).toFixed(2)) : 0;
    const remainingKg = Math.max(0, capacityKg - collectedWeight);
    const isOverCapacity = collectedWeight >= capacityKg;

    res.status(200).json({
      status: 'success',
      data: {
        vehicle_id: vehicle.id,
        vehicle_number: vehicle.vehicle_number,
        vehicle_type: vehicle.vehicle_type,
        status: vehicle.status,
        capacity_kg: capacityKg,
        collected_weight_today_kg: collectedWeight,
        remaining_capacity_kg: Number(remainingKg.toFixed(2)),
        utilization_percentage: utilization,
        is_over_capacity: isOverCapacity,
        active_tasks_count: stats.active_tasks_count || 0,
        completed_tasks_count: stats.completed_tasks_count || 0,
      },
    });
  } catch (err) {
    next(err);
  }
}

/**
 * POST /api/v1/vehicles/:id/geofence-check
 */
export async function checkVehicleGeofence(req, res, next) {
  try {
    const actor = req.user;
    if (!actor || !actor.id) {
      const err = new Error('Authentication required.');
      err.statusCode = 401;
      return next(err);
    }

    const { id } = req.params;
    if (!isValidUUID(id)) {
      const err = new Error('Invalid vehicle ID format. Expected a valid UUID.');
      err.statusCode = 400;
      return next(err);
    }

    const { latitude, longitude, target_latitude, target_longitude, max_deviation_meters = 1000, radius_meters } = req.body || {};
    const lat = parseFloat(latitude !== undefined ? latitude : target_latitude);
    const lon = parseFloat(longitude !== undefined ? longitude : target_longitude);
    const maxDev = parseFloat(max_deviation_meters !== undefined ? max_deviation_meters : (radius_meters || 1000));

    if (isNaN(lat) || isNaN(lon) || lat < -90 || lat > 90 || lon < -180 || lon > 180) {
      const err = new Error('Valid latitude and longitude numbers are required.');
      err.statusCode = 400;
      return next(err);
    }

    if (isNaN(maxDev) || maxDev <= 0) {
      const err = new Error('max_deviation_meters must be a positive number.');
      err.statusCode = 400;
      return next(err);
    }

    const vCheck = await query('SELECT id, vehicle_number FROM collection_vehicles WHERE id = $1', [id]);
    if (vCheck.rows.length === 0) {
      const err = new Error('Collection vehicle not found.');
      err.statusCode = 404;
      return next(err);
    }

    // Find active assigned task stops for this vehicle
    const stopsResult = await query(
      `SELECT
         ca.id AS assignment_id,
         COALESCE(wr.latitude, b.latitude) AS latitude,
         COALESCE(wr.longitude, b.longitude) AS longitude
       FROM collection_assignments ca
       LEFT JOIN waste_reports wr ON ca.report_id = wr.id
       LEFT JOIN bins b ON ca.bin_id = b.id
       WHERE ca.vehicle_id = $1 AND ca.status IN ('assigned', 'in_progress')
         AND (wr.latitude IS NOT NULL OR b.latitude IS NOT NULL)`,
      [id]
    );

    let minDistance = null;
    if (stopsResult.rows.length > 0) {
      for (const stop of stopsResult.rows) {
        const d = calculateDistanceMeters(lat, lon, parseFloat(stop.latitude), parseFloat(stop.longitude));
        if (minDistance === null || d < minDistance) {
          minDistance = d;
        }
      }
    }

    const isBreach = minDistance !== null && minDistance > maxDev;
    let alertRecord = null;

    if (isBreach) {
      const alertMsg = `Vehicle ${vCheck.rows[0].vehicle_number} deviated ${minDistance}m from nearest active task stop (threshold: ${maxDev}m).`;
      const insertAlert = await query(
        `INSERT INTO vehicle_alerts (vehicle_id, driver_id, alert_type, message, latitude, longitude)
         VALUES ($1, $2, 'route_deviation', $3, $4, $5)
         RETURNING *`,
        [id, actor.id, alertMsg, lat, lon]
      );
      alertRecord = insertAlert.rows ? insertAlert.rows[0] : null;
    }

    res.status(200).json({
      status: 'success',
      data: {
        within_geofence: !isBreach,
        distance_to_nearest_stop_meters: minDistance,
        threshold_meters: maxDev,
        alert: alertRecord,
      },
    });
  } catch (err) {
    next(err);
  }
}
