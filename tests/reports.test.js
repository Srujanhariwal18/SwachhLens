import { test, describe, before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import app from '../src/app.js';
import { setPool, closePool } from '../src/config/database.js';

let server;
let baseUrl;

before(async () => {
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

beforeEach(async () => {
  await closePool();
});

const sampleWardId = '11111111-1111-1111-1111-111111111111';
const sampleReporterId = '22222222-2222-2222-2222-222222222222';
const sampleCategoryId = '33333333-3333-3333-3333-333333333333';
const sampleBinId = '44444444-4444-4444-4444-444444444444';
const sampleReportId = '55555555-5555-5555-5555-555555555555';

describe('POST /api/v1/reports', () => {
  const validPayload = {
    reporter_id: sampleReporterId,
    ward_id: sampleWardId,
    category_id: sampleCategoryId,
    bin_id: sampleBinId,
    latitude: 12.9716,
    longitude: 77.5946,
    address_description: 'Near Central Market Gate 1',
    description: 'Overflowing waste bin attracting pests',
    priority: 'high',
    photo_url: 'https://example.com/photos/waste1.jpg',
  };

  test('successfully creates a report and initial status history in a transaction', async () => {
    const executedQueries = [];
    let clientReleased = false;

    const mockCreatedReport = {
      id: sampleReportId,
      report_number: 'REP-20261020-TEST1234',
      reporter_id: sampleReporterId,
      ward_id: sampleWardId,
      bin_id: sampleBinId,
      category_id: sampleCategoryId,
      latitude: '12.9716000',
      longitude: '77.5946000',
      address_description: 'Near Central Market Gate 1',
      description: 'Overflowing waste bin attracting pests',
      photo_url: 'https://example.com/photos/waste1.jpg',
      status: 'submitted',
      priority: 'high',
      resolved_at: null,
      created_at: '2026-10-20T00:00:00.000Z',
      updated_at: '2026-10-20T00:00:00.000Z',
    };

    const mockClient = {
      query: async (sql, params) => {
        executedQueries.push({ sql: sql.trim(), params });
        if (sql.includes('INSERT INTO waste_reports')) {
          return { rows: [mockCreatedReport] };
        }
        return { rows: [] };
      },
      release: () => {
        clientReleased = true;
      },
    };

    setPool({
      connect: async () => mockClient,
      end: async () => {},
    });

    const res = await fetch(`${baseUrl}/api/v1/reports`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(validPayload),
    });

    assert.equal(res.status, 201);
    const body = await res.json();
    assert.equal(body.status, 'success');
    assert.deepEqual(body.data, mockCreatedReport);

    // Verify transaction ordering
    assert.equal(executedQueries[0].sql, 'BEGIN');
    assert.match(executedQueries[1].sql, /INSERT INTO waste_reports/);
    assert.match(executedQueries[2].sql, /INSERT INTO report_status_history/);
    assert.equal(executedQueries[3].sql, 'COMMIT');
    assert.equal(clientReleased, true);
  });

  test('returns 400 when required fields are missing or invalid', async () => {
    const invalidCases = [
      { payload: { ...validPayload, ward_id: undefined }, expected: /ward_id is required/i },
      { payload: { ...validPayload, ward_id: 'not-a-uuid' }, expected: /must be a valid uuid/i },
      { payload: { ...validPayload, latitude: 95.0 }, expected: /numeric value between -90.0 and 90.0/i },
      { payload: { ...validPayload, longitude: -200.0 }, expected: /numeric value between -180.0 and 180.0/i },
      { payload: { ...validPayload, address_description: '   ' }, expected: /address_description is required/i },
      { payload: { ...validPayload, description: '' }, expected: /description is required/i },
      { payload: { ...validPayload, priority: 'critical' }, expected: /priority must be one of/i },
      { payload: { ...validPayload, category_id: 'bad-uuid' }, expected: /category_id must be a valid uuid/i },
      { payload: { ...validPayload, bin_id: 'bad-uuid' }, expected: /bin_id must be a valid uuid/i },
      { payload: { ...validPayload, reporter_id: undefined }, expected: /reporter_id is required/i },
    ];

    for (const { payload, expected } of invalidCases) {
      const res = await fetch(`${baseUrl}/api/v1/reports`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      assert.equal(res.status, 400);
      const body = await res.json();
      assert.equal(body.status, 'error');
      assert.match(body.message, expected);
    }
  });

  test('returns 400 when referenced foreign key does not exist (PostgreSQL code 23503)', async () => {
    const mockClient = {
      query: async (sql) => {
        if (sql.includes('INSERT INTO waste_reports')) {
          const fkErr = new Error('insert or update on table "waste_reports" violates foreign key constraint "waste_reports_ward_id_fkey"');
          fkErr.code = '23503';
          fkErr.constraint = 'waste_reports_ward_id_fkey';
          throw fkErr;
        }
        return { rows: [] };
      },
      release: () => {},
    };

    setPool({
      connect: async () => mockClient,
      end: async () => {},
    });

    const res = await fetch(`${baseUrl}/api/v1/reports`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(validPayload),
    });

    assert.equal(res.status, 400);
    const body = await res.json();
    assert.equal(body.status, 'error');
    assert.match(body.message, /Referenced ward does not exist/i);
  });

  test('rejects unauthenticated report creation in production environment (Phase 3 safeguard)', async () => {
    const originalEnv = process.env.NODE_ENV;
    process.env.NODE_ENV = 'production';

    try {
      const res = await fetch(`${baseUrl}/api/v1/reports`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(validPayload),
      });

      assert.equal(res.status, 401);
      const body = await res.json();
      assert.equal(body.status, 'error');
      assert.match(body.message, /Authentication required/i);
    } finally {
      process.env.NODE_ENV = originalEnv;
    }
  });
});

describe('GET /api/v1/reports', () => {
  const sampleReportItem = {
    id: sampleReportId,
    report_number: 'REP-20261020-0001',
    reporter_id: sampleReporterId,
    ward_id: sampleWardId,
    ward_name: 'Ward 101 - Central Market',
    ward_number: 101,
    bin_id: null,
    bin_code: null,
    category_id: sampleCategoryId,
    category_name: 'Organic',
    category_color: '#22c55e',
    latitude: '12.9716000',
    longitude: '77.5946000',
    address_description: 'Near Market',
    description: 'Waste pile',
    photo_url: null,
    status: 'submitted',
    priority: 'medium',
    resolved_at: null,
    created_at: '2026-10-20T00:00:00.000Z',
    updated_at: '2026-10-20T00:00:00.000Z',
  };

  test('returns 200 with paginated report list and metadata', async () => {
    let capturedCountSql = '';
    let capturedDataSql = '';

    setPool({
      query: async (sql, params) => {
        if (sql.includes('COUNT(*)')) {
          capturedCountSql = sql;
          return { rows: [{ total: 1 }], rowCount: 1 };
        }
        capturedDataSql = sql;
        return { rows: [sampleReportItem], rowCount: 1 };
      },
      end: async () => {},
    });

    const res = await fetch(`${baseUrl}/api/v1/reports?page=1&limit=10`);
    assert.equal(res.status, 200);

    const body = await res.json();
    assert.equal(body.status, 'success');
    assert.deepEqual(body.data, [sampleReportItem]);
    assert.deepEqual(body.pagination, {
      page: 1,
      limit: 10,
      total: 1,
      totalPages: 1,
    });

    // Verify soft-deleted exclusion
    assert.match(capturedCountSql, /r\.deleted_at IS NULL/i);
    assert.match(capturedDataSql, /r\.deleted_at IS NULL/i);
  });

  test('supports filtering by ward_id, status, priority, and reporter_id', async () => {
    let capturedParams = [];

    setPool({
      query: async (sql, params) => {
        capturedParams = params;
        if (sql.includes('COUNT(*)')) {
          return { rows: [{ total: 1 }] };
        }
        return { rows: [sampleReportItem] };
      },
      end: async () => {},
    });

    const url = `${baseUrl}/api/v1/reports?ward_id=${sampleWardId}&status=submitted&priority=high&reporter_id=${sampleReporterId}`;
    const res = await fetch(url);
    assert.equal(res.status, 200);

    // Verify filter parameters were parameterized
    assert.ok(capturedParams.includes(sampleWardId));
    assert.ok(capturedParams.includes('submitted'));
    assert.ok(capturedParams.includes('high'));
    assert.ok(capturedParams.includes(sampleReporterId));
  });

  test('returns 400 on invalid query filters or pagination params', async () => {
    const invalidQueries = [
      'page=0',
      'page=-1',
      'page=abc',
      'limit=0',
      'limit=101',
      'status=invalid_status',
      'priority=extreme',
      'ward_id=not-a-uuid',
      'reporter_id=not-a-uuid',
      'category_id=not-a-uuid',
    ];

    for (const q of invalidQueries) {
      const res = await fetch(`${baseUrl}/api/v1/reports?${q}`);
      assert.equal(res.status, 400);
      const body = await res.json();
      assert.equal(body.status, 'error');
    }
  });

  test('returns 500 when database fails during report listing without leaking SQL', async () => {
    setPool({
      query: async () => {
        throw new Error('connection closed: secret_db_uri');
      },
      end: async () => {},
    });

    const res = await fetch(`${baseUrl}/api/v1/reports`);
    assert.equal(res.status, 500);
    const body = await res.json();
    assert.equal(body.status, 'error');
    assert.equal(body.message, 'Internal Server Error');
    assert.equal(JSON.stringify(body).includes('secret_db_uri'), false);
  });
});

describe('GET /api/v1/reports/:id', () => {
  test('returns 200 and single report object when found', async () => {
    const mockReport = {
      id: sampleReportId,
      report_number: 'REP-20261020-0001',
      reporter_id: sampleReporterId,
      ward_id: sampleWardId,
      ward_name: 'Ward 101 - Central Market',
      ward_number: 101,
      bin_id: null,
      bin_code: null,
      category_id: sampleCategoryId,
      category_name: 'Organic',
      category_color: '#22c55e',
      latitude: '12.9716000',
      longitude: '77.5946000',
      address_description: 'Near Market',
      description: 'Waste pile',
      photo_url: null,
      status: 'submitted',
      priority: 'medium',
      resolved_at: null,
      created_at: '2026-10-20T00:00:00.000Z',
      updated_at: '2026-10-20T00:00:00.000Z',
    };

    let capturedSql = '';
    setPool({
      query: async (sql, params) => {
        capturedSql = sql;
        assert.deepEqual(params, [sampleReportId]);
        return { rows: [mockReport], rowCount: 1 };
      },
      end: async () => {},
    });

    const res = await fetch(`${baseUrl}/api/v1/reports/${sampleReportId}`);
    assert.equal(res.status, 200);

    const body = await res.json();
    assert.equal(body.status, 'success');
    assert.deepEqual(body.data, mockReport);
    assert.match(capturedSql, /r\.deleted_at IS NULL/i);
  });

  test('returns 400 when ID is not a valid UUID format', async () => {
    const res = await fetch(`${baseUrl}/api/v1/reports/not-valid-uuid`);
    assert.equal(res.status, 400);

    const body = await res.json();
    assert.equal(body.status, 'error');
    assert.match(body.message, /invalid report id format/i);
  });

  test('returns 404 when report does not exist or is soft-deleted', async () => {
    setPool({
      query: async () => ({ rows: [], rowCount: 0 }),
      end: async () => {},
    });

    const nonExistentId = '99999999-9999-9999-9999-999999999999';
    const res = await fetch(`${baseUrl}/api/v1/reports/${nonExistentId}`);
    assert.equal(res.status, 404);

    const body = await res.json();
    assert.equal(body.status, 'error');
    assert.equal(body.message, 'Waste report not found');
  });

  test('returns 500 when database fails during report lookup without leaking internals', async () => {
    setPool({
      query: async () => {
        throw new Error('database timeout with credentials: pass_123');
      },
      end: async () => {},
    });

    const res = await fetch(`${baseUrl}/api/v1/reports/${sampleReportId}`);
    assert.equal(res.status, 500);

    const body = await res.json();
    assert.equal(body.status, 'error');
    assert.equal(body.message, 'Internal Server Error');
    assert.equal(JSON.stringify(body).includes('pass_123'), false);
  });
});