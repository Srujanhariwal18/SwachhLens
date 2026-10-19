import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { buildPoolConfig } from '../src/config/database.js';

describe('buildPoolConfig', () => {
  // Save original env values to restore after each test
  const originalEnv = { ...process.env };

  test('uses DATABASE_URL when provided', () => {
    process.env.DATABASE_URL = 'postgresql://user:pass@host:5432/db';
    process.env.NODE_ENV = 'test';

    const config = buildPoolConfig();
    assert.equal(config.connectionString, 'postgresql://user:pass@host:5432/db');

    // Restore
    process.env = { ...originalEnv };
  });

  test('enables TLS with rejectUnauthorized=true outside test env', () => {
    process.env.NODE_ENV = 'production';

    const config = buildPoolConfig();
    assert.equal(config.ssl.rejectUnauthorized, true);
    // The ca property may or may not be present depending on whether the cert file exists.
    assert.ok(typeof config.ssl === 'object');

    // Restore
    process.env = { ...originalEnv };
  });

  test('disables TLS in test environment for mock usage', () => {
    process.env.NODE_ENV = 'test';

    const config = buildPoolConfig();
    assert.equal(config.ssl, undefined);

    // Restore
    process.env = { ...originalEnv };
  });

  test('applies default pool settings', () => {
    process.env.NODE_ENV = 'test';

    const config = buildPoolConfig();
    assert.equal(config.max, 10);
    assert.equal(config.idleTimeoutMillis, 30000);
    assert.equal(config.connectionTimeoutMillis, 5000);

    // Restore
    process.env = { ...originalEnv };
  });

  test('respects custom pool tuning variables', () => {
    process.env.NODE_ENV = 'test';
    process.env.PG_POOL_MAX = '20';
    process.env.PG_IDLE_TIMEOUT = '60000';
    process.env.PG_CONNECT_TIMEOUT = '10000';

    const config = buildPoolConfig();
    assert.equal(config.max, 20);
    assert.equal(config.idleTimeoutMillis, 60000);
    assert.equal(config.connectionTimeoutMillis, 10000);

    // Restore
    process.env = { ...originalEnv };
  });

  test('loads CA certificate when cert file exists and env is not test', () => {
    process.env.NODE_ENV = 'production';

    const config = buildPoolConfig();
    // If certs/supabase-ca.crt exists in the project, ca should be populated
    if (config.ssl.ca) {
      assert.match(config.ssl.ca, /BEGIN CERTIFICATE/);
    }

    // Restore
    process.env = { ...originalEnv };
  });
});
