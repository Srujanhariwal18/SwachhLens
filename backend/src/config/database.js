import { readFileSync, existsSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import pg from 'pg';

const { Pool } = pg;
const __dirname = dirname(fileURLToPath(import.meta.url));

/**
 * Build PostgreSQL pool configuration from environment variables.
 *
 * Separation of concerns:
 * - This function is pure and has no network side-effects.
 * - Certificate verification is strictly enforced (rejectUnauthorized: true).
 * - It never disables certificate verification, regardless of NODE_ENV.
 *
 * @param {Record<string, string | undefined>} [env=process.env]
 * @returns {pg.PoolConfig}
 */
export function buildPoolConfig(env = process.env) {
  const config = {};

  if (env.DATABASE_URL) {
    config.connectionString = env.DATABASE_URL;
  }

  // Explicit opt-out for local unencrypted Postgres only (e.g. DATABASE_SSL=false or PGSSLMODE=disable).
  // When TLS is enabled, rejectUnauthorized is strictly true to prevent MITM attacks.
  const isSslDisabled = env.DATABASE_SSL === 'false' || env.PGSSLMODE === 'disable';

  if (!isSslDisabled) {
    const ssl = { rejectUnauthorized: true };

    const caPath = env.DATABASE_CA_PATH
      || resolve(__dirname, '..', '..', 'certs', 'supabase-ca.crt');

    if (existsSync(caPath)) {
      ssl.ca = readFileSync(caPath, 'utf8');
    }

    config.ssl = ssl;

    if (config.connectionString && config.connectionString.includes('sslmode=')) {
      config.connectionString = config.connectionString
        .replace(/([?&])sslmode=[^&]+(&|$)/, '$1')
        .replace(/[?&]$/, '');
    }
  }

  config.max = Number(env.PG_POOL_MAX) || 10;
  config.idleTimeoutMillis = Number(env.PG_IDLE_TIMEOUT) || 30000;
  config.connectionTimeoutMillis = Number(env.PG_CONNECT_TIMEOUT) || 5000;

  return config;
}

/**
 * Factory function to create a new pg.Pool with safe error logging.
 *
 * @param {pg.PoolConfig} [customConfig]
 * @returns {pg.Pool}
 */
export function createPool(customConfig) {
  const poolConfig = customConfig || buildPoolConfig();
  const newPool = new Pool(poolConfig);

  newPool.on('error', (err) => {
    // Log message only; never log connection string, queries, or credentials.
    console.error('Unexpected database pool error:', err.message);
  });

  return newPool;
}

// Lazy singleton pool: only instantiated when explicitly accessed.
// Prevents active pool creation during unit tests.
let defaultPool = null;

export function getPool() {
  if (!defaultPool) {
    defaultPool = createPool();
  }
  return defaultPool;
}

/**
 * Set the default pool instance. Used primarily in automated tests for mock injection.
 * @param {pg.Pool | null} customPool
 */
export function setPool(customPool) {
  defaultPool = customPool;
}

/**
 * Safely close the default pool and reset the singleton reference.
 */
export async function closePool() {
  if (defaultPool) {
    const p = defaultPool;
    defaultPool = null;
    await p.end();
  }
}

/**
 * Execute a parameterized SQL query on the default pool.
 * @param {string} text - Parameterized SQL statement ($1, $2, ...)
 * @param {any[]} [params] - Query parameters
 * @returns {Promise<pg.QueryResult>}
 */
export async function query(text, params) {
  if (!defaultPool && (!process.env.DATABASE_URL || process.env.DATABASE_URL.includes('[YOUR_DB_PASSWORD]'))) {
    const err = new Error('Database not configured: please set DATABASE_URL with your Supabase database password in .env');
    err.statusCode = 503;
    throw err;
  }
  return getPool().query(text, params);
}

/**
 * Execute a callback within an isolated database transaction.
 * Automatically handles client checkout, BEGIN, COMMIT, ROLLBACK, and client release.
 * @template T
 * @param {(client: pg.PoolClient) => Promise<T>} callback
 * @returns {Promise<T>}
 */
export async function withTransaction(callback) {
  if (!defaultPool && (!process.env.DATABASE_URL || process.env.DATABASE_URL.includes('[YOUR_DB_PASSWORD]'))) {
    const err = new Error('Database not configured: please set DATABASE_URL with your Supabase database password in .env');
    err.statusCode = 503;
    throw err;
  }
  const p = getPool();
  const client = await p.connect();
  try {
    await client.query('BEGIN');
    const result = await callback(client);
    await client.query('COMMIT');
    return result;
  } catch (err) {
    try {
      await client.query('ROLLBACK');
    } catch (rollbackErr) {
      console.error('Warning: Transaction rollback failed:', rollbackErr.message);
    }
    throw err;
  } finally {
    client.release();
  }
}

/**
 * Lightweight connectivity check.
 * @param {pg.Pool} [poolInstance] - Optional pool instance for dependency injection.
 * @returns {Promise<boolean>}
 */
export async function checkConnection(poolInstance) {
  try {
    const p = poolInstance || getPool();
    await p.query('SELECT 1');
    return true;
  } catch {
    return false;
  }
}

// Backward-compatible Proxy: accessing pool properties triggers lazy initialization.
// Merely importing { pool } will NOT instantiate a database pool.
export const pool = new Proxy({}, {
  get(target, prop, receiver) {
    return Reflect.get(getPool(), prop, receiver);
  },
});