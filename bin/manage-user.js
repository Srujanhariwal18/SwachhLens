/**
 * bin/manage-user.js
 *
 * CLI tool to manage user roles and provision accounts in the municipal database.
 * Supports: admin, supervisor, driver, citizen.
 *
 * Usage:
 *   node bin/manage-user.js list
 *   node bin/manage-user.js <email> <role> [fullName] [wardNumber]
 *
 * Examples:
 *   node bin/manage-user.js myadmin@city.in admin "Chief Administrator"
 *   node bin/manage-user.js super101@city.in supervisor "Zone Supervisor" 101
 *   node bin/manage-user.js driver1@city.in driver "Field Driver Ramesh" 101
 *   node bin/manage-user.js resident@city.in citizen "Resident User"
 */

import 'dotenv/config';
import crypto from 'node:crypto';
import { createPool } from '../src/config/database.js';

const VALID_ROLES = ['admin', 'supervisor', 'driver', 'citizen'];

async function listUsers(client) {
  const res = await client.query(`
    SELECT 
      p.id, 
      p.email, 
      p.full_name, 
      p.role, 
      p.is_active,
      p.ward_id,
      w.ward_number,
      w.name as ward_name,
      ARRAY_AGG(sw.ward_number) FILTER (WHERE sw.ward_number IS NOT NULL) as supervisor_wards
    FROM profiles p
    LEFT JOIN wards w ON p.ward_id = w.id
    LEFT JOIN supervisor_ward_assignments swa ON swa.supervisor_id = p.id
    LEFT JOIN wards sw ON swa.ward_id = sw.id
    GROUP BY p.id, p.email, p.full_name, p.role, p.is_active, p.ward_id, w.ward_number, w.name
    ORDER BY 
      CASE p.role 
        WHEN 'admin' THEN 1 
        WHEN 'supervisor' THEN 2 
        WHEN 'driver' THEN 3 
        ELSE 4 
      END,
      p.email ASC;
  `);

  console.log('\n========================================================================');
  console.log('              MUNICIPAL DATABASE USER REGISTRY');
  console.log('========================================================================\n');

  if (res.rows.length === 0) {
    console.log('No profiles found in database.');
  } else {
    console.table(
      res.rows.map((r) => ({
        Role: r.role.toUpperCase(),
        Email: r.email,
        Name: r.full_name,
        Active: r.is_active ? 'YES' : 'NO',
        AssignedWards: r.supervisor_wards?.length > 0 
          ? r.supervisor_wards.join(', ') 
          : (r.ward_number ? `Ward ${r.ward_number}` : '-'),
      }))
    );
  }

  console.log('\nTo assign or create a user role:');
  console.log('  node bin/manage-user.js <email> <admin|supervisor|driver|citizen> [fullName] [wardNumber]\n');
}

async function setUserRole(client, emailInput, roleInput, fullNameInput, wardNumberInput) {
  const email = emailInput.trim().toLowerCase();
  const role = roleInput.trim().toLowerCase();

  if (!VALID_ROLES.includes(role)) {
    console.error(`\n[ERROR] Invalid role '${role}'. Must be one of: ${VALID_ROLES.join(', ')}`);
    process.exit(1);
  }

  // Resolve target ward if provided or default for supervisor/driver
  let targetWard = null;
  const wardQueryNumber = Number(wardNumberInput) || (role === 'supervisor' || role === 'driver' ? 101 : null);

  if (wardQueryNumber) {
    const wardRes = await client.query(
      'SELECT id, ward_number, name FROM wards WHERE ward_number = $1',
      [wardQueryNumber]
    );
    if (wardRes.rows.length > 0) {
      targetWard = wardRes.rows[0];
    } else {
      // Pick first ward available
      const anyWard = await client.query('SELECT id, ward_number, name FROM wards ORDER BY ward_number LIMIT 1');
      if (anyWard.rows.length > 0) targetWard = anyWard.rows[0];
    }
  }

  // Check if user already exists
  const existingUser = await client.query(
    'SELECT id, email, full_name, role, ward_id, is_active FROM profiles WHERE LOWER(email) = $1',
    [email]
  );

  let userId;
  let finalName = fullNameInput?.trim();

  if (existingUser.rows.length > 0) {
    userId = existingUser.rows[0].id;
    if (!finalName) finalName = existingUser.rows[0].full_name;

    await client.query(
      `UPDATE profiles 
       SET role = $1, 
           full_name = $2, 
           ward_id = COALESCE($3, ward_id), 
           is_active = TRUE, 
           updated_at = NOW() 
       WHERE id = $4`,
      [role, finalName, targetWard?.id || null, userId]
    );
    console.log(`\n[UPDATED] Existing profile for ${email} updated.`);
  } else {
    userId = crypto.randomUUID();
    const clerkMockId = `usr_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    if (!finalName) {
      finalName = email.split('@')[0].replace(/[._-]/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
    }

    await client.query(
      `INSERT INTO profiles (id, clerk_user_id, email, full_name, role, ward_id, is_active)
       VALUES ($1, $2, $3, $4, $5, $6, TRUE)`,
      [userId, clerkMockId, email, finalName, role, targetWard?.id || null]
    );
    console.log(`\n[CREATED] New profile created for ${email}.`);
  }

  // If supervisor, assign to ward in supervisor_ward_assignments
  if (role === 'supervisor' && targetWard) {
    await client.query(
      `INSERT INTO supervisor_ward_assignments (supervisor_id, ward_id)
       VALUES ($1, $2)
       ON CONFLICT (supervisor_id, ward_id) DO NOTHING`,
      [userId, targetWard.id]
    );
    // Also update ward supervisor_id if null
    await client.query(
      `UPDATE wards SET supervisor_id = $1 WHERE id = $2 AND supervisor_id IS NULL`,
      [userId, targetWard.id]
    );
    console.log(`[ASSIGNED] Assigned supervisor to Ward ${targetWard.ward_number} (${targetWard.name}).`);
  }

  console.log('\n========================================================================');
  console.log('                 USER ROLE CONFIGURED SUCCESSFULLY');
  console.log('========================================================================');
  console.log(`  User ID:    ${userId}`);
  console.log(`  Email:      ${email}`);
  console.log(`  Full Name:  ${finalName}`);
  console.log(`  Role:       ${role.toUpperCase()}`);
  console.log(`  Ward:       ${targetWard ? `Ward ${targetWard.ward_number} (${targetWard.name})` : 'None / All Wards'}`);
  console.log(`  Status:     ACTIVE`);
  console.log('------------------------------------------------------------------------');
  console.log('  How to sign in on the frontend:');
  console.log('  1. Navigate to: http://localhost:5173/sign-in');
  console.log(`  2. Enter Email:    ${email}`);
  console.log(`  3. Enter Password: Demo@1234 (or any password in development)`);
  console.log(`  4. Click 'Sign In' -> Automatically routes to /${role}`);
  console.log('========================================================================\n');
}

async function main() {
  const pool = createPool();
  const client = await pool.connect();

  try {
    const args = process.argv.slice(2);

    if (args.length === 0 || args[0] === 'list') {
      await listUsers(client);
    } else {
      const [email, role, fullName, wardNumber] = args;
      if (!email || !role) {
        console.error('Usage: node bin/manage-user.js <email> <admin|supervisor|driver|citizen> [fullName] [wardNumber]');
        process.exit(1);
      }
      await setUserRole(client, email, role, fullName, wardNumber);
    }
  } finally {
    client.release();
    await pool.end();
  }
}

main().catch((err) => {
  console.error('\n[FATAL ERROR]', err.message);
  process.exit(1);
});

