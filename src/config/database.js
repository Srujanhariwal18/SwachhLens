import { readFileSync, existsSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import pg from 'pg';

const { Pool } = pg;

const __dirname = dirname(fileURLToPath(import.meta.url));

/**
 * Build PostgreSQL pool configuration from environment variables.
 *
 * Supports two modes:
 *   1. DATABASE_URL connection string (preferred for Supabase).
 *   2. Individual PGHOST / PGPORT / PGDATABASE / PGUSER / PGPASSWORD variables.
 *
 * TLS is always required unless NODE_ENV is explicitly "test".
 * When a CA certificate file exists at DATABASE_CA_PATH (or the default
 * certs/supabase-ca.crt), it is loaded so that the Supabase root CA
 * is trusted without disabling certificate verification.
 */
function buildPoolConfig() {
  const config = {};

  if (process.env.DATABASE_URL) {
    config.connectionString = process.env.DATABASE_URL;
  }

  // Require TLS for all environments except test (which uses mocks).
  if (process.env.NODE_ENV !== 'test') {
    const ssl = { rejectUnauthorized: true };

    // Load the Supabase root CA certificate if available.
    const caPath = process.env.DATABASE_CA_PATH
      || resolve(__dirname, '..', '..', 'certs', 'supabase-ca.crt');

    if (existsSync(caPath)) {
      ssl.ca = readFileSync(caPath, 'utf8');
    }

    config.ssl = ssl;
  }

  // Connection pool limits
  config.max = Number(process.env.PG_POOL_MAX) || 10;
  config.idleTimeoutMillis = Number(process.env.PG_IDLE_TIMEOUT) || 30000;
  config.connectionTimeoutMillis = Number(process.env.PG_CONNECT_TIMEOUT) || 5000;

  return config;
}

const pool = new Pool(buildPoolConfig());

// Log connection errors without exposing credentials.
pool.on('error', (err) => {
  console.error('Unexpected database pool error:', err.message);
});

/**
 * Execute a parameterized SQL query.
 * @param {string} text   SQL statement with $1, $2, … placeholders.
 * @param {any[]}  params Bind parameters.
 * @returns {Promise<pg.QueryResult>}
 */
async function query(text, params) {
  return pool.query(text, params);
}

/**
 * Verify database connectivity with a lightweight query.
 * @returns {Promise<boolean>} true when the database is reachable.
 */
async function checkConnection() {
  try {
    await pool.query('SELECT 1');
    return true;
  } catch {
    return false;
  }
}

export { pool, query, checkConnection, buildPoolConfig };
