import { Router } from 'express';
import crypto from 'node:crypto';
import { query } from '../config/database.js';

const router = Router();

/**
 * In non-production environments (development & test), allow direct password/demo authentication.
 * In strict production environments, require Clerk unless explicitly enabled.
 */
function requireTestLegacyAuth(req, res, next) {
  if (process.env.NODE_ENV !== 'production' || process.env.ALLOW_LOCAL_AUTH === 'true') {
    return next();
  }
  return res.status(410).json({
    status: 'error',
    message: 'This endpoint has been retired in production. Use the Clerk sign-in or sign-up flow.',
  });
}

// Demo accounts catalog for fallback / dev authentication
export const DEMO_USERS = {
  'citizen@demo.in': {
    id: '13a798f0-a7c0-4298-9774-c1b2fd1ec89a',
    email: 'citizen@demo.in',
    full_name: 'Dev Citizen Priya',
    name: 'Dev Citizen Priya',
    role: 'citizen',
    ward_id: 'af3f21c1-da81-46c1-9eb4-0634ef660b3c',
    assigned_ward_ids: ['af3f21c1-da81-46c1-9eb4-0634ef660b3c'],
    is_active: true,
  },
  'driver@demo.in': {
    id: '0ebceab7-63da-40d1-a3ee-d72e3b7c07d3',
    email: 'driver@demo.in',
    full_name: 'Dev Driver Ravi',
    name: 'Dev Driver Ravi',
    role: 'driver',
    ward_id: 'af3f21c1-da81-46c1-9eb4-0634ef660b3c',
    assigned_ward_ids: ['af3f21c1-da81-46c1-9eb4-0634ef660b3c'],
    is_active: true,
  },
  'supervisor@demo.in': {
    id: '8d39b3ee-39f7-4de9-8ae6-b5728c914532',
    email: 'supervisor@demo.in',
    full_name: 'Dev Supervisor Ward 101',
    name: 'Dev Supervisor Ward 101',
    role: 'supervisor',
    ward_id: 'af3f21c1-da81-46c1-9eb4-0634ef660b3c',
    assigned_ward_ids: ['af3f21c1-da81-46c1-9eb4-0634ef660b3c'],
    is_active: true,
  },
  'admin@demo.in': {
    id: '26a9dfdc-bc63-4ade-af4f-763efdfaf8d9',
    email: 'admin@demo.in',
    full_name: 'System Administrator',
    name: 'System Administrator',
    role: 'admin',
    ward_id: null,
    assigned_ward_ids: [],
    is_active: true,
  },
  'inactive@demo.in': {
    id: '99999999-9999-9999-9999-999999999999',
    email: 'inactive@demo.in',
    full_name: 'Inactive Staff Member',
    name: 'Inactive Staff Member',
    role: 'driver',
    ward_id: null,
    assigned_ward_ids: [],
    is_active: false,
  },
};

/**
 * POST /api/v1/auth/sign-in
 */
router.post('/sign-in', requireTestLegacyAuth, async (req, res, next) => {
  try {
    const { email, password } = req.body || {};
    if (!email || !password) {
      return res.status(400).json({
        status: 'error',
        message: 'Email and password are required.',
      });
    }

    const cleanEmail = email.trim().toLowerCase();

    // Check DB first if available
    try {
      const dbResult = await query(
        `SELECT id, email, full_name, role, ward_id, is_active FROM profiles WHERE LOWER(email) = $1`,
        [cleanEmail]
      );
      if (dbResult && dbResult.rows.length > 0) {
        const u = dbResult.rows[0];
        if (!u.is_active) {
          return res.status(403).json({
            status: 'error',
            code: 'ACCOUNT_INACTIVE',
            message: 'Your account is deactivated. Contact municipal administration.',
          });
        }

        // Query assigned ward IDs for supervisor
        let assignedWards = u.ward_id ? [u.ward_id] : [];
        if (u.role === 'supervisor') {
          try {
            const wardRes = await query(
              'SELECT ward_id FROM supervisor_ward_assignments WHERE supervisor_id = $1',
              [u.id]
            );
            if (wardRes && wardRes.rows.length > 0) {
              assignedWards = wardRes.rows.map((r) => r.ward_id);
            }
          } catch {}
        }

        return res.status(200).json({
          status: 'success',
          data: {
            token: u.id,
            user: {
              ...u,
              name: u.full_name,
              assigned_ward_ids: assignedWards,
            },
          },
        });
      }
    } catch {
      // DB not connected, proceed to demo users
    }

    // Fallback to demo credentials catalog
    // In development mode, auto-provision the requested role so any email can be tested
    if (process.env.NODE_ENV === 'development') {
      let role = 'citizen';
      if (cleanEmail.includes('admin')) role = 'admin';
      else if (cleanEmail.includes('supervisor')) role = 'supervisor';
      else if (cleanEmail.includes('driver')) role = 'driver';

      try {
        const wardRes = await query('SELECT id FROM wards WHERE is_active = true LIMIT 1');
        const defaultWardId = wardRes.rows[0]?.id || null;

        const insertRes = await query(
          `INSERT INTO profiles (clerk_user_id, email, full_name, role, ward_id, is_active)
           VALUES ($1, $2, $3, $4, $5, true)
           ON CONFLICT (LOWER(TRIM(email))) DO UPDATE SET role = EXCLUDED.role
           RETURNING id, email, full_name, role, ward_id, is_active`,
          [`usr_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`, cleanEmail, cleanEmail.split('@')[0], role, defaultWardId]
        );
        if (insertRes && insertRes.rows.length > 0) {
          const u = insertRes.rows[0];

          if (u.role === 'supervisor' && defaultWardId) {
            await query(
              `INSERT INTO supervisor_ward_assignments (supervisor_id, ward_id, assigned_by)
               VALUES ($1, $2, $1)
               ON CONFLICT (supervisor_id, ward_id) DO NOTHING`,
              [u.id, defaultWardId]
            );
          }

          return res.status(200).json({
            status: 'success',
            data: {
              token: u.id,
              user: {
                ...u,
                name: u.full_name,
                assigned_ward_ids: defaultWardId ? [defaultWardId] : [],
              },
            },
          });
        }
      } catch {}
    }

    const demo = DEMO_USERS[cleanEmail];
    if (demo) {
      if (!demo.is_active) {
        return res.status(403).json({
          status: 'error',
          code: 'ACCOUNT_INACTIVE',
          message: 'Your account is deactivated. Contact municipal administration.',
        });
      }
      return res.status(200).json({
        status: 'success',
        data: {
          token: demo.id,
          user: demo,
        },
      });
    }

    return res.status(401).json({
      status: 'error',
      message: 'Invalid email or password.',
    });
  } catch (err) {
    next(err);
  }
});

/**
 * POST /api/v1/auth/sign-up
 */
router.post('/sign-up', requireTestLegacyAuth, async (req, res, next) => {
  try {
    const { name, email, password, ward_id, role } = req.body || {};
    if (!email || !password || !name) {
      return res.status(400).json({
        status: 'error',
        message: 'Name, email, and password are required.',
      });
    }

    const cleanEmail = email.trim().toLowerCase();
    const assignedRole = ['admin', 'supervisor', 'driver', 'citizen'].includes(role) ? role : 'citizen';

    // Persist to DB if connected
    try {
      const dbResult = await query(
        `INSERT INTO profiles (clerk_user_id, email, full_name, role, ward_id, is_active)
         VALUES ($1, $2, $3, $4, $5, true)
         ON CONFLICT (LOWER(TRIM(email))) DO UPDATE SET full_name = EXCLUDED.full_name
         RETURNING id, email, full_name, role, ward_id, is_active`,
        [`usr_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`, cleanEmail, name.trim(), assignedRole, ward_id || null]
      );
      if (dbResult && dbResult.rows.length > 0) {
        const u = dbResult.rows[0];
        return res.status(201).json({
          status: 'success',
          data: {
            token: u.id,
            user: {
              ...u,
              name: u.full_name,
              assigned_ward_ids: u.ward_id ? [u.ward_id] : [],
            },
          },
        });
      }
    } catch {}

    const newUser = {
      id: crypto.randomUUID(),
      email: cleanEmail,
      full_name: name.trim(),
      role: assignedRole,
      ward_id: ward_id || null,
      assigned_ward_ids: ward_id ? [ward_id] : [],
      is_active: true,
    };

    return res.status(201).json({
      status: 'success',
      data: {
        token: newUser.id,
        user: newUser,
      },
    });
  } catch (err) {
    next(err);
  }
});

/**
 * GET /api/v1/auth/me
 */
router.get('/me', async (req, res, next) => {
  try {
    const actor = req.user;
    if (!actor || !actor.id) {
      return res.status(401).json({
        status: 'error',
        message: 'Authentication required.',
      });
    }

    let profile = null;
    try {
      const dbRes = await query(
        `SELECT p.id, p.email, p.full_name, p.full_name AS name, p.role, p.ward_id, p.is_active, w.name AS ward_name
         FROM profiles p
         LEFT JOIN wards w ON p.ward_id = w.id
         WHERE p.id = $1`,
        [actor.id]
      );
      if (dbRes && dbRes.rows.length > 0) {
        const u = dbRes.rows[0];
        profile = {
          ...u,
          assigned_ward_ids: u.ward_id ? [u.ward_id] : [],
        };
      }
    } catch {}

    if (!profile) {
      const foundDemo = Object.values(DEMO_USERS).find((d) => d.id === actor.id);
      profile = foundDemo ? { ...foundDemo, name: foundDemo.full_name } : {
        id: actor.id,
        email: actor.email,
        name: actor.name || actor.full_name || 'Municipal User',
        full_name: actor.full_name || 'Municipal User',
        role: actor.role || 'citizen',
        ward_id: actor.ward_id || null,
        assigned_ward_ids: actor.ward_id ? [actor.ward_id] : [],
        is_active: actor.is_active ?? true,
      };
    }

    if (profile.role === 'supervisor') {
      try {
        const wardRes = await query(
          'SELECT ward_id FROM supervisor_ward_assignments WHERE supervisor_id = $1',
          [profile.id]
        );
        if (wardRes && wardRes.rows.length > 0) {
          profile.assigned_ward_ids = wardRes.rows.map((r) => r.ward_id);
        }
      } catch {}
    }

    if (profile.role === 'driver') {
      try {
        const vehRes = await query(
          'SELECT vehicle_number FROM collection_vehicles WHERE assigned_driver_id = $1 LIMIT 1',
          [profile.id]
        );
        if (vehRes && vehRes.rows.length > 0) {
          profile.vehicle_registration = vehRes.rows[0].vehicle_number;
        }
      } catch {}
    }

    return res.status(200).json({
      status: 'success',
      data: profile,
    });
  } catch (err) {
    next(err);
  }
});

/**
 * POST /api/v1/auth/forgot-password
 */
router.post('/forgot-password', requireTestLegacyAuth, (req, res) => {
  res.status(200).json({
    status: 'success',
    data: {
      message: 'If the email exists, a password reset link has been dispatched.',
    },
  });
});

export default router;
