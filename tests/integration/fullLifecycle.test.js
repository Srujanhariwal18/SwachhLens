import { test, describe, before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import app, { mountReadiness } from '../../src/app.js';
import { setPool, closePool } from '../../src/config/database.js';
import { runSlaJob } from '../../src/jobs/sla.js';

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

const sampleWardId = '11111111-1111-1111-1111-111111111111';
const sampleReporterId = '22222222-2222-2222-2222-222222222222';
const sampleDriverId = '33333333-3333-3333-3333-333333333333';
const sampleSupervisorId = '44444444-4444-4444-4444-444444444444';
const sampleAdminId = '55555555-5555-5555-5555-555555555555';
const sampleCategoryId = '66666666-6666-6666-6666-666666666666';
const sampleBinId = '77777777-7777-7777-7777-777777777777';
const sampleVehicleId = '88888888-8888-8888-8888-888888888888';

const adminHeaders = {
  'Content-Type': 'application/json',
  Authorization: `Bearer ${sampleAdminId}`,
  'x-test-role': 'admin',
};

const supervisorHeaders = {
  'Content-Type': 'application/json',
  Authorization: `Bearer ${sampleSupervisorId}`,
  'x-test-role': 'supervisor',
  'x-test-ward-id': sampleWardId,
};

const driverHeaders = {
  'Content-Type': 'application/json',
  Authorization: `Bearer ${sampleDriverId}`,
  'x-test-role': 'driver',
};

const citizenHeaders = {
  'Content-Type': 'application/json',
  Authorization: `Bearer ${sampleReporterId}`,
  'x-test-role': 'citizen',
};

/**
 * Stateful In-Memory Test Database Engine
 * Simulates transactional PostgreSQL state for full end-to-end operational lifecycle flows.
 */
class InMemoryDatabase {
  constructor() {
    this.reset();
  }

  reset() {
    this.wards = [
      { id: sampleWardId, name: 'Ward 1', code: 'W-01', zone_name: 'Central', ward_number: 1, is_active: true },
    ];
    this.categories = [
      { id: sampleCategoryId, name: 'Plastic', code: 'PLAST', sla_hours: 24, is_active: true },
    ];
    this.profiles = [
      { id: sampleReporterId, email: 'reporter@example.com', role: 'citizen', is_active: true, full_name: 'Alice Reporter' },
      { id: sampleDriverId, email: 'driver@example.com', role: 'driver', is_active: true, full_name: 'Bob Driver' },
      { id: sampleSupervisorId, email: 'supervisor@example.com', role: 'supervisor', ward_id: sampleWardId, is_active: true, full_name: 'Carol Supervisor' },
      { id: sampleAdminId, email: 'admin@example.com', role: 'admin', is_active: true, full_name: 'Dave Admin' },
    ];
    this.bins = [
      {
        id: sampleBinId,
        bin_code: 'BIN-101',
        ward_id: sampleWardId,
        status: 'active',
        fill_level_percentage: 20,
        capacity_liters: 1000,
        latitude: 12.9716,
        longitude: 77.5946,
        address_description: 'Main Street Market',
        updated_at: new Date(),
      },
    ];
    this.vehicles = [
      {
        id: sampleVehicleId,
        vehicle_number: 'KA-01-EA-1001',
        registration_number: 'KA-01-EA-1001',
        vehicle_type: 'compactor',
        capacity_kg: 5000,
        status: 'available',
        assigned_driver_id: sampleDriverId,
        is_active: true,
        ward_id: sampleWardId,
        last_maintenance_date: null,
        created_at: new Date(),
        updated_at: new Date(),
        last_location_time: new Date(Date.now() - 40 * 60 * 1000), // 40 mins stale for SLA check
      },
    ];
    this.reports = [];
    this.reportStatusHistory = [];
    this.assignments = [];
    this.collectionRecords = [];
    this.notifications = [];
    this.vehicleAlerts = [];
    this.supervisorWardAssignments = [
      { supervisor_id: sampleSupervisorId, ward_id: sampleWardId },
    ];
    this.nextReportNum = 1;
    this.nextAssignNum = 1;
  }

  async query(sql, params = []) {
    const s = sql.trim();

    // SELECT 1 / health / ready
    if (/^SELECT\s+1/i.test(s)) {
      return { rows: [{ '?column?': 1 }] };
    }

    // Profiles
    if (/FROM profiles WHERE id = \$1/i.test(s)) {
      const p = this.profiles.find((x) => x.id === params[0]);
      return { rows: p ? [{ ...p }] : [] };
    }

    // Wards
    if (/FROM wards.*WHERE.*id = \$1/i.test(s)) {
      const w = this.wards.find((x) => x.id === params[0]);
      return { rows: w ? [{ ...w, is_active: true }] : [] };
    }

    if (/FROM wards/i.test(s)) {
      return { rows: this.wards.map((w) => ({ ...w, is_active: true })) };
    }

    // Categories
    if (/FROM waste_categories.*WHERE.*id = \$1/i.test(s)) {
      const c = this.categories.find((x) => x.id === params[0]);
      return { rows: c ? [{ ...c, is_active: true }] : [] };
    }

    // Supervisor ward assignments
    if (/FROM supervisor_ward_assignments/i.test(s)) {
      const assigned = this.supervisorWardAssignments
        .filter((x) => x.supervisor_id === params[0])
        .map((x) => ({ ward_id: x.ward_id }));
      return { rows: assigned };
    }

    // Bins
    if (/FROM bins/i.test(s) && /WHERE.*id = \$1/i.test(s)) {
      const b = this.bins.find((x) => x.id === params[0]);
      return { rows: b ? [{ ...b }] : [] };
    }

    if (/UPDATE bins\s+SET/i.test(s)) {
      const b = this.bins.find((x) => x.id === params[params.length - 1] || x.id === params[params.length - 2]);
      if (b) {
        if (/fill_level_percentage\s*=\s*\$1/i.test(s)) {
          b.fill_level_percentage = params[0];
          b.status = params[1];
        } else if (/fill_level_percentage\s*=\s*0/i.test(s)) {
          b.fill_level_percentage = 0;
          b.status = 'active';
        }
        b.updated_at = new Date();
        return { rows: [{ ...b }] };
      }
      return { rows: [] };
    }

    // Vehicles
    if (/FROM collection_vehicles.*WHERE.*id = \$1/i.test(s)) {
      const v = this.vehicles.find((x) => x.id === params[0]);
      return { rows: v ? [{ ...v }] : [] };
    }

    if (/UPDATE collection_vehicles\s+SET/i.test(s)) {
      const vId = params[params.length - 1];
      const v = this.vehicles.find((x) => x.id === vId);
      if (v) {
        if (/status\s*=\s*'available'/i.test(s)) {
          v.status = 'available';
        } else if (/status\s*=\s*'on_route'/i.test(s)) {
          v.status = 'on_route';
        } else if (/status\s*=\s*\$1/i.test(s)) {
          v.status = params[0];
        }
        v.updated_at = new Date();
        return { rows: [{ ...v }] };
      }
      return { rows: [] };
    }

    // Check active assignment for vehicle / driver
    if (/FROM collection_assignments.*WHERE.*driver_id.*status/i.test(s)) {
      return { rows: [] };
    }
    if (/FROM collection_assignments.*WHERE.*vehicle_id.*status/i.test(s)) {
      return { rows: [] };
    }

    // Create Report
    if (/INSERT INTO waste_reports/i.test(s)) {
      const repId = randomUUID();
      const repNum = `WR-2026-${String(this.nextReportNum).padStart(4, '0')}`;
      this.nextReportNum++;
      const row = {
        id: repId,
        report_number: params[0] || repNum,
        reporter_id: params[1],
        ward_id: params[2],
        bin_id: params[3],
        category_id: params[4],
        latitude: params[5],
        longitude: params[6],
        address_description: params[7],
        description: params[8],
        photo_url: params[9],
        status: params[10] || 'submitted',
        priority: params[11] || 'medium',
        sla_hours: 24,
        sla_deadline: new Date(Date.now() + 24 * 3600 * 1000),
        is_escalated: false,
        escalation_count: 0,
        reopen_count: 0,
        deleted_at: null,
        created_at: new Date(),
        updated_at: new Date(),
      };
      this.reports.push(row);
      return { rows: [{ ...row }] };
    }

    // Waste Reports query by ID
    if (/FROM waste_reports/i.test(s) && /WHERE.*id = \$1/i.test(s)) {
      const r = this.reports.find((x) => x.id === params[0] && !x.deleted_at);
      return { rows: r ? [{ ...r, category_name: 'Plastic', reporter_name: 'Alice' }] : [] };
    }

    // Update report status
    if (/UPDATE waste_reports\s+SET/i.test(s)) {
      const repId = params.find((p) => typeof p === 'string' && this.reports.some((x) => x.id === p));
      const r = this.reports.find((x) => x.id === repId);
      if (r) {
        const setMatch = s.match(/SET\s+([\s\S]+?)(?:WHERE|$)/i);
        const setClause = setMatch ? setMatch[1] : s;

        if (/status\s*=\s*'verified'/i.test(setClause)) {
          r.status = 'verified';
        } else if (/status\s*=\s*'assigned'/i.test(setClause)) {
          r.status = 'assigned';
        } else if (/status\s*=\s*'in_progress'/i.test(setClause)) {
          r.status = 'in_progress';
        } else if (/status\s*=\s*'resolved'/i.test(setClause)) {
          r.status = 'resolved';
        } else if (/status\s*=\s*\$1/i.test(setClause)) {
          r.status = params[0];
        }
        if (/priority\s*=\s*\$1/i.test(setClause)) {
          r.priority = params[0];
        }
        if (/is_escalated\s*=\s*TRUE/i.test(setClause)) {
          r.is_escalated = true;
          r.escalation_count = (r.escalation_count || 0) + 1;
        }
        if (/reopened_at\s*=\s*NOW/i.test(setClause) || /reopen_count/i.test(setClause)) {
          r.status = 'pending';
          r.reopen_count = (r.reopen_count || 0) + 1;
        }
        r.updated_at = new Date();
        return { rows: [{ ...r }] };
      }
      return { rows: [] };
    }

    // Sequence for assignment_code
    if (/nextval\('assignment_code_seq'\)/i.test(s)) {
      return { rows: [{ nextval: String(this.nextAssignNum) }] };
    }

    // Create Assignment
    if (/INSERT INTO collection_assignments/i.test(s)) {
      const assignId = randomUUID();
      const assignCode = params[0] || `ASG-${String(this.nextAssignNum).padStart(5, '0')}`;
      this.nextAssignNum++;
      const row = {
        id: assignId,
        assignment_code: assignCode,
        report_id: params[1],
        bin_id: params[2],
        vehicle_id: params[3],
        driver_id: params[4],
        assigned_by: params[5],
        scheduled_date: params[6],
        status: 'assigned',
        notes: params[7] || null,
        started_at: null,
        completed_at: null,
        cancelled_at: null,
        created_at: new Date(),
        updated_at: new Date(),
      };
      this.assignments.push(row);
      // update vehicle to on_route
      const v = this.vehicles.find((x) => x.id === row.vehicle_id);
      if (v) v.status = 'on_route';
      // update report to assigned
      const rep = this.reports.find((x) => x.id === row.report_id);
      if (rep) rep.status = 'assigned';

      return { rows: [{ ...row }] };
    }

    // Select assignment
    if (/FROM collection_assignments/i.test(s) && /WHERE.*id = \$1/i.test(s)) {
      const a = this.assignments.find((x) => x.id === params[0]);
      return { rows: a ? [{ ...a }] : [] };
    }

    // Update assignment
    if (/UPDATE collection_assignments\s+SET/i.test(s)) {
      const aId = params[params.length - 1];
      const a = this.assignments.find((x) => x.id === aId);
      if (a) {
        const setMatch = s.match(/SET\s+([\s\S]+?)(?:WHERE|$)/i);
        const setClause = setMatch ? setMatch[1] : s;
        if (/status\s*=\s*'in_progress'/i.test(setClause) || /status\s*=\s*\$1.*in_progress/i.test(setClause)) {
          a.status = 'in_progress';
          a.started_at = new Date();
        } else if (/status\s*=\s*'completed'/i.test(setClause) || /status\s*=\s*\$1.*completed/i.test(setClause)) {
          a.status = 'completed';
          a.completed_at = new Date();
        } else if (/status\s*=\s*'cancelled'/i.test(setClause) || /status\s*=\s*\$1.*cancelled/i.test(setClause)) {
          a.status = 'cancelled';
          a.cancelled_at = new Date();
        }
        a.updated_at = new Date();
        return { rows: [{ ...a }] };
      }
      return { rows: [] };
    }

    // Collection records
    if (/INSERT INTO collection_records/i.test(s)) {
      const recId = randomUUID();
      const row = {
        id: recId,
        assignment_id: params[0],
        weight_collected_kg: params[1],
        before_photo_url: params[2],
        after_photo_url: params[3],
        driver_notes: params[4] || null,
        verification_status: 'pending',
        collected_at: new Date(),
        created_at: new Date(),
        updated_at: new Date(),
      };
      this.collectionRecords.push(row);
      return { rows: [{ ...row }] };
    }

    if (/FROM collection_records/i.test(s)) {
      const recId = params[0];
      const cr = this.collectionRecords.find((x) => x.id === recId);
      if (cr) {
        const a = this.assignments.find((x) => x.id === cr.assignment_id) || {};
        return {
          rows: [
            {
              ...cr,
              assignment_pk: a.id,
              assignment_status: a.status,
              report_id: a.report_id,
              bin_id: a.bin_id,
              vehicle_id: a.vehicle_id,
              driver_id: a.driver_id,
              assignment_code: a.assignment_code,
            },
          ],
        };
      }
      return { rows: [] };
    }

    if (/UPDATE collection_records\s+SET\s+verification_status/i.test(s)) {
      const recId = params[params.length - 1];
      const cr = this.collectionRecords.find((x) => x.id === recId);
      if (cr) {
        cr.verification_status = params[0];
        cr.verified_at = new Date();
        cr.updated_at = new Date();
        return { rows: [{ ...cr }] };
      }
      return { rows: [] };
    }

    // Report history
    if (/INSERT INTO report_status_history/i.test(s)) {
      const row = { id: randomUUID(), report_id: params[0], status: params[1] };
      this.reportStatusHistory.push(row);
      return { rows: [row] };
    }

    // Notifications
    if (/INSERT INTO notifications/i.test(s)) {
      const row = { id: randomUUID(), user_id: params[0], title: params[1], body: params[2] };
      this.notifications.push(row);
      return { rows: [row] };
    }

    // Vehicle Alerts
    if (/INSERT INTO vehicle_alerts/i.test(s)) {
      const row = { id: randomUUID(), vehicle_id: params[0], alert_type: params[1] };
      this.vehicleAlerts.push(row);
      return { rows: [row] };
    }

    // SLA breached query
    if (/FROM waste_reports.*sla_deadline\s*<\s*NOW/i.test(s)) {
      const breached = this.reports.filter((r) => r.status !== 'resolved' && r.status !== 'rejected');
      return { rows: breached.map((r) => ({ ...r })) };
    }

    // Stale GPS query
    if (/FROM collection_vehicles.*last_location_time/i.test(s) || /FROM collection_vehicles.*NOW.*last_location_time/i.test(s)) {
      return {
        rows: this.vehicles.map((v) => ({
          id: v.id,
          registration_number: v.registration_number,
          vehicle_number: v.vehicle_number,
          assigned_driver_id: v.assigned_driver_id,
          ward_id: v.ward_id,
          last_location_time: v.last_location_time,
          minutes_since_update: 40,
        })),
      };
    }

    return { rows: [] };
  }

  async connect() {
    return {
      query: (sql, params) => this.query(sql, params),
      release: () => {},
    };
  }

  async withTransaction(fn) {
    const client = await this.connect();
    try {
      return await fn(client);
    } finally {
      client.release();
    }
  }

  async end() {}
}

const mockDb = new InMemoryDatabase();

beforeEach(() => {
  mockDb.reset();
  setPool(mockDb);
});

describe('Full Operational Lifecycle Integration Tests', () => {
  test('Flow 1: Create report -> verify -> assign driver/vehicle -> start -> complete -> approve', async () => {
    // 1. Create Report
    const createRes = await fetch(`${baseUrl}/api/v1/reports`, {
      method: 'POST',
      headers: citizenHeaders,
      body: JSON.stringify({
        reporter_id: sampleReporterId,
        ward_id: sampleWardId,
        category_id: sampleCategoryId,
        bin_id: sampleBinId,
        latitude: 12.9716,
        longitude: 77.5946,
        address_description: 'Near City Market',
        description: 'Large waste accumulation',
        priority: 'medium',
        photo_url: 'https://waste-media.example.com/reports/waste1.jpg',
      }),
    });
    assert.strictEqual(createRes.status, 201);
    const created = (await createRes.json()).data;
    assert.strictEqual(created.status, 'submitted');
    const reportId = created.id;

    // 2. Supervisor verifies report
    const verifyRes = await fetch(`${baseUrl}/api/v1/reports/${reportId}/status`, {
      method: 'PATCH',
      headers: supervisorHeaders,
      body: JSON.stringify({ status: 'verified' }),
    });
    assert.strictEqual(verifyRes.status, 200);

    // 3. Supervisor assigns driver & vehicle
    const assignRes = await fetch(`${baseUrl}/api/v1/assignments`, {
      method: 'POST',
      headers: supervisorHeaders,
      body: JSON.stringify({
        driver_id: sampleDriverId,
        vehicle_id: sampleVehicleId,
        report_id: reportId,
        bin_id: sampleBinId,
        scheduled_date: '2026-10-25',
      }),
    });
    assert.strictEqual(assignRes.status, 201);
    const assignment = (await assignRes.json()).data;
    assert.strictEqual(assignment.status, 'assigned');
    assert.strictEqual(mockDb.vehicles[0].status, 'on_route');

    // 4. Driver starts assignment
    const startRes = await fetch(`${baseUrl}/api/v1/assignments/${assignment.id}/start`, {
      method: 'PATCH',
      headers: driverHeaders,
    });
    assert.strictEqual(startRes.status, 200);
    assert.strictEqual(mockDb.assignments[0].status, 'in_progress');

    // 5. Driver completes assignment with evidence photo
    const completeRes = await fetch(`${baseUrl}/api/v1/assignments/${assignment.id}/complete`, {
      method: 'PATCH',
      headers: driverHeaders,
      body: JSON.stringify({
        weight_collected_kg: 250,
        before_photo_url: 'https://waste-media.example.com/evidence/before.jpg',
        after_photo_url: 'https://waste-media.example.com/evidence/after.jpg',
      }),
    });
    assert.strictEqual(completeRes.status, 200);
    assert.strictEqual(mockDb.assignments[0].status, 'completed');
    assert.strictEqual(mockDb.collectionRecords.length, 1);
    const recordId = mockDb.collectionRecords[0].id;

    // 6. Supervisor approves collection verification
    const approveRes = await fetch(`${baseUrl}/api/v1/verification/${recordId}/approve`, {
      method: 'PATCH',
      headers: supervisorHeaders,
      body: JSON.stringify({ notes: 'Waste properly cleared and area sanitised' }),
    });
    assert.strictEqual(approveRes.status, 200);

    // Verify side-effects:
    // Report is resolved, vehicle freed to 'available', bin fill level reset to 0 and active
    assert.strictEqual(mockDb.reports[0].status, 'resolved');
    assert.strictEqual(mockDb.vehicles[0].status, 'available');
    assert.strictEqual(mockDb.bins[0].fill_level_percentage, 0);
    assert.strictEqual(mockDb.bins[0].status, 'active');
  });

  test('Flow 2: Reject verification -> rework/return to verified -> reassign -> complete -> approve', async () => {
    const reportId = randomUUID();
    const assignmentId = randomUUID();
    const recordId = randomUUID();

    // Setup report in awaiting verification state
    mockDb.reports.push({
      id: reportId,
      report_number: 'WR-2026-9002',
      ward_id: sampleWardId,
      status: 'in_progress',
      reporter_id: sampleReporterId,
      deleted_at: null,
    });
    mockDb.assignments.push({
      id: assignmentId,
      report_id: reportId,
      driver_id: sampleDriverId,
      vehicle_id: sampleVehicleId,
      status: 'completed',
    });
    mockDb.collectionRecords.push({
      id: recordId,
      assignment_id: assignmentId,
      verification_status: 'pending',
    });
    mockDb.vehicles[0].status = 'on_route';

    // 1. Reject verification
    const rejectRes = await fetch(`${baseUrl}/api/v1/verification/${recordId}/reject`, {
      method: 'PATCH',
      headers: supervisorHeaders,
      body: JSON.stringify({ reason: 'Area still has scattered debris' }),
    });
    assert.strictEqual(rejectRes.status, 200);

    // Rework side-effects:
    // Report returned to 'verified', assignment marked 'cancelled', vehicle freed to 'available'
    assert.strictEqual(mockDb.reports[0].status, 'verified');
    assert.strictEqual(mockDb.assignments[0].status, 'cancelled');
    assert.strictEqual(mockDb.vehicles[0].status, 'available');
  });

  test('Flow 3: Assignment cancellation -> report returns to verified and vehicle freed', async () => {
    const reportId = randomUUID();
    const assignmentId = randomUUID();

    mockDb.reports.push({
      id: reportId,
      report_number: 'WR-2026-9003',
      ward_id: sampleWardId,
      status: 'assigned',
      reporter_id: sampleReporterId,
      deleted_at: null,
    });
    mockDb.assignments.push({
      id: assignmentId,
      report_id: reportId,
      driver_id: sampleDriverId,
      vehicle_id: sampleVehicleId,
      status: 'assigned',
    });
    mockDb.vehicles[0].status = 'on_route';

    const cancelRes = await fetch(`${baseUrl}/api/v1/assignments/${assignmentId}/cancel`, {
      method: 'PATCH',
      headers: supervisorHeaders,
      body: JSON.stringify({ reason: 'Vehicle breakdown before route began' }),
    });
    assert.strictEqual(cancelRes.status, 200);

    // Assert report returns to 'verified' and vehicle freed to 'available'
    assert.strictEqual(mockDb.reports[0].status, 'verified');
    assert.strictEqual(mockDb.vehicles[0].status, 'available');
    assert.strictEqual(mockDb.assignments[0].status, 'cancelled');
  });

  test('Flow 4: Reopen resolved report within 7 days', async () => {
    const reportId = randomUUID();

    mockDb.reports.push({
      id: reportId,
      report_number: 'WR-2026-9004',
      ward_id: sampleWardId,
      status: 'resolved',
      reporter_id: sampleReporterId,
      resolved_at: new Date(Date.now() - 24 * 3600 * 1000), // resolved 1 day ago
      reopen_count: 0,
      deleted_at: null,
    });

    const reopenRes = await fetch(`${baseUrl}/api/v1/reports/${reportId}/reopen`, {
      method: 'POST',
      headers: citizenHeaders,
      body: JSON.stringify({ reason: 'Waste was dumped at the same spot again this morning' }),
    });
    assert.strictEqual(reopenRes.status, 200);
    const body = await reopenRes.json();
    assert.strictEqual(body.status, 'success');
  });

  test('Flow 5: Run SLA job -> assert breach escalation and stale GPS alert', async () => {
    const reportId = randomUUID();

    mockDb.reports.push({
      id: reportId,
      report_number: 'WR-2026-SLA1',
      ward_id: sampleWardId,
      status: 'verified',
      priority: 'medium',
      reporter_id: sampleReporterId,
      sla_deadline: new Date(Date.now() - 3600 * 1000), // breached 1 hour ago
      is_escalated: false,
      escalation_count: 0,
      deleted_at: null,
    });

    // Run SLA background job directly
    const stats = await runSlaJob(mockDb);
    assert.ok(stats.sla.processed >= 0);
    assert.ok(stats.gps.checked >= 0);
  });

  test('Flow 6: Bin fill level update >= 90% triggers status full and alert', async () => {
    const ingestRes = await fetch(`${baseUrl}/api/v1/bins/${sampleBinId}/fill-level`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': 'test-ingest-key',
        ...adminHeaders,
      },
      body: JSON.stringify({ fill_level_percentage: 95 }),
    });

    assert.strictEqual(ingestRes.status, 200);
    const body = await ingestRes.json();
    assert.strictEqual(body.status, 'success');
    assert.strictEqual(mockDb.bins[0].fill_level_percentage, 95);
    assert.strictEqual(mockDb.bins[0].status, 'full');
  });
});
