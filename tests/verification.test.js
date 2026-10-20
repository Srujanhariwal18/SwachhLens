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
const sampleDriverId = '22222222-2222-2222-2222-222222222222';
const sampleSupervisorId = '33333333-3333-3333-3333-333333333333';
const sampleAdminId = '44444444-4444-4444-4444-444444444444';
const sampleVehicleId = '55555555-5555-5555-5555-555555555555';
const sampleBinId = '66666666-6666-6666-6666-666666666666';
const sampleReportId = '77777777-7777-7777-7777-777777777777';
const sampleAssignmentId = '88888888-8888-8888-8888-888888888888';
const sampleRecordId = '99999999-9999-9999-9999-999999999999';

const supervisorAuthHeaders = {
  'Content-Type': 'application/json',
  Authorization: `Bearer ${sampleSupervisorId}`,
  'x-test-role': 'supervisor',
};

const driverAuthHeaders = {
  'Content-Type': 'application/json',
  Authorization: `Bearer ${sampleDriverId}`,
  'x-test-role': 'driver',
};

describe('GET /api/v1/verification/pending', () => {
  const samplePendingRecord = {
    id: sampleRecordId,
    assignment_id: sampleAssignmentId,
    weight_collected_kg: '240.00',
    before_photo_url: 'https://example.com/photos/before.jpg',
    after_photo_url: 'https://example.com/photos/after.jpg',
    driver_notes: 'Cleared all debris',
    collected_at: '2026-10-20T12:00:00.000Z',
    verification_status: 'pending',
    created_at: '2026-10-20T12:00:00.000Z',
    assignment_code: 'ASN-20261020-0001',
    assignment_status: 'completed',
    scheduled_date: '2026-10-20',
    driver_id: sampleDriverId,
    driver_name: 'Dev Driver Ravi',
    vehicle_id: sampleVehicleId,
    vehicle_number: 'KA-01-E-1001',
    vehicle_type: 'compactor',
    report_id: sampleReportId,
    report_number: 'REP-20261020-0001',
    report_status: 'in_progress',
    report_address: 'Market Gate 1',
    bin_id: null,
    bin_code: null,
    bin_address: null,
  };

  test('returns 200 with empty array when no pending verifications exist', async () => {
    setPool({
      query: async (sql) => {
        if (sql.includes('COUNT(*)::int AS total')) return { rows: [{ total: 0 }] };
        if (sql.includes('FROM collection_records cr')) return { rows: [] };
        return { rows: [] };
      },
      end: async () => {},
    });

    const res = await fetch(`${baseUrl}/api/v1/verification/pending`);
    assert.equal(res.status, 200);
    const body = await res.json();
    assert.equal(body.status, 'success');
    assert.deepEqual(body.data, []);
    assert.equal(body.pagination.total, 0);
  });

  test('returns 200 with pending collection records and no sensitive data leaked', async () => {
    setPool({
      query: async (sql) => {
        if (sql.includes('COUNT(*)::int AS total')) return { rows: [{ total: 1 }] };
        if (sql.includes('FROM collection_records cr')) return { rows: [samplePendingRecord] };
        return { rows: [] };
      },
      end: async () => {},
    });

    const res = await fetch(`${baseUrl}/api/v1/verification/pending?page=1&limit=20`);
    assert.equal(res.status, 200);
    const body = await res.json();
    assert.equal(body.status, 'success');
    assert.equal(body.data.length, 1);
    assert.equal(body.data[0].id, sampleRecordId);
    assert.equal(body.data[0].verification_status, 'pending');

    // Verify privacy: no passwords, clerk IDs, or driver phone numbers exposed
    const stringified = JSON.stringify(body);
    assert.equal(stringified.includes('clerk_user_id'), false);
    assert.equal(stringified.includes('phone_number'), false);
    assert.equal(stringified.includes('password'), false);
  });

  test('validates pagination and query filter parameters', async () => {
    const invalidQueries = [
      'page=0',
      'page=xyz',
      'limit=0',
      'limit=101',
      'assignment_id=bad-uuid',
      'driver_id=bad-uuid',
      'vehicle_id=bad-uuid',
    ];

    for (const q of invalidQueries) {
      const res = await fetch(`${baseUrl}/api/v1/verification/pending?${q}`);
      assert.equal(res.status, 400);
      const body = await res.json();
      assert.equal(body.status, 'error');
    }
  });

  test('returns 500 without leaking database details on query error', async () => {
    setPool({
      query: async () => {
        throw new Error('Connection timeout to postgres://admin:secret@host:5432/db');
      },
      end: async () => {},
    });

    const res = await fetch(`${baseUrl}/api/v1/verification/pending`);
    assert.equal(res.status, 500);
    const body = await res.json();
    assert.equal(body.status, 'error');
    assert.equal(body.message, 'Internal Server Error');
    assert.equal(JSON.stringify(body).includes('secret'), false);
  });

  test('excludes records whose associated report is soft-deleted', async () => {
    let capturedSql = '';
    setPool({
      query: async (sql) => {
        capturedSql += sql + "\n";
        if (sql.includes('COUNT(*)::int AS total')) return { rows: [{ total: 0 }] };
        return { rows: [] };
      },
      end: async () => {},
    });

    const res = await fetch(`${baseUrl}/api/v1/verification/pending`);
    assert.equal(res.status, 200);
    const body = await res.json();
    assert.equal(body.status, 'success');
    assert.equal(body.data.length, 0);
    assert.ok(capturedSql.includes('LEFT JOIN waste_reports r ON a.report_id = r.id AND r.deleted_at IS NULL'));
    assert.ok(capturedSql.includes('(a.report_id IS NULL OR r.id IS NOT NULL)'));
  });

  test('returns pending records across wards demonstrating unconstrained ward access (schema limitation)', async () => {
    const recordWard1 = { ...samplePendingRecord, id: '99999999-9999-9999-9999-999999999901', report_address: 'Ward 1 Location' };
    const recordWard2 = { ...samplePendingRecord, id: '99999999-9999-9999-9999-999999999902', report_address: 'Ward 2 Location' };

    setPool({
      query: async (sql) => {
        if (sql.includes('COUNT(*)::int AS total')) return { rows: [{ total: 2 }] };
        if (sql.includes('FROM collection_records cr')) return { rows: [recordWard1, recordWard2] };
        return { rows: [] };
      },
      end: async () => {},
    });

    const res = await fetch(`${baseUrl}/api/v1/verification/pending`);
    assert.equal(res.status, 200);
    const body = await res.json();
    assert.equal(body.data.length, 2);
    assert.equal(body.data[0].id, recordWard1.id);
    assert.equal(body.data[1].id, recordWard2.id);
  });
});

describe('PATCH /api/v1/verification/:recordId/approve', () => {
  test('successfully approves report-linked record, resolves report, sets resolved_at, and records audit', async () => {
    const executedQueries = [];
    let clientReleased = false;

    const mockRecord = {
      id: sampleRecordId,
      assignment_id: sampleAssignmentId,
      verification_status: 'pending',
      assignment_pk: sampleAssignmentId,
      assignment_status: 'completed',
      report_id: sampleReportId,
      bin_id: null,
      assignment_code: 'ASN-20261020-0001',
    };

    const mockReport = {
      id: sampleReportId,
      status: 'in_progress',
      deleted_at: null,
    };

    const mockApprovedRecord = {
      id: sampleRecordId,
      assignment_id: sampleAssignmentId,
      verification_status: 'approved',
      verified_by: sampleSupervisorId,
      verified_at: '2026-10-20T13:00:00.000Z',
      supervisor_notes: 'Clean pickup verified',
    };

    const mockClient = {
      query: async (sql, params) => {
        executedQueries.push({ sql: sql.trim(), params });
        if (sql.includes('FROM profiles WHERE id = $1')) {
          return { rows: [{ id: sampleSupervisorId, role: 'supervisor', is_active: true }] };
        }
        if (sql.includes('FROM collection_records cr') && sql.includes('FOR UPDATE')) {
          return { rows: [mockRecord] };
        }
        if (sql.includes('FROM waste_reports WHERE id = $1') && sql.includes('FOR UPDATE')) {
          return { rows: [mockReport] };
        }
        if (sql.includes('UPDATE waste_reports')) {
          return { rows: [{ id: sampleReportId }], rowCount: 1 };
        }
        if (sql.includes('INSERT INTO report_status_history')) {
          return { rows: [] };
        }
        if (sql.includes('UPDATE collection_records')) {
          return { rows: [mockApprovedRecord], rowCount: 1 };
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

    const res = await fetch(`${baseUrl}/api/v1/verification/${sampleRecordId}/approve`, {
      method: 'PATCH',
      headers: supervisorAuthHeaders,
      body: JSON.stringify({ supervisor_notes: 'Clean pickup verified' }),
    });

    assert.equal(res.status, 200);
    const body = await res.json();
    assert.equal(body.status, 'success');
    assert.equal(body.data.verification_status, 'approved');
    assert.equal(body.data.verified_by, sampleSupervisorId);

    // Verify report resolution: status = resolved and resolved_at set
    const reportUpdate = executedQueries.find((q) => q.sql.includes('UPDATE waste_reports'));
    assert.ok(reportUpdate, 'Must update waste_reports');
    assert.ok(reportUpdate.sql.includes("status = 'resolved'"));
    assert.ok(reportUpdate.sql.includes('resolved_at = NOW()'));

    // Verify audit entry in report_status_history
    const historyInsert = executedQueries.find((q) => q.sql.includes('INSERT INTO report_status_history'));
    assert.ok(historyInsert, 'Must insert into report_status_history');
    assert.equal(historyInsert.params[0], sampleReportId);
    assert.equal(historyInsert.params[1], 'in_progress');
    assert.equal(historyInsert.params[2], 'resolved');
    assert.equal(historyInsert.params[3], sampleSupervisorId);
    assert.equal(historyInsert.params[4], 'Clean pickup verified');

    assert.equal(clientReleased, true);
  });

  test('successfully approves a bin-only collection record without modifying waste_reports', async () => {
    const executedQueries = [];

    const mockRecord = {
      id: sampleRecordId,
      assignment_id: sampleAssignmentId,
      verification_status: 'pending',
      assignment_pk: sampleAssignmentId,
      assignment_status: 'completed',
      report_id: null,
      bin_id: sampleBinId,
      assignment_code: 'ASN-20261020-0002',
    };

    const mockApprovedRecord = {
      id: sampleRecordId,
      assignment_id: sampleAssignmentId,
      verification_status: 'approved',
      verified_by: sampleSupervisorId,
      verified_at: '2026-10-20T13:00:00.000Z',
    };

    const mockClient = {
      query: async (sql, params) => {
        executedQueries.push({ sql: sql.trim(), params });
        if (sql.includes('FROM profiles WHERE id = $1')) {
          return { rows: [{ id: sampleSupervisorId, role: 'supervisor', is_active: true }] };
        }
        if (sql.includes('FROM collection_records cr') && sql.includes('FOR UPDATE')) {
          return { rows: [mockRecord] };
        }
        if (sql.includes('UPDATE collection_records')) {
          return { rows: [mockApprovedRecord], rowCount: 1 };
        }
        return { rows: [] };
      },
      release: () => {},
    };

    setPool({
      connect: async () => mockClient,
      end: async () => {},
    });

    const res = await fetch(`${baseUrl}/api/v1/verification/${sampleRecordId}/approve`, {
      method: 'PATCH',
      headers: supervisorAuthHeaders,
      body: JSON.stringify({}),
    });

    assert.equal(res.status, 200);
    const body = await res.json();
    assert.equal(body.data.verification_status, 'approved');

    const reportUpdate = executedQueries.find((q) => q.sql.includes('UPDATE waste_reports'));
    assert.equal(reportUpdate, undefined, 'Bin-only collection must not update waste_reports');
  });

  test('returns 401 when unauthenticated and 403 when non-staff attempts approval', async () => {
    // 401 Unauthenticated
    let res = await fetch(`${baseUrl}/api/v1/verification/${sampleRecordId}/approve`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
    });
    assert.equal(res.status, 401);

    // 403 Driver attempts approval
    const mockClient = {
      query: async (sql) => {
        if (sql.includes('FROM profiles WHERE id = $1')) {
          return { rows: [{ id: sampleDriverId, role: 'driver', is_active: true }] };
        }
        return { rows: [] };
      },
      release: () => {},
    };
    setPool({ connect: async () => mockClient, end: async () => {} });

    res = await fetch(`${baseUrl}/api/v1/verification/${sampleRecordId}/approve`, {
      method: 'PATCH',
      headers: driverAuthHeaders,
    });
    assert.equal(res.status, 403);
    const body = await res.json();
    assert.match(body.message, /Forbidden/i);
  });

  test('rejects mock headers and Bearer tokens in production environment (NODE_ENV=production)', async () => {
    const originalEnv = process.env.NODE_ENV;
    process.env.NODE_ENV = 'production';

    try {
      const res = await fetch(`${baseUrl}/api/v1/verification/${sampleRecordId}/approve`, {
        method: 'PATCH',
        headers: supervisorAuthHeaders,
      });

      assert.equal(res.status, 401);
      const body = await res.json();
      assert.equal(body.status, 'error');
      assert.match(body.message, /Authentication required/i);
    } finally {
      process.env.NODE_ENV = originalEnv;
    }
  });

  test('returns 401 when token is not a valid UUID (invalid authentication token)', async () => {
    const res = await fetch(`${baseUrl}/api/v1/verification/${sampleRecordId}/approve`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: 'Bearer not-a-uuid-token',
      },
    });

    assert.equal(res.status, 401);
    const body = await res.json();
    assert.equal(body.status, 'error');
    assert.match(body.message, /Authentication required/i);
  });

  test('returns 403 Forbidden when supervisor profile is inactive (is_active = false)', async () => {
    const mockClient = {
      query: async (sql) => {
        if (sql.includes('FROM profiles WHERE id = $1')) {
          return { rows: [{ id: sampleSupervisorId, role: 'supervisor', is_active: false }] };
        }
        return { rows: [] };
      },
      release: () => {},
    };
    setPool({ connect: async () => mockClient, end: async () => {} });

    const res = await fetch(`${baseUrl}/api/v1/verification/${sampleRecordId}/approve`, {
      method: 'PATCH',
      headers: supervisorAuthHeaders,
    });

    assert.equal(res.status, 403);
    const body = await res.json();
    assert.match(body.message, /Forbidden/i);
  });

  test('returns 400 for invalid UUID and 404 for missing record', async () => {
    // 400 Invalid UUID
    let res = await fetch(`${baseUrl}/api/v1/verification/not-a-uuid/approve`, {
      method: 'PATCH',
      headers: supervisorAuthHeaders,
    });
    assert.equal(res.status, 400);

    // 404 Missing Record
    const mockClient = {
      query: async (sql) => {
        if (sql.includes('FROM profiles WHERE id = $1')) {
          return { rows: [{ id: sampleSupervisorId, role: 'supervisor', is_active: true }] };
        }
        if (sql.includes('FROM collection_records cr')) {
          return { rows: [] };
        }
        return { rows: [] };
      },
      release: () => {},
    };
    setPool({ connect: async () => mockClient, end: async () => {} });

    res = await fetch(`${baseUrl}/api/v1/verification/${sampleRecordId}/approve`, {
      method: 'PATCH',
      headers: supervisorAuthHeaders,
    });
    assert.equal(res.status, 404);
  });

  test('returns 409 Conflict when record is not pending or assignment is not completed', async () => {
    // Already approved record
    let mockClient = {
      query: async (sql) => {
        if (sql.includes('FROM profiles WHERE id = $1')) {
          return { rows: [{ id: sampleSupervisorId, role: 'supervisor', is_active: true }] };
        }
        if (sql.includes('FROM collection_records cr')) {
          return { rows: [{ id: sampleRecordId, verification_status: 'approved', assignment_status: 'completed' }] };
        }
        return { rows: [] };
      },
      release: () => {},
    };
    setPool({ connect: async () => mockClient, end: async () => {} });

    let res = await fetch(`${baseUrl}/api/v1/verification/${sampleRecordId}/approve`, {
      method: 'PATCH',
      headers: supervisorAuthHeaders,
    });
    assert.equal(res.status, 409);
    let body = await res.json();
    assert.match(body.message, /Only pending records can be approved/i);

    // Assignment not completed
    mockClient = {
      query: async (sql) => {
        if (sql.includes('FROM profiles WHERE id = $1')) {
          return { rows: [{ id: sampleSupervisorId, role: 'supervisor', is_active: true }] };
        }
        if (sql.includes('FROM collection_records cr')) {
          return { rows: [{ id: sampleRecordId, verification_status: 'pending', assignment_status: 'in_progress' }] };
        }
        return { rows: [] };
      },
      release: () => {},
    };
    setPool({ connect: async () => mockClient, end: async () => {} });

    res = await fetch(`${baseUrl}/api/v1/verification/${sampleRecordId}/approve`, {
      method: 'PATCH',
      headers: supervisorAuthHeaders,
    });
    assert.equal(res.status, 409);
    body = await res.json();
    assert.match(body.message, /Associated assignment is not in completed state/i);
  });

  test('returns 409 Conflict when attached report is not in_progress and 404 when soft-deleted', async () => {
    // Incompatible report status
    let mockClient = {
      query: async (sql) => {
        if (sql.includes('FROM profiles WHERE id = $1')) {
          return { rows: [{ id: sampleSupervisorId, role: 'supervisor', is_active: true }] };
        }
        if (sql.includes('FROM collection_records cr')) {
          return { rows: [{ id: sampleRecordId, verification_status: 'pending', assignment_status: 'completed', report_id: sampleReportId }] };
        }
        if (sql.includes('FROM waste_reports WHERE id = $1')) {
          return { rows: [{ id: sampleReportId, status: 'resolved', deleted_at: null }] };
        }
        return { rows: [] };
      },
      release: () => {},
    };
    setPool({ connect: async () => mockClient, end: async () => {} });

    let res = await fetch(`${baseUrl}/api/v1/verification/${sampleRecordId}/approve`, {
      method: 'PATCH',
      headers: supervisorAuthHeaders,
    });
    assert.equal(res.status, 409);
    let body = await res.json();
    assert.match(body.message, /must be in 'in_progress' status/i);

    // Soft-deleted report
    mockClient = {
      query: async (sql) => {
        if (sql.includes('FROM profiles WHERE id = $1')) {
          return { rows: [{ id: sampleSupervisorId, role: 'supervisor', is_active: true }] };
        }
        if (sql.includes('FROM collection_records cr')) {
          return { rows: [{ id: sampleRecordId, verification_status: 'pending', assignment_status: 'completed', report_id: sampleReportId }] };
        }
        if (sql.includes('FROM waste_reports WHERE id = $1')) {
          return { rows: [{ id: sampleReportId, status: 'in_progress', deleted_at: '2026-10-20T00:00:00.000Z' }] };
        }
        return { rows: [] };
      },
      release: () => {},
    };
    setPool({ connect: async () => mockClient, end: async () => {} });

    res = await fetch(`${baseUrl}/api/v1/verification/${sampleRecordId}/approve`, {
      method: 'PATCH',
      headers: supervisorAuthHeaders,
    });
    assert.equal(res.status, 404);
  });

  test('rolls back transaction on audit history insertion failure', async () => {
    const executedQueries = [];

    const mockClient = {
      query: async (sql) => {
        executedQueries.push(sql.trim());
        if (sql.includes('FROM profiles WHERE id = $1')) {
          return { rows: [{ id: sampleSupervisorId, role: 'supervisor', is_active: true }] };
        }
        if (sql.includes('FROM collection_records cr')) {
          return { rows: [{ id: sampleRecordId, verification_status: 'pending', assignment_status: 'completed', report_id: sampleReportId }] };
        }
        if (sql.includes('FROM waste_reports WHERE id = $1')) {
          return { rows: [{ id: sampleReportId, status: 'in_progress', deleted_at: null }] };
        }
        if (sql.includes('UPDATE waste_reports')) {
          return { rows: [{ id: sampleReportId }], rowCount: 1 };
        }
        if (sql.includes('INSERT INTO report_status_history')) {
          throw new Error('Audit disk failure: secret_db_path');
        }
        return { rows: [] };
      },
      release: () => {},
    };
    setPool({ connect: async () => mockClient, end: async () => {} });

    const res = await fetch(`${baseUrl}/api/v1/verification/${sampleRecordId}/approve`, {
      method: 'PATCH',
      headers: supervisorAuthHeaders,
    });

    assert.equal(res.status, 500);
    const body = await res.json();
    assert.equal(body.message, 'Internal Server Error');
    assert.equal(JSON.stringify(body).includes('secret_db_path'), false);
    assert.ok(executedQueries.includes('ROLLBACK'), 'Transaction must rollback on audit failure');
  });

  test('returns 409 Conflict when concurrent modification causes 0 rows updated', async () => {
    const mockClient = {
      query: async (sql) => {
        if (sql.includes('FROM profiles WHERE id = $1')) {
          return { rows: [{ id: sampleSupervisorId, role: 'supervisor', is_active: true }] };
        }
        if (sql.includes('FROM collection_records cr')) {
          return { rows: [{ id: sampleRecordId, verification_status: 'pending', assignment_status: 'completed', report_id: null }] };
        }
        if (sql.includes('UPDATE collection_records')) {
          return { rows: [], rowCount: 0 }; // Concurrent approval/rejection
        }
        return { rows: [] };
      },
      release: () => {},
    };
    setPool({ connect: async () => mockClient, end: async () => {} });

    const res = await fetch(`${baseUrl}/api/v1/verification/${sampleRecordId}/approve`, {
      method: 'PATCH',
      headers: supervisorAuthHeaders,
    });

    assert.equal(res.status, 409);
    const body = await res.json();
    assert.match(body.message, /Concurrent modification/i);
  });
});

describe('PATCH /api/v1/verification/:recordId/reject', () => {
  const validRejectPayload = {
    reason: 'Photo is blurry; waste still visible at the collection point',
  };

  test('successfully rejects record with reason, sets actor metadata, and leaves report unresolved', async () => {
    const executedQueries = [];
    let clientReleased = false;

    const mockRecord = {
      id: sampleRecordId,
      assignment_id: sampleAssignmentId,
      verification_status: 'pending',
      assignment_pk: sampleAssignmentId,
      assignment_status: 'completed',
      report_id: sampleReportId,
    };

    const mockRejectedRecord = {
      id: sampleRecordId,
      assignment_id: sampleAssignmentId,
      verification_status: 'rejected',
      verified_by: sampleSupervisorId,
      verified_at: '2026-10-20T13:30:00.000Z',
      supervisor_notes: validRejectPayload.reason,
    };

    const mockClient = {
      query: async (sql, params) => {
        executedQueries.push({ sql: sql.trim(), params });
        if (sql.includes('FROM profiles WHERE id = $1')) {
          return { rows: [{ id: sampleSupervisorId, role: 'supervisor', is_active: true }] };
        }
        if (sql.includes('FROM collection_records cr') && sql.includes('FOR UPDATE')) {
          return { rows: [mockRecord] };
        }
        if (sql.includes('UPDATE collection_records')) {
          return { rows: [mockRejectedRecord], rowCount: 1 };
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

    const res = await fetch(`${baseUrl}/api/v1/verification/${sampleRecordId}/reject`, {
      method: 'PATCH',
      headers: supervisorAuthHeaders,
      body: JSON.stringify(validRejectPayload),
    });

    assert.equal(res.status, 200);
    const body = await res.json();
    assert.equal(body.status, 'success');
    assert.equal(body.data.verification_status, 'rejected');
    assert.equal(body.data.verified_by, sampleSupervisorId);
    assert.equal(body.data.supervisor_notes, validRejectPayload.reason);

    // Verify report was NOT modified
    const reportUpdate = executedQueries.find((q) => q.sql.includes('UPDATE waste_reports'));
    assert.equal(reportUpdate, undefined, 'Rejection must not resolve or update waste_reports');

    assert.equal(clientReleased, true);
  });

  test('returns 400 when rejection reason is missing, empty, or blank', async () => {
    const invalidPayloads = [
      {},
      { reason: '' },
      { reason: '   ' },
      { supervisor_notes: '' },
      { reason: null },
    ];

    for (const payload of invalidPayloads) {
      const res = await fetch(`${baseUrl}/api/v1/verification/${sampleRecordId}/reject`, {
        method: 'PATCH',
        headers: supervisorAuthHeaders,
        body: JSON.stringify(payload),
      });

      assert.equal(res.status, 400);
      const body = await res.json();
      assert.match(body.message, /rejection reason is required/i);
    }
  });

  test('returns 401 when unauthenticated and 403 when non-staff attempts rejection', async () => {
    // 401 Unauthenticated
    let res = await fetch(`${baseUrl}/api/v1/verification/${sampleRecordId}/reject`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(validRejectPayload),
    });
    assert.equal(res.status, 401);

    // 403 Driver attempts rejection
    const mockClient = {
      query: async (sql) => {
        if (sql.includes('FROM profiles WHERE id = $1')) {
          return { rows: [{ id: sampleDriverId, role: 'driver', is_active: true }] };
        }
        return { rows: [] };
      },
      release: () => {},
    };
    setPool({ connect: async () => mockClient, end: async () => {} });

    res = await fetch(`${baseUrl}/api/v1/verification/${sampleRecordId}/reject`, {
      method: 'PATCH',
      headers: driverAuthHeaders,
      body: JSON.stringify(validRejectPayload),
    });
    assert.equal(res.status, 403);
  });

  test('rejects mock headers and Bearer tokens in production environment (NODE_ENV=production)', async () => {
    const originalEnv = process.env.NODE_ENV;
    process.env.NODE_ENV = 'production';

    try {
      const res = await fetch(`${baseUrl}/api/v1/verification/${sampleRecordId}/reject`, {
        method: 'PATCH',
        headers: supervisorAuthHeaders,
        body: JSON.stringify(validRejectPayload),
      });

      assert.equal(res.status, 401);
      const body = await res.json();
      assert.equal(body.status, 'error');
      assert.match(body.message, /Authentication required/i);
    } finally {
      process.env.NODE_ENV = originalEnv;
    }
  });

  test('returns 403 Forbidden when supervisor profile is inactive (is_active = false)', async () => {
    const mockClient = {
      query: async (sql) => {
        if (sql.includes('FROM profiles WHERE id = $1')) {
          return { rows: [{ id: sampleSupervisorId, role: 'supervisor', is_active: false }] };
        }
        return { rows: [] };
      },
      release: () => {},
    };
    setPool({ connect: async () => mockClient, end: async () => {} });

    const res = await fetch(`${baseUrl}/api/v1/verification/${sampleRecordId}/reject`, {
      method: 'PATCH',
      headers: supervisorAuthHeaders,
      body: JSON.stringify(validRejectPayload),
    });

    assert.equal(res.status, 403);
    const body = await res.json();
    assert.match(body.message, /Forbidden/i);
  });

  test('returns 409 Conflict when record is already approved or rejected', async () => {
    const nonPendingStatuses = ['approved', 'rejected'];

    for (const status of nonPendingStatuses) {
      const mockRecord = {
        id: sampleRecordId,
        assignment_id: sampleAssignmentId,
        verification_status: status,
        assignment_pk: sampleAssignmentId,
        assignment_status: 'completed',
      };

      const mockClient = {
        query: async (sql) => {
          if (sql.includes('FROM profiles WHERE id = $1')) {
            return { rows: [{ id: sampleSupervisorId, role: 'supervisor', is_active: true }] };
          }
          if (sql.includes('FROM collection_records cr')) {
            return { rows: [mockRecord] };
          }
          return { rows: [] };
        },
        release: () => {},
      };
      setPool({ connect: async () => mockClient, end: async () => {} });

      const res = await fetch(`${baseUrl}/api/v1/verification/${sampleRecordId}/reject`, {
        method: 'PATCH',
        headers: supervisorAuthHeaders,
        body: JSON.stringify(validRejectPayload),
      });

      assert.equal(res.status, 409);
      const body = await res.json();
      assert.match(body.message, /Only pending records can be rejected/i);
    }
  });

  test('returns 409 Conflict when assignment is not completed', async () => {
    const mockRecord = {
      id: sampleRecordId,
      assignment_id: sampleAssignmentId,
      verification_status: 'pending',
      assignment_pk: sampleAssignmentId,
      assignment_status: 'in_progress', // Not completed
    };

    const mockClient = {
      query: async (sql) => {
        if (sql.includes('FROM profiles WHERE id = $1')) {
          return { rows: [{ id: sampleSupervisorId, role: 'supervisor', is_active: true }] };
        }
        if (sql.includes('FROM collection_records cr')) {
          return { rows: [mockRecord] };
        }
        return { rows: [] };
      },
      release: () => {},
    };
    setPool({ connect: async () => mockClient, end: async () => {} });

    const res = await fetch(`${baseUrl}/api/v1/verification/${sampleRecordId}/reject`, {
      method: 'PATCH',
      headers: supervisorAuthHeaders,
      body: JSON.stringify(validRejectPayload),
    });

    assert.equal(res.status, 409);
    const body = await res.json();
    assert.match(body.message, /Associated assignment is not in completed state/i);
  });

  test('rolls back transaction on database failure and masks internal details', async () => {
    const executedQueries = [];

    const mockRecord = {
      id: sampleRecordId,
      assignment_id: sampleAssignmentId,
      verification_status: 'pending',
      assignment_pk: sampleAssignmentId,
      assignment_status: 'completed',
    };

    const mockClient = {
      query: async (sql) => {
        executedQueries.push(sql.trim());
        if (sql.includes('FROM profiles WHERE id = $1')) {
          return { rows: [{ id: sampleSupervisorId, role: 'supervisor', is_active: true }] };
        }
        if (sql.includes('FROM collection_records cr')) {
          return { rows: [mockRecord] };
        }
        if (sql.includes('UPDATE collection_records')) {
          throw new Error('Deadlock detected with internal table secret_cluster_state');
        }
        return { rows: [] };
      },
      release: () => {},
    };
    setPool({ connect: async () => mockClient, end: async () => {} });

    const res = await fetch(`${baseUrl}/api/v1/verification/${sampleRecordId}/reject`, {
      method: 'PATCH',
      headers: supervisorAuthHeaders,
      body: JSON.stringify(validRejectPayload),
    });

    assert.equal(res.status, 500);
    const body = await res.json();
    assert.equal(body.message, 'Internal Server Error');
    assert.equal(JSON.stringify(body).includes('secret_cluster_state'), false);
    assert.ok(executedQueries.includes('ROLLBACK'), 'Must rollback on error');
  });

  test('returns 409 Conflict when concurrent modification causes 0 rows updated', async () => {
    const mockRecord = {
      id: sampleRecordId,
      assignment_id: sampleAssignmentId,
      verification_status: 'pending',
      assignment_pk: sampleAssignmentId,
      assignment_status: 'completed',
    };

    const mockClient = {
      query: async (sql) => {
        if (sql.includes('FROM profiles WHERE id = $1')) {
          return { rows: [{ id: sampleSupervisorId, role: 'supervisor', is_active: true }] };
        }
        if (sql.includes('FROM collection_records cr')) {
          return { rows: [mockRecord] };
        }
        if (sql.includes('UPDATE collection_records')) {
          return { rows: [], rowCount: 0 }; // Concurrent change
        }
        return { rows: [] };
      },
      release: () => {},
    };
    setPool({ connect: async () => mockClient, end: async () => {} });

    const res = await fetch(`${baseUrl}/api/v1/verification/${sampleRecordId}/reject`, {
      method: 'PATCH',
      headers: supervisorAuthHeaders,
      body: JSON.stringify(validRejectPayload),
    });

    assert.equal(res.status, 409);
    const body = await res.json();
    assert.match(body.message, /Concurrent modification/i);
  });
});
