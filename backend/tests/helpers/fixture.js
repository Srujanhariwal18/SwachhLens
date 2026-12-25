import { before, after } from 'node:test';
import { once } from 'node:events';
import { randomBytes, randomUUID } from 'node:crypto';
import assert from 'node:assert/strict';
import { setupDb } from './db.js';
import { hashToken } from '../../src/middlewares/auth.js';
import app from '../../src/app.js';
export const report = {
  latitude: 12,
  longitude: 77,
  address_description: 'Market',
  description: 'Mixed refuse',
};
export const missing = randomUUID();
export function fixture() {
  const f = {},
    tokens = {};
  let server;
  before(async () => {
    process.env.ADMIN_EMAIL = 'officer@example.org';
    delete process.env.CLERK_SECRET_KEY;
    delete process.env.CLERK_PUBLISHABLE_KEY;
    const db = (f.db = await setupDb());
    for (const name of ['officer', 'resident', 'worker', 'inactive']) {
      const token = (tokens[name] = randomBytes(32).toString('hex'));
      const {
        rows: [user],
      } = await db.query(
        'INSERT INTO profiles(full_name,email,role,field_worker,is_active) VALUES ($1,$2,$3,$4,$5) RETURNING *',
        [
          name,
          name + '@example.org',
          name === 'officer' ? 'admin' : 'citizen',
          name === 'worker',
          name !== 'inactive',
        ],
      );
      f[name] = user;
      await db.query('INSERT INTO auth_sessions(profile_id,token_hash) VALUES ($1,$2)', [
        user.id,
        hashToken(token),
      ]);
    }
    server = app.listen(0, '127.0.0.1');
    await once(server, 'listening');
  });
  after(async () => {
    server?.close();
    await f.db?.close();
  });
  f.request = async (who, path, status = 200, method = 'GET', body) => {
    const headers = who ? { authorization: 'Bearer ' + tokens[who] } : {};
    const binary = Buffer.isBuffer(body);
    if (body) headers['content-type'] = binary ? 'image/png' : 'application/json';
    const res = await fetch('http://127.0.0.1:' + server.address().port + '/api/v1' + path, {
      headers,
      method,
      body: binary ? body : JSON.stringify(body),
    });
    const text = await res.text();
    assert.equal(res.status, status, method + ' ' + path + ' ' + res.status + ' ' + text.slice(0, 200));
    return res.headers.get('content-type')?.includes('json') ? JSON.parse(text).data : text;
  };
  f.create = (extra = {}) => f.request('resident', '/reports', 201, 'POST', { ...report, ...extra });
  return f;
}
