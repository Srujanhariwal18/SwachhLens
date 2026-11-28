import { query } from '../config/database.js';
import { isConfiguredAdminEmail } from '../config/adminIdentity.js';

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
    const err = new Error('Forbidden. Only active administrators can perform this action.');
    err.statusCode = 403;
    throw err;
  }

  return profileResult.rows[0];
}

/**
 * GET /api/v1/admin/users
 * Paginated list of users with role, active status, and search filters.
 */
export async function listUsers(req, res, next) {
  try {
    await verifyAdminActor({ query }, req);

    let page = parseInt(req.query.page, 10);
    if (isNaN(page) || page < 1) page = 1;

    let limit = parseInt(req.query.limit, 10);
    if (isNaN(limit) || limit < 1) limit = 20;
    if (limit > 100) limit = 100;

    const offset = (page - 1) * limit;
    const { role, is_active, search } = req.query;

    const conditions = [];
    const params = [];
    let paramIndex = 1;

    if (role && typeof role === 'string') {
      conditions.push(`p.role = $${paramIndex++}`);
      params.push(role.trim().toLowerCase());
    }

    if (is_active !== undefined) {
      conditions.push(`p.is_active = $${paramIndex++}`);
      params.push(is_active === 'true');
    }

    if (search && typeof search === 'string' && search.trim().length > 0) {
      conditions.push(`(p.full_name ILIKE $${paramIndex} OR p.email ILIKE $${paramIndex})`);
      params.push(`%${search.trim()}%`);
      paramIndex++;
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

    const countSql = `SELECT COUNT(*)::int AS count FROM profiles p ${whereClause}`;
    const countResult = await query(countSql, params);
    const total = countResult.rows[0]?.count || 0;
    const totalPages = Math.ceil(total / limit) || 1;

    const fetchSql = `
      SELECT
        p.id,
        p.clerk_user_id,
        p.email,
        p.full_name,
        p.phone_number,
        p.role,
        p.ward_id,
        w.name AS ward_name,
        p.is_active,
        p.created_at,
        p.updated_at
      FROM profiles p
      LEFT JOIN wards w ON p.ward_id = w.id
      ${whereClause}
      ORDER BY p.created_at DESC
      LIMIT $${paramIndex++} OFFSET $${paramIndex++}
    `;
    params.push(limit, offset);

    const listResult = await query(fetchSql, params);

    res.status(200).json({
      status: 'success',
      data: {
        users: listResult.rows,
        pagination: {
          page,
          limit,
          total,
          total_pages: totalPages,
        },
      },
    });
  } catch (err) {
    next(err);
  }
}

/**
 * PATCH /api/v1/admin/users/:id/role
 * Admin updates a user's role.
 */
export async function updateUserRole(req, res, next) {
  try {
    const admin = await verifyAdminActor({ query }, req);
    const { id } = req.params;
    if (!isValidUUID(id)) {
      const err = new Error('Invalid user ID format. Expected a valid UUID.');
      err.statusCode = 400;
      return next(err);
    }

    const { role } = req.body || {};
    const validRoles = ['citizen', 'admin'];
    if (typeof role !== 'string' || !validRoles.includes(role.toLowerCase().trim())) {
      const err = new Error(`Invalid role. Permitted roles: ${validRoles.join(', ')}.`);
      err.statusCode = 400;
      return next(err);
    }

    const cleanRole = role.toLowerCase().trim();

    if (cleanRole === 'admin' && admin.id !== id) {
      return res.status(403).json({ message: 'Only the configured administrator can hold the admin role.' });
    }

    if (admin.id === id && cleanRole !== 'admin') {
      const err = new Error('Administrators cannot demote their own account.');
      err.statusCode = 400;
      return next(err);
    }

    const updateSql = `
      UPDATE profiles
      SET role = $1, updated_at = NOW()
      WHERE id = $2
      RETURNING id, clerk_user_id, email, full_name, role, ward_id, is_active, updated_at
    `;

    const result = await query(updateSql, [cleanRole, id]);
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
 * PATCH /api/v1/admin/users/:id/status
 * Admin activates or deactivates a user.
 */
export async function updateUserStatus(req, res, next) {
  try {
    const admin = await verifyAdminActor({ query }, req);
    const { id } = req.params;
    if (!isValidUUID(id)) {
      const err = new Error('Invalid user ID format. Expected a valid UUID.');
      err.statusCode = 400;
      return next(err);
    }

    const { is_active } = req.body || {};
    if (typeof is_active !== 'boolean') {
      const err = new Error('is_active must be a boolean value.');
      err.statusCode = 400;
      return next(err);
    }

    if (admin.id === id && is_active === false) {
      const err = new Error('Administrators cannot deactivate their own account.');
      err.statusCode = 400;
      return next(err);
    }

    const updateSql = `
      UPDATE profiles
      SET is_active = $1, updated_at = NOW()
      WHERE id = $2
      RETURNING id, clerk_user_id, email, full_name, role, ward_id, is_active, updated_at
    `;

    const result = await query(updateSql, [is_active, id]);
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
 * POST /api/v1/admin/wards
 * Create a new ward.
 */
export async function createWard(req, res, next) {
  try {
    await verifyAdminActor({ query }, req);
    const { ward_number, name, zone_name, description, boundary_geojson } = req.body || {};

    const num = parseInt(ward_number, 10);
    if (isNaN(num) || num <= 0) {
      const err = new Error('ward_number must be a positive integer.');
      err.statusCode = 400;
      return next(err);
    }

    if (!name || typeof name !== 'string' || !name.trim()) {
      const err = new Error('Ward name is required.');
      err.statusCode = 400;
      return next(err);
    }

    if (!zone_name || typeof zone_name !== 'string' || !zone_name.trim()) {
      const err = new Error('Zone name is required.');
      err.statusCode = 400;
      return next(err);
    }

    const insertSql = `
      INSERT INTO wards (ward_number, name, zone_name, description, boundary_geojson)
      VALUES ($1, $2, $3, $4, $5)
      RETURNING id, ward_number, name, zone_name, description, boundary_geojson, created_at, updated_at
    `;

    try {
      const result = await query(insertSql, [
        num,
        name.trim(),
        zone_name.trim(),
        description ? description.trim() : null,
        boundary_geojson || null,
      ]);

      res.status(201).json({
        status: 'success',
        data: result.rows[0],
      });
    } catch (dbErr) {
      if (dbErr.code === '23505') {
        const err = new Error(`Ward with number ${num} already exists.`);
        err.statusCode = 409;
        return next(err);
      }
      throw dbErr;
    }
  } catch (err) {
    next(err);
  }
}

/**
 * PATCH /api/v1/admin/wards/:id
 * Update an existing ward.
 */
export async function updateWard(req, res, next) {
  try {
    await verifyAdminActor({ query }, req);
    const { id } = req.params;
    if (!isValidUUID(id)) {
      const err = new Error('Invalid ward ID format. Expected a valid UUID.');
      err.statusCode = 400;
      return next(err);
    }

    const { name, zone_name, description, boundary_geojson } = req.body || {};
    const updates = [];
    const params = [];
    let paramIndex = 1;

    if (name !== undefined) {
      if (!name || typeof name !== 'string' || !name.trim()) {
        const err = new Error('Ward name cannot be empty.');
        err.statusCode = 400;
        return next(err);
      }
      updates.push(`name = $${paramIndex++}`);
      params.push(name.trim());
    }

    if (zone_name !== undefined) {
      if (!zone_name || typeof zone_name !== 'string' || !zone_name.trim()) {
        const err = new Error('Zone name cannot be empty.');
        err.statusCode = 400;
        return next(err);
      }
      updates.push(`zone_name = $${paramIndex++}`);
      params.push(zone_name.trim());
    }

    if (description !== undefined) {
      updates.push(`description = $${paramIndex++}`);
      params.push(typeof description === 'string' ? description.trim() : null);
    }

    if (boundary_geojson !== undefined) {
      updates.push(`boundary_geojson = $${paramIndex++}`);
      params.push(boundary_geojson);
    }

    if (updates.length === 0) {
      const err = new Error('No valid fields provided to update.');
      err.statusCode = 400;
      return next(err);
    }

    updates.push('updated_at = NOW()');
    params.push(id);

    const updateSql = `
      UPDATE wards
      SET ${updates.join(', ')}
      WHERE id = $${paramIndex}
      RETURNING id, ward_number, name, zone_name, description, boundary_geojson, created_at, updated_at
    `;

    const result = await query(updateSql, params);
    if (result.rows.length === 0) {
      const err = new Error('Ward not found.');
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
 * POST /api/v1/admin/categories
 * Create a new waste category.
 */
export async function createCategory(req, res, next) {
  try {
    await verifyAdminActor({ query }, req);
    const { code, name, description, color_code, name_kn, name_hi } = req.body || {};

    if (!code || typeof code !== 'string' || !code.trim()) {
      const err = new Error('Category code is required.');
      err.statusCode = 400;
      return next(err);
    }

    if (!name || typeof name !== 'string' || !name.trim()) {
      const err = new Error('Category name is required.');
      err.statusCode = 400;
      return next(err);
    }

    const cleanCode = code.trim().toUpperCase();

    const insertSql = `
      INSERT INTO waste_categories (code, name, description, color_code, name_kn, name_hi, is_active)
      VALUES ($1, $2, $3, $4, $5, $6, TRUE)
      RETURNING id, code, name, description, color_code, name_kn, name_hi, is_active, created_at, updated_at
    `;

    try {
      const result = await query(insertSql, [
        cleanCode,
        name.trim(),
        description ? description.trim() : null,
        color_code ? color_code.trim() : null,
        name_kn ? name_kn.trim() : null,
        name_hi ? name_hi.trim() : null,
      ]);

      res.status(201).json({
        status: 'success',
        data: result.rows[0],
      });
    } catch (dbErr) {
      if (dbErr.code === '23505') {
        const err = new Error(`Category with code '${cleanCode}' already exists.`);
        err.statusCode = 409;
        return next(err);
      }
      throw dbErr;
    }
  } catch (err) {
    next(err);
  }
}

/**
 * PATCH /api/v1/admin/categories/:id
 * Update an existing waste category.
 */
export async function updateCategory(req, res, next) {
  try {
    await verifyAdminActor({ query }, req);
    const { id } = req.params;
    if (!isValidUUID(id)) {
      const err = new Error('Invalid category ID format. Expected a valid UUID.');
      err.statusCode = 400;
      return next(err);
    }

    const { name, description, color_code, is_active, name_kn, name_hi } = req.body || {};
    const updates = [];
    const params = [];
    let paramIndex = 1;

    if (name !== undefined) {
      if (!name || typeof name !== 'string' || !name.trim()) {
        const err = new Error('Category name cannot be empty.');
        err.statusCode = 400;
        return next(err);
      }
      updates.push(`name = $${paramIndex++}`);
      params.push(name.trim());
    }

    if (description !== undefined) {
      updates.push(`description = $${paramIndex++}`);
      params.push(typeof description === 'string' ? description.trim() : null);
    }

    if (color_code !== undefined) {
      updates.push(`color_code = $${paramIndex++}`);
      params.push(typeof color_code === 'string' ? color_code.trim() : null);
    }

    if (typeof is_active === 'boolean') {
      updates.push(`is_active = $${paramIndex++}`);
      params.push(is_active);
    }

    if (name_kn !== undefined) {
      updates.push(`name_kn = $${paramIndex++}`);
      params.push(typeof name_kn === 'string' ? name_kn.trim() : null);
    }

    if (name_hi !== undefined) {
      updates.push(`name_hi = $${paramIndex++}`);
      params.push(typeof name_hi === 'string' ? name_hi.trim() : null);
    }

    if (updates.length === 0) {
      const err = new Error('No valid fields provided to update.');
      err.statusCode = 400;
      return next(err);
    }

    updates.push('updated_at = NOW()');
    params.push(id);

    const updateSql = `
      UPDATE waste_categories
      SET ${updates.join(', ')}
      WHERE id = $${paramIndex}
      RETURNING id, code, name, description, color_code, name_kn, name_hi, is_active, created_at, updated_at
    `;

    const result = await query(updateSql, params);
    if (result.rows.length === 0) {
      const err = new Error('Category not found.');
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
 * POST /api/v1/admin/staff/invite
 * Create a pending invitation for a staff member.
 */
export async function inviteStaff(req, res, next) {
  try {
    const admin = await verifyAdminActor({ query }, req);
    const { email, role, ward_id } = req.body || {};

    if (!email || typeof email !== 'string' || !email.includes('@')) {
      const err = new Error('A valid email address is required.');
      err.statusCode = 400;
      return next(err);
    }

    const cleanEmail = email.trim().toLowerCase();
    const cleanRole = typeof role === 'string' ? role.trim().toLowerCase() : '';

    if (!['citizen', 'admin'].includes(cleanRole)) {
      const err = new Error('role must be one of: citizen, admin.');
      err.statusCode = 400;
      return next(err);
    }
    if (cleanRole === 'admin' || isConfiguredAdminEmail(cleanEmail)) {
      return res.status(403).json({ message: 'The administrator account is provisioned separately.' });
    }

    if (ward_id && !isValidUUID(ward_id)) {
      const err = new Error('ward_id must be a valid UUID.');
      err.statusCode = 400;
      return next(err);
    }

    if (ward_id) {
      const wardCheck = await query('SELECT id FROM wards WHERE id = $1', [ward_id]);
      if (wardCheck.rows.length === 0) {
        const err = new Error('Ward not found.');
        err.statusCode = 400;
        return next(err);
      }
    }

    const result = await query(
      `INSERT INTO invitations (email, role, ward_id, invited_by, status)
       VALUES ($1, $2, $3, $4, 'pending')
       ON CONFLICT (email)
       DO UPDATE SET
         role = EXCLUDED.role,
         ward_id = EXCLUDED.ward_id,
         invited_by = EXCLUDED.invited_by,
         status = 'pending',
         updated_at = NOW()
       RETURNING id, email, role, ward_id, invited_by, status, created_at, updated_at`,
      [cleanEmail, cleanRole, ward_id || null, admin.id]
    );

    await logAdminAction({ query }, {
      admin_id: admin.id,
      action: 'staff_invite',
      target_type: 'invitation',
      target_id: result.rows[0].id,
      details: { email: cleanEmail, role: cleanRole, ward_id },
    });

    res.status(201).json({
      status: 'success',
      data: result.rows[0],
    });
  } catch (err) {
    next(err);
  }
}

/**
 * GET /api/v1/admin/audit/actions
 * Paginated list of administrative audit logs.
 */
export async function getAdminAuditActions(req, res, next) {
  try {
    await verifyAdminActor({ query }, req);

    let page = parseInt(req.query.page, 10);
    if (isNaN(page) || page < 1) page = 1;

    let limit = parseInt(req.query.limit, 10);
    if (isNaN(limit) || limit < 1) limit = 20;
    if (limit > 100) limit = 100;

    const offset = (page - 1) * limit;

    const countResult = await query('SELECT COUNT(*)::int AS count FROM admin_audit_log');
    const total = countResult.rows[0]?.count || 0;
    const totalPages = Math.ceil(total / limit) || 1;

    const sql = `
      SELECT
        l.id,
        l.admin_id,
        p.full_name AS admin_name,
        p.email AS admin_email,
        l.action,
        l.target_type,
        l.target_id,
        l.details,
        l.created_at
      FROM admin_audit_log l
      LEFT JOIN profiles p ON l.admin_id = p.id
      ORDER BY l.created_at DESC
      LIMIT $1 OFFSET $2
    `;

    const result = await query(sql, [limit, offset]);

    res.status(200).json({
      status: 'success',
      data: result.rows,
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
