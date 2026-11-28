import 'dotenv/config';
import { closePool, query } from '../src/config/database.js';
import { isConfiguredAdminEmail } from '../src/config/adminIdentity.js';

const usage = 'Usage: node bin/manage-user.js list | <email> <admin|citizen> [fullName] [wardNumber]';

try {
  const [emailArg = 'list', role, fullName, wardNumber] = process.argv.slice(2);

  if (emailArg === 'list') {
    const { rows } = await query(
      'SELECT p.email, p.full_name, p.role, p.is_active, w.ward_number FROM profiles p LEFT JOIN wards w ON w.id = p.ward_id ORDER BY p.role, p.email'
    );
    console.table(rows);
  } else {
    const email = emailArg.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || !['admin', 'citizen'].includes(role)) {
      throw new Error(usage);
    }
    if (role === 'admin' && !isConfiguredAdminEmail(email)) {
      throw new Error('Set ADMIN_EMAIL to this address before provisioning the administrator.');
    }
    let wardId = null;
    if (wardNumber !== undefined) {
      if (!/^\d+$/.test(wardNumber)) throw new Error('Ward number must be an integer.');
      const ward = await query('SELECT id FROM wards WHERE ward_number = $1', [wardNumber]);
      wardId = ward.rows[0]?.id;
      if (!wardId) throw new Error('Ward not found.');
    }
    const name = fullName?.trim() || null;
    const result = await query(
      `INSERT INTO profiles (email, full_name, role, ward_id)
       VALUES ($1, COALESCE($2, split_part($1, '@', 1)), $3, $4)
       ON CONFLICT (LOWER(TRIM(email))) DO UPDATE SET
         role = EXCLUDED.role,
         full_name = COALESCE($2, profiles.full_name),
         ward_id = COALESCE(EXCLUDED.ward_id, profiles.ward_id)
       RETURNING email, role, is_active, password_hash IS NOT NULL AS has_password`,
      [email, name, role, wardId]
    );
    const profile = result.rows[0];
    console.log(`Saved ${profile.email} as ${profile.role}.`);
    if (!profile.has_password) console.log('Set a password with bin/set-password.js before signing in.');
  }
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
} finally {
  await closePool();
}
