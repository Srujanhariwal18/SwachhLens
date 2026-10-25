import { test, describe, before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import app, { mountReadiness } from '../../src/app.js';
import { setPool, closePool } from '../../src/config/database.js';

let server;
let baseUrl;

before(async () => {
  mountReadiness(async () => true);
  server = app.listen(0);
  await new Promise((resolve) => server.once('listening', resolve));
  const address = server.address();
  baseUrl = `http://127.0.0.1:${address.port}`;
});

after(async () => {
  await closePool();
  await new Promise((resolve, reject) => {
    server.close((err) => (err ? reject(err) : resolve()));
  });
});

const sampleUserId = '11111111-1111-1111-1111-111111111111';
const sampleRecordId = '22222222-2222-2222-2222-222222222222';
const sampleReportId = '33333333-3333-3333-3333-333333333333';
const assignedWard = '44444444-4444-4444-4444-444444444444';
const unauthorizedWard = '99999999-9999-9999-9999-999999999999';

function createMockPool(overrides = {}) {
  const pool = {
    async query(sql, params) {
      if (typeof overrides.query === 'function') {
        const custom = await overrides.query(sql, params);
        if (custom !== undefined) return custom;
      }
      if (/SELECT 1/i.test(sql)) {
        return { rows: [{ '?column?': 1 }] };
      }
      if (/FROM wards/i.test(sql)) {
        return { rows: [{ id: assignedWard, name: 'Ward 1', code: 'W-01' }] };
      }
      if (/FROM waste_categories/i.test(sql)) {
        return { rows: [{ id: 'c1', name: 'Plastic', code: 'PLAST' }] };
      }
      if (/FROM profiles WHERE id = \$1/i.test(sql)) {
        return {
          rows: [
            {
              id: params[0],
              role: 'citizen',
              is_active: true,
              full_name: 'Test Citizen',
              email: 'citizen@example.com',
            },
          ],
        };
      }
      return { rows: [] };
    },
    async connect() {
      return {
        async query(sql, params) {
          return pool.query(sql, params);
        },
        release() {},
      };
    },
    async end() {},
  };
  return pool;
}

beforeEach(() => {
  setPool(createMockPool());
});

describe('Auth Matrix - Negative Authorization & Role Boundaries', () => {
  test('public endpoints allow unauthenticated access', async () => {
    const resHealth = await fetch(`${baseUrl}/health`);
    assert.strictEqual(resHealth.status, 200);

    const resReady = await fetch(`${baseUrl}/ready`);
    assert.strictEqual(resReady.status, 200);

    const resWards = await fetch(`${baseUrl}/api/v1/wards`);
    assert.strictEqual(resWards.status, 200);

    const resCategories = await fetch(`${baseUrl}/api/v1/categories`);
    assert.strictEqual(resCategories.status, 200);
  });

  test('protected endpoints return 401 when unauthenticated', async () => {
    const protectedRoutes = [
      { method: 'GET', path: '/api/v1/reports' },
      { method: 'POST', path: '/api/v1/reports', body: {} },
      { method: 'GET', path: '/api/v1/assignments' },
      { method: 'POST', path: '/api/v1/assignments', body: {} },
      { method: 'GET', path: '/api/v1/verification/pending' },
      { method: 'GET', path: '/api/v1/driver/dashboard' },
      { method: 'GET', path: '/api/v1/analytics/overview' },
      { method: 'GET', path: '/api/v1/vehicles' },
      { method: 'POST', path: '/api/v1/routes/optimize', body: {} },
      { method: 'POST', path: '/api/v1/ai/classify-waste', body: {} },
      { method: 'POST', path: '/api/v1/uploads/presigned-url', body: {} },
      { method: 'GET', path: '/api/v1/admin/audit/actions' },
      { method: 'POST', path: '/api/v1/admin/staff/invite', body: {} },
      { method: 'GET', path: '/api/v1/notifications/unread-count' },
    ];

    for (const route of protectedRoutes) {
      const res = await fetch(`${baseUrl}${route.path}`, {
        method: route.method,
        headers: { 'Content-Type': 'application/json' },
        body: route.body ? JSON.stringify(route.body) : undefined,
      });
      assert.strictEqual(
        res.status,
        401,
        `Expected 401 for unauthenticated ${route.method} ${route.path}, got ${res.status}`
      );
    }
  });

  test('citizen role cannot access staff, supervisor, or admin endpoints (403)', async () => {
    const staffRoutes = [
      { method: 'GET', path: '/api/v1/assignments' },
      { method: 'POST', path: '/api/v1/assignments', body: {} },
      { method: 'GET', path: '/api/v1/verification/pending' },
      { method: 'GET', path: '/api/v1/driver/dashboard' },
      { method: 'GET', path: '/api/v1/analytics/overview' },
      { method: 'GET', path: '/api/v1/vehicles' },
      { method: 'POST', path: '/api/v1/routes/optimize', body: {} },
      { method: 'GET', path: '/api/v1/admin/audit/actions' },
      { method: 'POST', path: '/api/v1/admin/staff/invite', body: {} },
    ];

    const citizenHeaders = {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${sampleUserId}`,
      'x-test-role': 'citizen',
    };

    for (const route of staffRoutes) {
      const res = await fetch(`${baseUrl}${route.path}`, {
        method: route.method,
        headers: citizenHeaders,
        body: route.body ? JSON.stringify(route.body) : undefined,
      });
      assert.strictEqual(
        res.status,
        403,
        `Expected 403 for citizen accessing ${route.method} ${route.path}, got ${res.status}`
      );
      const json = await res.json();
      assert.match(json.message, /Forbidden/i);
    }
  });

  test('driver role cannot access supervisor or admin endpoints (403)', async () => {
    const supervisorRoutes = [
      { method: 'GET', path: '/api/v1/verification/pending' },
      { method: 'PATCH', path: `/api/v1/verification/${sampleRecordId}/approve`, body: {} },
      { method: 'GET', path: '/api/v1/admin/audit/actions' },
      { method: 'POST', path: '/api/v1/admin/staff/invite', body: {} },
    ];

    const driverHeaders = {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${sampleUserId}`,
      'x-test-role': 'driver',
    };

    for (const route of supervisorRoutes) {
      const res = await fetch(`${baseUrl}${route.path}`, {
        method: route.method,
        headers: driverHeaders,
        body: route.body ? JSON.stringify(route.body) : undefined,
      });
      assert.strictEqual(
        res.status,
        403,
        `Expected 403 for driver accessing ${route.method} ${route.path}, got ${res.status}`
      );
    }
  });

  test('supervisor is blocked when attempting actions outside assigned ward (403)', async () => {
    setPool(
      createMockPool({
        query: async (sql, params) => {
          if (/FROM profiles WHERE id = \$1/i.test(sql)) {
            return {
              rows: [
                {
                  id: params[0],
                  role: 'supervisor',
                  ward_id: assignedWard,
                  is_active: true,
                },
              ],
            };
          }
          if (/FROM collection_records/i.test(sql)) {
            return {
              rows: [
                {
                  id: params[0],
                  assignment_id: 'assign-1',
                  verification_status: 'pending',
                  report_id: sampleReportId,
                  bin_id: null,
                  vehicle_id: null,
                  driver_id: null,
                },
              ],
            };
          }
          if (/FROM waste_reports/i.test(sql)) {
            return {
              rows: [
                {
                  id: params[0],
                  ward_id: unauthorizedWard,
                  status: 'in_progress',
                  deleted_at: null,
                },
              ],
            };
          }
          if (/FROM supervisor_ward_assignments/i.test(sql)) {
            return { rows: [] };
          }
        },
      })
    );

    const supervisorHeaders = {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${sampleUserId}`,
      'x-test-role': 'supervisor',
      'x-test-ward-id': assignedWard,
    };

    // Attempting to approve verification for a record in unauthorized ward
    const resVerify = await fetch(`${baseUrl}/api/v1/verification/${sampleRecordId}/approve`, {
      method: 'PATCH',
      headers: supervisorHeaders,
      body: JSON.stringify({ notes: 'Testing ward security' }),
    });
    assert.strictEqual(resVerify.status, 403);
    const verifyJson = await resVerify.json();
    assert.match(verifyJson.message, /ward/i);

    // Attempting to transition report in unauthorized ward
    const resRepVerify = await fetch(`${baseUrl}/api/v1/reports/${sampleReportId}/status`, {
      method: 'PATCH',
      headers: supervisorHeaders,
      body: JSON.stringify({ status: 'verified' }),
    });
    assert.strictEqual(resRepVerify.status, 403);
    const repJson = await resRepVerify.json();
    assert.match(repJson.message, /ward/i);
  });

  test('inactive account is rejected even with valid role (403)', async () => {
    const inactiveAdminHeaders = {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${sampleUserId}`,
      'x-test-role': 'admin',
      'x-test-active': 'false',
    };

    const res = await fetch(`${baseUrl}/api/v1/admin/audit/actions`, {
      method: 'GET',
      headers: inactiveAdminHeaders,
    });
    assert.strictEqual(res.status, 403);
    const json = await res.json();
    assert.match(json.message, /active|inactive|deactivated/i);
  });
});
