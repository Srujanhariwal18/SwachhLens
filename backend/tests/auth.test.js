import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { scryptSync } from 'node:crypto';
import app from '../src/app.js';
import { setPool } from '../src/config/database.js';
import { hashToken } from '../src/middlewares/auth.js';

const profile = {
  id: 'f9d085e2-e6da-4491-8ec5-827fa05cc1ac',
  full_name: 'Test Citizen',
  email: 'citizen@example.test',
  role: 'citizen',
  is_active: true,
};
const password = 'test-password';
const passwordHash = `test-salt:${scryptSync(password, 'test-salt', 64).toString('hex')}`;
const sessions = new Set();
let server;
let url;

before(async () => {
  setPool({
    async query(sql, args) {
      if (sql.includes('FROM profiles WHERE LOWER(TRIM(email))')) {
        return { rows: args[0] === profile.email ? [{ ...profile, password_hash: passwordHash }] : [] };
      }
      if (sql.startsWith('INSERT INTO auth_sessions')) {
        sessions.add(args[0]);
        return { rows: [] };
      }
      if (sql.includes('FROM auth_sessions s')) return { rows: sessions.has(args[0]) ? [profile] : [] };
      if (sql.startsWith('DELETE FROM auth_sessions')) {
        sessions.delete(args[0]);
        return { rows: [] };
      }
      throw new Error('Unexpected query in auth test.');
    },
  });
  server = app.listen(0, '127.0.0.1');
  await new Promise(resolve => server.once('listening', resolve));
  url = `http://127.0.0.1:${server.address().port}/api/v1`;
});

after(async () => {
  setPool(null);
  await new Promise(resolve => server.close(resolve));
});

function signIn(value) {
  return fetch(`${url}/auth/sign-in`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: profile.email, password: value }),
  });
}

test('local sign-in verifies the password and issues a revocable session', async () => {
  assert.equal((await signIn('wrong-password')).status, 401);
  const response = await signIn(password);
  assert.equal(response.status, 200);
  const { data } = await response.json();
  assert.equal(data.user.password_hash, undefined);
  assert.ok(sessions.has(hashToken(data.token)));
  const headers = { Authorization: `Bearer ${data.token}` };
  assert.equal((await fetch(`${url}/auth/me`, { headers })).status, 200);
  assert.equal((await fetch(`${url}/admin/users`, { headers })).status, 403);
  assert.equal((await fetch(`${url}/auth/sign-out`, { method: 'POST', headers })).status, 200);
  assert.equal((await fetch(`${url}/auth/me`, { headers })).status, 401);
});

test('old profile IDs cannot be used as session tokens', async () => {
  const response = await fetch(`${url}/auth/me`, { headers: { Authorization: `Bearer ${profile.id}` } });
  assert.equal(response.status, 401);
});
