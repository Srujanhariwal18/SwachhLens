/**
 * bin/migrate.js
 *
 * Database migration runner for Public Waste Collection Monitoring System.
 *
 * Safety properties:
 * - Acquires a PostgreSQL session-level advisory lock on a single dedicated client
 *   before inspecting or applying any migration.
 * - Verifies SHA-256 checksums of previously applied migrations; aborts on drift.
 * - Executes each migration in an isolated transaction (BEGIN / DDL / INSERT INTO
 *   schema_migrations / COMMIT) on the same dedicated client connection.
 * - Rolls back and aborts immediately on any SQL or runtime error.
 * - Releases the advisory lock and the client in a finally block in all cases.
 * - Errors during lock release are logged but do not suppress the original error.
 * - Never drops, truncates, or resets existing database objects or data.
 */

import 'dotenv/config';
import { readFileSync, readdirSync } from 'node:fs';
import { resolve, join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import { createPool } from '../src/config/database.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
const MIGRATIONS_DIR = resolve(__dirname, '..', 'migrations');

/**
 * 64-bit signed integer used as an advisory lock key.
 * Unique to this application; must not collide with other pg_advisory_lock users.
 */
const ADVISORY_LOCK_ID = 847291038572019482n;

/**
 * Compute a SHA-256 hex digest for the given file content.
 * Line endings are normalized to LF before hashing to avoid
 * OS-specific differences between CRLF (Windows) and LF (Unix).
 * @param {string} content - Raw file content.
 * @returns {string} 64-character hex string.
 */
function computeChecksum(content) {
  const normalized = content.replace(/\r\n/g, '\n');
  return createHash('sha256').update(normalized, 'utf8').digest('hex');
}

/**
 * Load and sort all .sql files from the migrations directory.
 * Files are sorted strictly by the numeric prefix (e.g. 001, 002).
 * @returns {{ version: string, name: string, file: string, sql: string, checksum: string }[]}
 */
function loadMigrationFiles() {
  const files = readdirSync(MIGRATIONS_DIR)
    .filter((f) => f.endsWith('.sql'))
    .sort();

  return files.map((file) => {
    const version = file.split('_')[0];
    const name = file.replace(/^\d+_/, '').replace(/\.sql$/, '');
    const sql = readFileSync(join(MIGRATIONS_DIR, file), 'utf8');
    const checksum = computeChecksum(sql);
    return { version, name, file, sql, checksum };
  });
}

/**
 * Ensure the schema_migrations tracking table exists.
 * Uses IF NOT EXISTS to be safe when re-running after an interrupted first migration.
 * @param {import('pg').PoolClient} client
 */
async function ensureTrackingTable(client) {
  await client.query(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      version    VARCHAR(50)  PRIMARY KEY,
      name       VARCHAR(255) NOT NULL,
      applied_at TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
      checksum   VARCHAR(64)  NOT NULL
    )
  `);
}

/**
 * Fetch all previously applied migrations from schema_migrations.
 * @param {import('pg').PoolClient} client
 * @returns {Promise<Map<string, { name: string, checksum: string }>>}
 */
async function fetchAppliedMigrations(client) {
  const result = await client.query(
    'SELECT version, name, checksum FROM schema_migrations ORDER BY version'
  );
  const map = new Map();
  for (const row of result.rows) {
    map.set(row.version, { name: row.name, checksum: row.checksum });
  }
  return map;
}

async function run() {
  const pool = createPool();
  let client = null;
  let originalError = null;

  try {
    client = await pool.connect();

    // --- Acquire exclusive advisory lock ---
    const lockResult = await client.query(
      'SELECT pg_try_advisory_lock($1::bigint) AS acquired',
      [ADVISORY_LOCK_ID.toString()]
    );
    if (!lockResult.rows[0].acquired) {
      console.error(
        'ERROR: Another migration runner is currently active ' +
        `(advisory lock ${ADVISORY_LOCK_ID} is held). Aborting to prevent concurrent migrations.`
      );
      process.exit(1);
    }
    console.log('Advisory lock acquired.');

    // --- Ensure tracking table exists ---
    await ensureTrackingTable(client);

    // --- Load migration files ---
    const migrations = loadMigrationFiles();
    console.log(`Found ${migrations.length} migration file(s).`);

    // --- Load applied migrations and validate checksums ---
    const applied = await fetchAppliedMigrations(client);

    for (const migration of migrations) {
      if (applied.has(migration.version)) {
        const record = applied.get(migration.version);
        if (record.checksum !== migration.checksum) {
          console.error(
            `\nERROR: Checksum mismatch in applied migration ${migration.file}.\n` +
            `  Recorded : ${record.checksum}\n` +
            `  Local    : ${migration.checksum}\n\n` +
            'Applied migrations must not be modified. Create a new sequential migration instead.'
          );
          process.exit(1);
        }
      }
    }

    // --- Execute pending migrations ---
    const pending = migrations.filter((m) => !applied.has(m.version));

    if (pending.length === 0) {
      console.log('No pending migrations. Database is up to date.');
    } else {
      console.log(`Applying ${pending.length} pending migration(s)...`);
    }

    for (const migration of pending) {
      console.log(`  Applying ${migration.version}: ${migration.name}...`);
      await client.query('BEGIN');
      try {
        await client.query(migration.sql);
        await client.query(
          'INSERT INTO schema_migrations (version, name, checksum) VALUES ($1, $2, $3)',
          [migration.version, migration.name, migration.checksum]
        );
        await client.query('COMMIT');
        console.log(`  ✔ ${migration.version}: ${migration.name}`);
      } catch (err) {
        await client.query('ROLLBACK');
        console.error(`\nERROR in migration ${migration.file}:`, err.message);
        throw err;
      }
    }

    if (pending.length > 0) {
      console.log(`\nAll ${pending.length} migration(s) applied successfully.`);
    }

  } catch (err) {
    originalError = err;
  } finally {
    if (client) {
      // Release advisory lock on the same connection, in the finally block.
      try {
        await client.query(
          'SELECT pg_advisory_unlock($1::bigint)',
          [ADVISORY_LOCK_ID.toString()]
        );
        console.log('Advisory lock released.');
      } catch (unlockErr) {
        // Log but do not suppress the original migration error.
        console.error('Warning: Failed to release advisory lock:', unlockErr.message);
      }
      client.release();
    }
    await pool.end();
  }

  if (originalError) {
    console.error('\nMigration run failed:', originalError.message);
    process.exit(1);
  }
}

run();
