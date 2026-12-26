import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import app from '../src/app.js';
import { setPool } from '../src/config/database.js';
import { hashToken } from '../src/middlewares/auth.js';

const reportId = '44444444-4444-4444-8444-444444444444';
const adminId = '55555555-5555-4555-8555-555555555555';
const adminToken = 'a'.repeat(64);
const adminEmail = 'admin@example.test';
process.env.ADMIN_EMAIL = adminEmail;
const citizenToken = 'b'.repeat(64);
const workerId='66666666-6666-4666-8666-666666666666';
const image = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aSioAAAAASUVORK5CYII=', 'base64');
const stored = new Map();
let server;
let url;

before(async () => {
  setPool({
    async query(sql, params) {
      if (sql.includes('FROM auth_sessions s')) {
        const role = params[0] === hashToken(adminToken) ? 'admin' : 'citizen';
        return { rows: [{ id: role==='admin'?adminId:workerId, email: role === 'admin' ? adminEmail : 'citizen@example.test', role, is_active: true }] };
      }
      if (sql.includes('SELECT latitude,longitude')) return {rows:[{latitude:12,longitude:77}]};
      assert.equal(params[0], reportId);
      if (sql.includes('INSERT INTO report_cleanup_photos')) {
        assert.equal(params[3], params[4]==='cleanup'?workerId:adminId);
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

test('officers cannot upload worker evidence and workers cannot read officer photos', async () => {
  assert.equal((await fetch(url)).status, 401);
  const headers = { Authorization: `Bearer ${citizenToken}`, 'Content-Type': 'image/png' };
  assert.equal((await fetch(url, { headers })).status, 403);
  headers.Authorization='Bearer '+adminToken;
  assert.equal((await fetch(url, { method: 'PUT', headers, body: image })).status, 403);
});

test('worker uploads on site and officer retrieves evidence', async () => {
  const headers = { Authorization: `Bearer ${adminToken}`, 'Content-Type': 'image/png' };
  assert.equal((await fetch(url, { headers })).status, 204);
  headers.Authorization='Bearer '+citizenToken;
  assert.equal((await fetch(url, { method: 'PUT', headers, body: 'invalid image' })).status, 415);
  for (const [suffix, expected] of [['',400], ['?lat=13&lng=77&accuracy=5',400], ['?lat=12&lng=77&accuracy=2500',400], ['?lat=12&lng=77&accuracy=500',400], ['?lat=12&lng=77&accuracy=50.1',400], ['?lat=12&lng=77&accuracy=50',204], ['?lat=12&lng=77&accuracy=5',204]]) {
    assert.equal((await fetch(url+suffix, { method: 'PUT', headers, body: image })).status, expected);
  }
  headers.Authorization='Bearer '+adminToken;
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
  let published;
  let publishedImage;
  const ticket = 'REP-20261128-REVIEW-TEST';
  const revision = '66666666-6666-4666-8666-666666666666';
  const history = [];
  const client = {
    release() {},
    async query(sql, params) {
      if (['BEGIN', 'COMMIT', 'ROLLBACK'].includes(sql)) return { rows: [] };
      if (sql.includes('FROM waste_reports')) return { rows: [{ id: reportId, status, deleted_at: null }] };
      if (sql.includes('INSERT INTO published_report_reviews')) {
        assert.equal(params[2], 'Inspected the location again.');
        if (hasEvidence) {
          published = { id: revision, decision: params[1], reason: params[2] };
          publishedImage = stored.get('rejection_review').image_data;
        }
        return { rowCount: hasEvidence ? 1 : 0 };
      }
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
    async query(sql, params) {
      if (sql.includes('SELECT review.content_type, review.image_data')) {
        assert.match(sql, /r.deleted_at IS NULL/);
        return { rows: published && params[0] === ticket && params[1] === revision
          ? [{ content_type: 'image/png', image_data: publishedImage }] : [] };
      }
      if (sql.includes('AS admin_review')) {
        return { rows: [{ id: reportId, report_number: ticket, status, admin_review: published || null }] };
      }
      if (sql.includes('FROM report_status_history')) return { rows: [] };
      return { rows: [{ id: adminId, email: adminEmail, role: 'admin', is_active: true }] };
    },
  });
  const tracker = new URL(`/api/v1/public/reports/track/${ticket}`, url).href;
  const publicPhoto = `${tracker}/review-photo/${revision}`;
  const review = (decision) => fetch(reviewUrl, {
    method: 'PATCH',
    headers: { ...headers, 'Content-Type': 'application/json' },
    body: JSON.stringify({ status: decision, reason: 'Inspected the location again.' }),
  });
  assert.equal((await review('verified')).status, 400);
  hasEvidence = true;
  assert.equal((await fetch(publicPhoto)).status, 404);
  assert.equal((await (await fetch(tracker)).json()).data.admin_review, null);
  const rejected = await review('rejected');
  assert.equal(rejected.status, 200);
  assert.equal((await rejected.json()).data.rejection_reason, 'Inspected the location again.');
  assert.equal((await (await fetch(tracker)).json()).data.admin_review.decision, 'rejected');
  assert.deepEqual(Buffer.from(await (await fetch(publicPhoto)).arrayBuffer()), proof);
  stored.set('rejection_review', { content_type: 'image/png', image_data: image });
  assert.deepEqual(Buffer.from(await (await fetch(publicPhoto)).arrayBuffer()), proof);
  const verified = await review('verified');
  assert.equal(verified.status, 200);
  assert.equal((await verified.json()).data.status, 'verified');
  assert.equal((await (await fetch(tracker)).json()).data.admin_review.decision, 'verified');
  assert.deepEqual(Buffer.from(await (await fetch(publicPhoto)).arrayBuffer()), image);
  assert.deepEqual(history.map((row) => row.slice(1, 3)), [['rejected', 'rejected'], ['rejected', 'verified']]);
  assert.equal((await review('verified')).status, 409);
});
