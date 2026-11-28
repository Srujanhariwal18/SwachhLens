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
let stored;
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
        stored = { content_type: params[1], image_data: params[2] };
        return { rowCount: 1 };
      }
      assert.match(sql, /LEFT JOIN report_cleanup_photos/);
      return { rows: [stored ?? {}] };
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
