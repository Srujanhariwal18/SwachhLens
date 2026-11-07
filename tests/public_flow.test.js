import 'dotenv/config';
import { test, describe, before, after } from 'node:test';
import assert from 'node:assert/strict';
import app from '../src/app.js';
import { query, closePool } from '../src/config/database.js';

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

describe('Public Reporting & Tracking Flow (No Citizen Login)', () => {
  let createdReport;
  let ticketNumber;
  let wardId;
  let categoryId;

  test('fetch real active ward and waste category from database', async () => {
    const wardRes = await query('SELECT id FROM wards LIMIT 1');
    assert.ok(wardRes.rows.length > 0, 'At least one ward must exist');
    wardId = wardRes.rows[0].id;

    const catRes = await query('SELECT id FROM waste_categories LIMIT 1');
    assert.ok(catRes.rows.length > 0, 'At least one category must exist');
    categoryId = catRes.rows[0].id;
  });

  test('POST /api/v1/public/reports submits public report without auth', async () => {
    const payload = {
      ward_id: wardId,
      category_id: categoryId,
      latitude: 12.9716,
      longitude: 77.5946,
      address_description: 'Indiranagar 100ft Road opposite Metro Station',
      description: 'Overflowing wet waste bin with refuse spilling onto pedestrian path',
      priority: 'high',
      reporter_name: 'Anita Sharma',
      reporter_email: 'anita.public@example.com',
      reporter_phone: '+91 98765 43210',
    };

    const res = await fetch(`${baseUrl}/api/v1/public/reports`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });

    assert.equal(res.status, 201);
    const body = await res.json();
    assert.equal(body.status, 'success');
    assert.ok(body.data, 'Should return created report');
    assert.ok(body.data.id, 'Report should have UUID id');
    assert.ok(body.ticket_number, 'Should return ticket_number');
    assert.match(body.ticket_number, /^REP-\d{8}-[0-9A-F]{8}$/);
    assert.equal(body.data.reporter_name, 'Anita Sharma');
    assert.equal(body.data.reporter_email, 'anita.public@example.com');
    assert.equal(body.data.reporter_phone, '+91 98765 43210');
    assert.equal(body.data.status, 'submitted');

    createdReport = body.data;
    ticketNumber = body.ticket_number;
  });

  test('GET /api/v1/public/reports/track/:ticket returns live progress and stage notifications', async () => {
    const res = await fetch(`${baseUrl}/api/v1/public/reports/track/${ticketNumber}`);
    assert.equal(res.status, 200);
    const body = await res.json();
    assert.equal(body.status, 'success');
    const report = body.data;

    assert.equal(report.id, createdReport.id);
    assert.equal(report.report_number, ticketNumber);
    assert.equal(report.status, 'submitted');
    assert.ok(Array.isArray(report.notifications), 'Should return notifications list');
    assert.equal(report.notifications.length, 5, 'Should have 5 stage notifications');

    // Stage 1 must be completed
    assert.equal(report.notifications[0].stage, 'submitted');
    assert.equal(report.notifications[0].completed, true);

    // Stage 2 must be pending
    assert.equal(report.notifications[1].stage, 'verified');
    assert.equal(report.notifications[1].completed, false);
  });

  test('GET /api/v1/public/reports/track/:uuid also works with report UUID', async () => {
    const res = await fetch(`${baseUrl}/api/v1/public/reports/track/${createdReport.id}`);
    assert.equal(res.status, 200);
    const body = await res.json();
    assert.equal(body.status, 'success');
    const report = body.data;
    assert.equal(report.id, createdReport.id);
  });

  test('GET /api/v1/public/reports returns public civic feed with pagination', async () => {
    const res = await fetch(`${baseUrl}/api/v1/public/reports?limit=10`);
    assert.equal(res.status, 200);
    const body = await res.json();
    assert.equal(body.status, 'success');

    assert.ok(Array.isArray(body.data), 'data should be array');
    assert.ok(body.pagination, 'pagination should be object');
    assert.ok(body.data.some((item) => item.id === createdReport.id), 'Feed should include our newly created report');
  });
});
