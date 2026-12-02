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
const admin = { ...profile, email: 'admin@example.test', role: 'admin' };
const sessions = new Set();
let server;
let url;

before(async () => {
  setPool({
    async query(sql, args) {
      if (sql.includes('FROM profiles WHERE LOWER(TRIM(email))')) {
        const account = [profile, admin].find(candidate => candidate.email === args[0]);
        return { rows: account ? [{ ...account, password_hash: passwordHash }] : [] };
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

function signIn(value, email = profile.email) {
  return fetch(`${url}/auth/sign-in`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password: value }),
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

test('local admin sign-in is limited to the configured address', async t => {
  const previous = process.env.ADMIN_EMAIL;
  t.after(() => {
    if (previous === undefined) delete process.env.ADMIN_EMAIL;
    else process.env.ADMIN_EMAIL = previous;
  });
  process.env.ADMIN_EMAIL = 'other@example.test';
  assert.equal((await signIn(password, admin.email)).status, 403);
  process.env.ADMIN_EMAIL = admin.email;
  const response = await signIn(password, admin.email);
  assert.equal(response.status, 200);
  assert.equal((await response.json()).data.user.role, 'admin');
});

test('retired workflows no longer expose API endpoints', async () => {
  for (const [method, path] of [
    ['POST', '/auth/forgot-password'],
    ['POST', '/ai/classify-waste'],
    ['POST', '/routes/optimize'],
    ['POST', '/assignments'],
    ['GET', '/verification/pending'],
  ]) {
    assert.equal((await fetch(url + path, { method })).status, 404, path);
  }
});

test('admin resolves an in-progress report without changing historical assignments or proof', async t => {
  const previous = process.env.ADMIN_EMAIL;
  process.env.ADMIN_EMAIL = admin.email;
  t.after(() => {
    if (previous === undefined) delete process.env.ADMIN_EMAIL;
    else process.env.ADMIN_EMAIL = previous;
  });
  const token = 'a'.repeat(64);
  const report = { id: profile.id, status: 'in_progress', deleted_at: null };
  const history = [];
  const client = {
    async query(sql, args) {
      const statement = sql.trim();
      if (['BEGIN', 'COMMIT', 'ROLLBACK'].includes(statement)) return { rows: [] };
      if (statement.startsWith('SELECT') && statement.includes('FROM waste_reports')) {
        return { rows: [report] };
      }
      if (statement.includes('FROM report_cleanup_photos')) return { rows: args[1]===report.id && args[2]===admin.id ? [{}] : [] };
      if (statement.startsWith('UPDATE waste_reports')) {
        assert.match(statement, /resolved_at = NOW\(\)/);
        assert.equal(args[2], 'in_progress');
        return { rows: [{ ...report, status: args[0], resolved_at: new Date().toISOString() }] };
      }
      if (statement.startsWith('INSERT INTO report_status_history')) {
        history.push(args);
        return { rows: [] };
      }
      throw new Error('Unexpected query while resolving report.');
    },
    release() {},
  };
  setPool({
    async connect() { return client; },
    async query(sql, args) {
      if (sql.includes('FROM auth_sessions s') && args[0] !== hashToken(token)) return { rows: [] };
      return { rows: [admin] };
    },
  });
  const approve = proof_version => fetch(`${url}/reports/${report.id}/status`, {
    method: 'PATCH',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ status: 'resolved', proof_version }),
  });
  assert.equal((await approve('stale')).status,400);
  const response = await approve(report.id);
  assert.equal(response.status, 200);
  assert.equal((await response.json()).data.status, 'resolved');
  assert.deepEqual(history[0].slice(0, 4), [report.id, 'in_progress', 'resolved', admin.id]);
});
