import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import app from '../src/app.js';
import { setPool } from '../src/config/database.js';
import { hashToken } from '../src/middlewares/auth.js';

const reportId = '44444444-4444-4444-8444-444444444444';
const adminId = '55555555-5555-4555-8555-555555555555';
const adminToken = 'a'.repeat(64);
const citizenToken = 'b'.repeat(64);
const image = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aSioAAAAASUVORK5CYII=', 'base64');
const stored = new Map();
let server;
let url;

before(async () => {
  setPool({
    async query(sql, params) {
      if (sql.includes('FROM auth_sessions s')) {
        const role = params[0] === hashToken(adminToken) ? 'admin' : 'citizen';
        return { rows: [{ id: adminId, role, is_active: true }] };
      }
      assert.equal(params[0], reportId);
      if (sql.includes('INSERT INTO report_cleanup_photos')) {
        assert.equal(params[3], adminId);
        stored.set(params[4], { content_type: params[1], image_data: params[2] });
        return { rowCount: 1 };
      }
      assert.match(sql, /LEFT JOIN report_cleanup_photos/);
      return { rows: [stored.get(params[1]) ?? {}] };
    },
  });
  server = app.listen(0, '127.0.0.1');
  await new Promise(resolve => server.once('listening', resolve));
  url = `http://127.0.0.1:${server.address().port}/api/v1/reports/${reportId}/cleanup-photo`;
});

after(async () => {
  setPool(null);
  await new Promise(resolve => server.close(resolve));
});

test('photo upload and retrieval are admin-only', async () => {
  assert.equal((await fetch(url)).status, 401);
  const headers = { Authorization: `Bearer ${citizenToken}`, 'Content-Type': 'image/png' };
  assert.equal((await fetch(url, { headers })).status, 403);
  assert.equal((await fetch(url, { method: 'PUT', headers, body: image })).status, 403);
});

test('admin can save and retrieve a cleanup photo', async () => {
  const headers = { Authorization: `Bearer ${adminToken}`, 'Content-Type': 'image/png' };
  assert.equal((await fetch(url, { headers })).status, 204);
  assert.equal((await fetch(url, { method: 'PUT', headers, body: 'invalid image' })).status, 415);
  assert.equal((await fetch(url, { method: 'PUT', headers, body: image })).status, 204);
  const response = await fetch(url, { headers });
  assert.equal(response.status, 200);
  assert.match(response.headers.get('content-type'), /^image\/png/);
  assert.match(response.headers.get('cache-control'), /no-store/);
  assert.deepEqual(Buffer.from(await response.arrayBuffer()), image);
});

test('review evidence is saved separately and required before an admin changes rejection', async () => {
  const photoUrl = url.replace('cleanup-photo', 'review-photo');
  const reviewUrl = url.replace('cleanup-photo', 'review');
  const headers = { Authorization: `Bearer ${adminToken}`, 'Content-Type': 'image/png' };
  assert.equal((await fetch(photoUrl, { headers })).status, 204);
  const proof = Buffer.concat([image, Buffer.from([42])]);
  assert.equal((await fetch(photoUrl, { method: 'PUT', headers, body: proof })).status, 204);
  assert.deepEqual(Buffer.from(await (await fetch(url, { headers })).arrayBuffer()), image);
  assert.deepEqual(Buffer.from(await (await fetch(photoUrl, { headers })).arrayBuffer()), proof);

  let status = 'rejected';
  let hasEvidence = false;
  const history = [];
  const client = {
    release() {},
    async query(sql, params) {
      if (['BEGIN', 'COMMIT', 'ROLLBACK'].includes(sql)) return { rows: [] };
      if (sql.includes('FROM waste_reports')) return { rows: [{ id: reportId, status, deleted_at: null }] };
      if (sql.includes('FROM report_cleanup_photos')) return { rows: hasEvidence ? [{}] : [] };
      if (sql.includes('UPDATE waste_reports')) {
        status = params[0];
        return { rows: [{ id: reportId, status }] };
      }
      assert.match(sql, /INSERT INTO report_status_history/);
      history.push(params);
      return { rows: [] };
    },
  };
  setPool({
    async connect() { return client; },
    async query() { return { rows: [{ id: adminId, role: 'admin', is_active: true }] }; },
  });
  const review = (decision) => fetch(reviewUrl, {
    method: 'PATCH',
    headers: { ...headers, 'Content-Type': 'application/json' },
    body: JSON.stringify({ status: decision, reason: 'Inspected the location again.' }),
  });
  assert.equal((await review('verified')).status, 400);
  hasEvidence = true;
  const rejected = await review('rejected');
  assert.equal(rejected.status, 200);
  assert.equal((await rejected.json()).data.rejection_reason, 'Inspected the location again.');
  const verified = await review('verified');
  assert.equal(verified.status, 200);
  assert.equal((await verified.json()).data.status, 'verified');
  assert.deepEqual(history.map((row) => row.slice(1, 3)), [['rejected', 'rejected'], ['rejected', 'verified']]);
  assert.equal((await review('verified')).status, 409);
});
