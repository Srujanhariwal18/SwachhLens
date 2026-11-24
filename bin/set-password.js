// Usage: set LOCAL_AUTH_PASSWORD in your shell, then run:
// node bin/set-password.js existing-account@example.com
import 'dotenv/config';
import { randomBytes, scryptSync } from 'node:crypto';
import pg from 'pg';
const email = process.argv[2]?.trim().toLowerCase();
const password = process.env.LOCAL_AUTH_PASSWORD;
if (!email || !password || password.length < 8 || password.length > 128) {
  throw new Error('Supply an existing account email and LOCAL_AUTH_PASSWORD (8–128 characters).');
}
const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL });
try {
  const salt = randomBytes(16).toString('hex');
  const hash = `${salt}:${scryptSync(password, salt, 64).toString('hex')}`;
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const result = await client.query('UPDATE profiles SET password_hash=$1 WHERE LOWER(TRIM(email))=$2 RETURNING id', [hash, email]);
    if (!result.rowCount) throw new Error('Account not found.');
    await client.query('DELETE FROM auth_sessions WHERE profile_id=$1', [result.rows[0].id]);
    await client.query('COMMIT');
    console.log('Password updated; previous sessions revoked.');
  } catch (error) { await client.query('ROLLBACK'); throw error; }
  finally { client.release(); }
} finally { await pool.end(); }
