import { Router } from 'express';
import { query } from '../config/database.js';
import { requireAuth } from '../middlewares/auth.js';

const router = Router();

router.patch('/profile', requireAuth, async (req, res, next) => {
  try {
    const userId = req.user.id;
    const { name, ward_id } = req.body || {};

    let resolvedWardId = ward_id;
    if (ward_id === '' || ward_id === 'all') {
      resolvedWardId = null;
    }

    const updateSql = `
      UPDATE profiles
      SET 
        full_name = COALESCE($1, full_name),
        ward_id = CASE WHEN $2::uuid IS NULL THEN ward_id ELSE $2::uuid END,
        updated_at = NOW()
      WHERE id = $3
      RETURNING id, email, full_name, role, ward_id, is_active
    `;

    const result = await query(updateSql, [
      name && name.trim() ? name.trim() : null,
      resolvedWardId || null,
      userId
    ]);

    if (result.rows.length === 0) {
      return res.status(404).json({
        status: 'error',
        message: 'User profile not found.',
      });
    }

    const u = result.rows[0];

    // Fetch ward name if ward_id is set
    let wardName = null;
    if (u.ward_id) {
      const wRes = await query('SELECT name FROM wards WHERE id = $1', [u.ward_id]);
      if (wRes.rows.length > 0) wardName = wRes.rows[0].name;
    }

    const profile = {
      ...u,
      name: u.full_name,
      ward_name: wardName,
      assigned_ward_ids: u.ward_id ? [u.ward_id] : [],
    };

    res.status(200).json({
      status: 'success',
      data: profile,
    });
  } catch (err) {
    next(err);
  }
});

router.get('/profile', requireAuth, async (req, res, next) => {
  try {
    const userId = req.user.id;
    const result = await query(
      `SELECT p.id, p.email, p.full_name, p.role, p.ward_id, p.is_active, w.name AS ward_name
       FROM profiles p
       LEFT JOIN wards w ON p.ward_id = w.id
       WHERE p.id = $1`,
      [userId]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        status: 'error',
        message: 'User profile not found.',
      });
    }

    const u = result.rows[0];
    const profile = {
      ...u,
      name: u.full_name,
      assigned_ward_ids: u.ward_id ? [u.ward_id] : [],
    };

    res.status(200).json({
      status: 'success',
      data: profile,
    });
  } catch (err) {
    next(err);
  }
});

export default router;

