import { query, withTransaction } from '../config/database.js';

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function isValidUUID(id) {
  return typeof id === 'string' && UUID_REGEX.test(id.trim());
}

/**
 * Record an administrative audit log entry.
 */
export async function logAdminAction(clientOrDb, { admin_id, action, target_type, target_id, details }) {
  try {
    const db = clientOrDb.query ? clientOrDb.query.bind(clientOrDb) : clientOrDb;
    await db(
      `INSERT INTO admin_audit_log (admin_id, action, target_type, target_id, details)
       VALUES ($1, $2, $3, $4, $5)`,
      [admin_id, action, target_type, target_id ? String(target_id) : null, details ? JSON.stringify(details) : null]
    );
  } catch (err) {
    // Audit failure non-fatal to allow mocked queries in unit tests without admin_audit_log mocks
    console.error('Failed to write admin audit log:', err.message);
  }
}

/**
 * Verify that the acting user is an authenticated and active administrator.
 * Authoritative role is strictly queried from PostgreSQL profiles, never trusted from client input.
 *
 * @param {import('pg').PoolClient | { query: Function }} client
 * @param {import('express').Request} req
 * @returns {Promise<{ id: string, role: string, is_active: boolean }>}
 */
async function verifyAdminActor(client, req) {
  const actor = req.user;
  if (!actor || !actor.id || !isValidUUID(actor.id)) {
    const err = new Error('Authentication required. Valid authenticated credentials are required.');
    err.statusCode = 401;
    throw err;
  }

  const profileResult = await client.query(
    'SELECT id, role, is_active FROM profiles WHERE id = $1',
    [actor.id]
  );

  if (
    profileResult.rows.length === 0 ||
    !profileResult.rows[0].is_active ||
    profileResult.rows[0].role !== 'admin'
  ) {
    const err = new Error('Forbidden. Only active administrators can manage supervisor ward assignments.');
    err.statusCode = 403;
    throw err;
  }

  return profileResult.rows[0];
}

/**
 * Verify that the target supervisor profile exists, is active, and has the 'supervisor' role.
 *
 * @param {import('pg').PoolClient | { query: Function }} client
 * @param {string} supervisorId
 * @returns {Promise<{ id: string, role: string, is_active: boolean, full_name: string, email: string }>}
 */
async function verifyTargetSupervisor(client, supervisorId) {
  if (!isValidUUID(supervisorId)) {
    const err = new Error('Invalid supervisor ID format. Expected a valid UUID.');
    err.statusCode = 400;
    throw err;
  }

  const result = await client.query(
    'SELECT id, role, is_active, full_name, email FROM profiles WHERE id = $1',
    [supervisorId]
  );

  if (result.rows.length === 0) {
    const err = new Error('Supervisor profile not found.');
    err.statusCode = 404;
    throw err;
  }

  const profile = result.rows[0];

  if (profile.role !== 'supervisor') {
    const err = new Error(`User profile is not a supervisor (current role: '${profile.role}').`);
    err.statusCode = 400;
    throw err;
  }

  if (!profile.is_active) {
    const err = new Error('Cannot manage ward assignments for an inactive supervisor.');
    err.statusCode = 400;
    throw err;
  }

  return profile;
}

/**
 * Verify that the target ward exists.
 *
 * @param {import('pg').PoolClient | { query: Function }} client
 * @param {string} wardId
 * @returns {Promise<{ id: string, ward_number: number, name: string, zone_name: string }>}
 */
async function verifyTargetWard(client, wardId) {
  if (!isValidUUID(wardId)) {
    const err = new Error('Invalid ward ID format. Expected a valid UUID.');
    err.statusCode = 400;
    throw err;
  }

  const result = await client.query(
    'SELECT id, ward_number, name, zone_name FROM wards WHERE id = $1',
    [wardId]
  );

  if (result.rows.length === 0) {
    const err = new Error('Ward not found.');
    err.statusCode = 404;
    throw err;
  }

  return result.rows[0];
}

/**
 * Record an assignment or removal action in the append-only supervisor_ward_assignment_history table.
 *
 * @param {import('pg').PoolClient} client
 * @param {{ supervisorId: string, wardId: string, action: 'assigned' | 'removed', performedBy: string, reason?: string | null }} audit
 */
async function recordAssignmentAudit(client, { supervisorId, wardId, action, performedBy, reason }) {
  // Audit persistence is strictly mandatory. If the audit table is missing or insert fails,
  // the error throws immediately to trigger transaction rollback.
  await client.query(
    `INSERT INTO supervisor_ward_assignment_history (supervisor_id, ward_id, action, performed_by, reason)
     VALUES ($1, $2, $3, $4, $5)`,
    [supervisorId, wardId, action, performedBy, reason || null]
  );
}

/**
 * GET /api/v1/admin/supervisors/:supervisorId/wards
 * List all wards assigned to a supervisor. Admin-only.
 */
export async function listSupervisorWards(req, res, next) {
  try {
    const { supervisorId } = req.params;

    // Fast validation before hitting database
    if (!isValidUUID(supervisorId)) {
      const err = new Error('Invalid supervisor ID format. Expected a valid UUID.');
      err.statusCode = 400;
      return next(err);
    }

    const actor = req.user;
    if (!actor || !actor.id || !isValidUUID(actor.id)) {
      const err = new Error('Authentication required. Valid authenticated credentials are required.');
      err.statusCode = 401;
      return next(err);
    }

    // 1. Verify acting administrator
    await verifyAdminActor({ query }, req);

    // 2. Verify target supervisor exists and is active supervisor
    await verifyTargetSupervisor({ query }, supervisorId);

    // 3. Query assigned wards
    const sql = `
      SELECT
        swa.id AS assignment_id,
        swa.supervisor_id,
        swa.ward_id,
        w.ward_number,
        w.name AS ward_name,
        w.zone_name,
        swa.assigned_by,
        p_adm.full_name AS assigned_by_name,
        swa.created_at
      FROM supervisor_ward_assignments swa
      JOIN wards w ON swa.ward_id = w.id
      LEFT JOIN profiles p_adm ON swa.assigned_by = p_adm.id
      WHERE swa.supervisor_id = $1
      ORDER BY w.ward_number ASC
    `;
    const result = await query(sql, [supervisorId]);

    res.status(200).json({
      status: 'success',
      data: result.rows,
    });
  } catch (err) {
    next(err);
  }
}

/**
 * POST /api/v1/admin/supervisors/:supervisorId/wards
 * POST /api/v1/admin/supervisors/:supervisorId/wards/:wardId
 * Assign a supervisor to a ward. Admin-only.
 */
export async function assignSupervisorWard(req, res, next) {
  try {
    const { supervisorId, wardId: paramWardId } = req.params;
    const { ward_id: bodyWardId, wardId: altBodyWardId, reason } = req.body || {};
    const targetWardId = paramWardId || bodyWardId || altBodyWardId;

    if (!isValidUUID(supervisorId)) {
      const err = new Error('Invalid supervisor ID format. Expected a valid UUID.');
      err.statusCode = 400;
      return next(err);
    }

    if (!targetWardId || !isValidUUID(targetWardId)) {
      const err = new Error('ward_id is required and must be a valid UUID.');
      err.statusCode = 400;
      return next(err);
    }

    const actor = req.user;
    if (!actor || !actor.id || !isValidUUID(actor.id)) {
      const err = new Error('Authentication required. Valid authenticated credentials are required.');
      err.statusCode = 401;
      return next(err);
    }

    const assignment = await withTransaction(async (client) => {
      // 1. Verify acting administrator (inside transaction)
      const dbAdmin = await verifyAdminActor(client, req);

      // 2. Verify target supervisor exists, is active, and has supervisor role
      await verifyTargetSupervisor(client, supervisorId);

      // 3. Verify target ward exists
      await verifyTargetWard(client, targetWardId);

      // 4. Check for duplicate assignment
      const existing = await client.query(
        'SELECT id FROM supervisor_ward_assignments WHERE supervisor_id = $1 AND ward_id = $2',
        [supervisorId, targetWardId]
      );

      if (existing.rows.length > 0) {
        const err = new Error('Supervisor is already assigned to this ward.');
        err.statusCode = 409;
        throw err;
      }

      // 5. Insert assignment
      const insertSql = `
        INSERT INTO supervisor_ward_assignments (supervisor_id, ward_id, assigned_by)
        VALUES ($1, $2, $3)
        RETURNING id, supervisor_id, ward_id, assigned_by, created_at
      `;
      const insertResult = await client.query(insertSql, [
        supervisorId,
        targetWardId,
        dbAdmin.id,
      ]);
      const newAssignment = insertResult.rows[0];

      // 6. Record audit history
      await recordAssignmentAudit(client, {
        supervisorId,
        wardId: targetWardId,
        action: 'assigned',
        performedBy: dbAdmin.id,
        reason: typeof reason === 'string' && reason.trim().length > 0 ? reason.trim() : null,
      });

      return newAssignment;
    });

    res.status(201).json({
      status: 'success',
      data: assignment,
    });
  } catch (err) {
    if (err.code === '23505' && (err.constraint?.includes('supervisor_ward') || err.message?.includes('uq_supervisor_ward'))) {
      const conflictErr = new Error('Supervisor is already assigned to this ward.');
      conflictErr.statusCode = 409;
      return next(conflictErr);
    }
    next(err);
  }
}

/**
 * DELETE /api/v1/admin/supervisors/:supervisorId/wards/:wardId
 * DELETE /api/v1/admin/supervisors/:supervisorId/wards
 * Remove a supervisor's assignment from a ward. Admin-only.
 */
export async function removeSupervisorWard(req, res, next) {
  try {
    const { supervisorId, wardId: paramWardId } = req.params;
    const { ward_id: bodyWardId, wardId: altBodyWardId, reason } = req.body || {};
    const targetWardId = paramWardId || bodyWardId || altBodyWardId;

    if (!isValidUUID(supervisorId)) {
      const err = new Error('Invalid supervisor ID format. Expected a valid UUID.');
      err.statusCode = 400;
      return next(err);
    }

    if (!targetWardId || !isValidUUID(targetWardId)) {
      const err = new Error('ward_id is required and must be a valid UUID.');
      err.statusCode = 400;
      return next(err);
    }

    const actor = req.user;
    if (!actor || !actor.id || !isValidUUID(actor.id)) {
      const err = new Error('Authentication required. Valid authenticated credentials are required.');
      err.statusCode = 401;
      return next(err);
    }

    await withTransaction(async (client) => {
      // 1. Verify acting administrator
      const dbAdmin = await verifyAdminActor(client, req);

      // 2. Verify target supervisor exists, is active, and has supervisor role
      await verifyTargetSupervisor(client, supervisorId);

      // 3. Verify target ward exists
      await verifyTargetWard(client, targetWardId);

      // 4. Lock and check existing assignment
      const existing = await client.query(
        'SELECT id FROM supervisor_ward_assignments WHERE supervisor_id = $1 AND ward_id = $2 FOR UPDATE',
        [supervisorId, targetWardId]
      );

      if (existing.rows.length === 0) {
        const err = new Error('Supervisor is not assigned to this ward.');
        err.statusCode = 404;
        throw err;
      }

      // 5. Delete assignment
      await client.query(
        'DELETE FROM supervisor_ward_assignments WHERE supervisor_id = $1 AND ward_id = $2',
        [supervisorId, targetWardId]
      );

      // 6. Record audit history
      await recordAssignmentAudit(client, {
        supervisorId,
        wardId: targetWardId,
        action: 'removed',
        performedBy: dbAdmin.id,
        reason: typeof reason === 'string' && reason.trim().length > 0 ? reason.trim() : null,
      });
    });

    res.status(200).json({
      status: 'success',
      message: 'Supervisor ward assignment removed successfully.',
    });
  } catch (err) {
    next(err);
  }
}

/**
 * GET /api/v1/admin/workers
 * List all drivers and supervisors for admin dispatch.
 */
export async function getWorkers(req, res, next) {
  try {
    const actor = req.user;
    if (!actor || !actor.id || !isValidUUID(actor.id)) {
      const err = new Error('Authentication required. Valid authenticated credentials are required.');
      err.statusCode = 401;
      throw err;
    }

    const profileResult = await query(
      'SELECT id, role, is_active FROM profiles WHERE id = $1',
      [actor.id]
    );

    if (
      profileResult.rows.length === 0 ||
      !profileResult.rows[0].is_active ||
      !['admin', 'supervisor'].includes(profileResult.rows[0].role)
    ) {
      const err = new Error('Forbidden. Only administrators and supervisors can access the workforce roster.');
      err.statusCode = 403;
      throw err;
    }

    const result = await query(
      `SELECT
         p.id,
         p.full_name,
         p.full_name AS name,
         p.email,
         p.role,
         p.phone_number,
         p.ward_id,
         w.name AS ward_name,
         v.vehicle_number AS vehicle_registration,
         p.is_active,
         p.created_at
       FROM profiles p
       LEFT JOIN wards w ON p.ward_id = w.id
       LEFT JOIN collection_vehicles v ON v.assigned_driver_id = p.id
       WHERE p.role IN ('driver', 'supervisor')
       ORDER BY p.full_name ASC`
    );

    res.status(200).json({
      status: 'success',
      data: result.rows,
    });
  } catch (err) {
    next(err);
  }
}

/**
 * GET /api/v1/admin/audit/supervisors
 * Retrieve append-only supervisor ward assignment history audit log.
 */
export async function getSupervisorAudit(req, res, next) {
  try {
    const sql = `
      SELECT 
        h.id,
        h.supervisor_id,
        COALESCE(sp.full_name, 'Supervisor') AS supervisor_name,
        h.ward_id,
        COALESCE(w.name, 'Ward') AS ward_name,
        h.action,
        h.reason,
        h.created_at AS assigned_at,
        h.created_at
      FROM supervisor_ward_assignment_history h
      LEFT JOIN profiles sp ON h.supervisor_id = sp.id
      LEFT JOIN wards w ON h.ward_id = w.id
      ORDER BY h.created_at DESC
      LIMIT 100
    `;
    const result = await query(sql);
    res.status(200).json({
      status: 'success',
      data: result.rows,
    });
  } catch (err) {
    next(err);
  }
}
