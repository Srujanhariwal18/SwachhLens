import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'fs';
import {
  resolveCollectionWard,
} from '../src/services/wardAuthorization.js';

const sampleWardId1 = '11111111-1111-1111-1111-111111111111';
const sampleWardId2 = '22222222-2222-2222-2222-222222222222';
const sampleSupervisorId = '33333333-3333-3333-3333-333333333333';
const sampleAdminId = '44444444-4444-4444-4444-444444444444';
const sampleReportId = '55555555-5555-5555-5555-555555555555';
const sampleBinId = '66666666-6666-6666-6666-666666666666';

describe('wardAuthorization service: resolveCollectionWard', () => {
  test('resolves ward from report_id when assignment is report-linked', async () => {
    const mockClient = {
      query: async (sql, params) => {
        if (sql.includes('FROM waste_reports') && sql.includes('WHERE id = $1')) {
          assert.equal(params[0], sampleReportId);
          return {
            rows: [{ id: sampleReportId, ward_id: sampleWardId1, status: 'in_progress', deleted_at: null }],
          };
        }
        return { rows: [] };
      },
    };

    const res = await resolveCollectionWard(mockClient, { report_id: sampleReportId, bin_id: null });
    assert.equal(res.wardId, sampleWardId1);
    assert.equal(res.report.id, sampleReportId);
    assert.equal(res.bin, null);
  });

  test('resolves ward from bin_id when assignment is bin-only', async () => {
    const mockClient = {
      query: async (sql, params) => {
        if (sql.includes('FROM bins') && sql.includes('WHERE id = $1')) {
          assert.equal(params[0], sampleBinId);
          return {
            rows: [{ id: sampleBinId, ward_id: sampleWardId2, status: 'active' }],
          };
        }
        return { rows: [] };
      },
    };

    const res = await resolveCollectionWard(mockClient, { report_id: null, bin_id: sampleBinId });
    assert.equal(res.wardId, sampleWardId2);
    assert.equal(res.report, null);
    assert.equal(res.bin.id, sampleBinId);
  });

  test('resolves ward when assignment has consistent dual targets (report and bin in same ward)', async () => {
    const mockClient = {
      query: async (sql) => {
        if (sql.includes('FROM waste_reports')) {
          return { rows: [{ id: sampleReportId, ward_id: sampleWardId1, deleted_at: null }] };
        }
        if (sql.includes('FROM bins')) {
          return { rows: [{ id: sampleBinId, ward_id: sampleWardId1 }] };
        }
        return { rows: [] };
      },
    };

    const res = await resolveCollectionWard(mockClient, { report_id: sampleReportId, bin_id: sampleBinId });
    assert.equal(res.wardId, sampleWardId1);
  });

  test('fails closed with 409 Conflict when dual-target assignment has inconsistent wards', async () => {
    const mockClient = {
      query: async (sql) => {
        if (sql.includes('FROM waste_reports')) {
          return { rows: [{ id: sampleReportId, ward_id: sampleWardId1, deleted_at: null }] };
        }
        if (sql.includes('FROM bins')) {
          return { rows: [{ id: sampleBinId, ward_id: sampleWardId2 }] }; // Mismatched ward!
        }
        return { rows: [] };
      },
    };

    await assert.rejects(
      async () => resolveCollectionWard(mockClient, { report_id: sampleReportId, bin_id: sampleBinId }),
      (err) => {
        assert.equal(err.statusCode, 409);
        assert.match(err.message, /Inconsistent assignment targets/i);
        return true;
      }
    );
  });

  test('fails closed with 409 Conflict when assignment has neither report_id nor bin_id', async () => {
    const mockClient = { query: async () => ({ rows: [] }) };

    await assert.rejects(
      async () => resolveCollectionWard(mockClient, { report_id: null, bin_id: null }),
      (err) => {
        assert.equal(err.statusCode, 409);
        assert.match(err.message, /Missing report and bin targets/i);
        return true;
      }
    );
  });

  test('throws 404 when report is missing or soft-deleted', async () => {
    const missingClient = { query: async () => ({ rows: [] }) };
    await assert.rejects(
      async () => resolveCollectionWard(missingClient, { report_id: sampleReportId }),
      (err) => {
        assert.equal(err.statusCode, 404);
        return true;
      }
    );

    const softDeletedClient = {
      query: async () => ({
        rows: [{ id: sampleReportId, ward_id: sampleWardId1, deleted_at: '2026-10-20T10:00:00.000Z' }],
      }),
    };
    await assert.rejects(
      async () => resolveCollectionWard(softDeletedClient, { report_id: sampleReportId }),
      (err) => {
        assert.equal(err.statusCode, 404);
        return true;
      }
    );
  });

  test('throws 404 when bin is missing', async () => {
    const mockClient = { query: async () => ({ rows: [] }) };
    await assert.rejects(
      async () => resolveCollectionWard(mockClient, { bin_id: sampleBinId }),
      (err) => {
        assert.equal(err.statusCode, 404);
        return true;
      }
    );
  });
});

describe('Migration 010 schema and backfill verification', () => {
  test('migration 010 defines supervisor_ward_assignments with correct constraints and unambiguous backfill', () => {
    const migrationPath = [
      'database/migrations/010_create_supervisor_ward_assignments.sql',
      '../database/migrations/010_create_supervisor_ward_assignments.sql',
      '../../database/migrations/010_create_supervisor_ward_assignments.sql',
      'migrations/010_create_supervisor_ward_assignments.sql',
    ].find((p) => fs.existsSync(p));
    const sql = fs.readFileSync(migrationPath, 'utf8');

    // Table definition
    assert.ok(sql.includes('CREATE TABLE IF NOT EXISTS supervisor_ward_assignments'));
    assert.match(sql, /supervisor_id\s+UUID\s+NOT NULL\s+REFERENCES\s+profiles\(id\)\s+ON DELETE CASCADE/i);
    assert.match(sql, /ward_id\s+UUID\s+NOT NULL\s+REFERENCES\s+wards\(id\)\s+ON DELETE CASCADE/i);
    assert.match(sql, /assigned_by\s+UUID\s+REFERENCES\s+profiles\(id\)/i);
    assert.match(sql, /created_at\s+TIMESTAMPTZ\s+NOT NULL\s+DEFAULT\s+NOW\(\)/i);
    assert.match(sql, /UNIQUE\s*\(\s*supervisor_id\s*,\s*ward_id\s*\)/i);

    // Indexes
    assert.ok(sql.includes('idx_supervisor_ward_assignments_supervisor'));
    assert.ok(sql.includes('idx_supervisor_ward_assignments_ward'));

    // Safe Backfill: Only backfill from wards.supervisor_id when profiles.role = supervisor
    assert.ok(sql.includes("WHERE w.supervisor_id IS NOT NULL"));
    assert.ok(sql.includes("AND p.role = 'supervisor'"));
    // Historical mappings use assigned_by = NULL
    assert.match(sql, /SELECT\s+w\.supervisor_id\s*,\s*w\.id\s*,\s*NULL/i);
    // Must NOT backfill from profiles.ward_id
    assert.ok(!sql.includes("p.ward_id"));
    // Must NOT backfill citizens or drivers
    assert.ok(!sql.includes("WHERE p.role = 'citizen'"));
    assert.ok(!sql.includes("WHERE p.role = 'driver'"));
    // Conflict handling
    assert.ok(sql.includes('ON CONFLICT (supervisor_id, ward_id) DO NOTHING'));
  });
});
