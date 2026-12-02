import assert from 'node:assert/strict';
import { generateKeyPairSync, sign } from 'node:crypto';
import { once } from 'node:events';
import { test } from 'node:test';
import app from '../src/app.js';
import { setPool } from '../src/config/database.js';

test('Clerk signs in citizens and only links the verified, preconfigured admin', async t => {
  const origin = 'http://localhost:5173';
  process.env.CLERK_SECRET_KEY = 'sk_test_fixture';
  process.env.CLERK_PUBLISHABLE_KEY = 'pk_test_fixture';
  process.env.CLERK_AUTHORIZED_PARTIES = origin;
  process.env.ADMIN_EMAIL = 'admin@example.test';
  const { publicKey, privateKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
  const jwk = { ...publicKey.export({ format: 'jwk' }), alg: 'RS256', use: 'sig', kid: 'fixture-key' };
  const profiles = new Map();
  let userReads = 0;
  let adminEmail = process.env.ADMIN_EMAIL;
  let adminVerified = false;
  const admin = { id: 'existing-admin', email: adminEmail, full_name: 'Admin', role: 'admin', is_active: true };

  setPool({
    async query(sql, params) {
      if (sql.includes('WHERE clerk_user_id = $1')) {
        const profile = profiles.get(params[0]);
        return { rows: profile ? [profile] : [] };
      }
      if (sql.includes('UPDATE profiles SET clerk_user_id')) {
        assert.match(sql, /role = 'admin' AND is_active/);
        assert.equal(params[1], admin.email);
        profiles.set(params[0], admin);
        return { rows: [admin] };
      }
      assert.match(sql, /VALUES \(\$1, \$2, \$3, 'citizen'\)/);
      const [subject, email, fullName] = params;
      const profile = { id: 'fixture-profile', email, full_name: fullName, role: 'citizen', is_active: true };
      profiles.set(subject, profile);
      return { rows: [profile] };
    },
  });

  const fetchHttp = globalThis.fetch;
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    const address = new URL(url);
    if (address.hostname !== 'api.clerk.com') return fetchHttp(url, options);
    if (address.pathname === '/v1/jwks') return Response.json({ keys: [jwk] });
    userReads++;
    const subject = address.pathname.split('/').at(-1);
    assert.ok(['user_fixture', 'user_admin_fixture'].includes(subject), address.pathname);
    return Response.json({
      object: 'user',
      id: subject,
      first_name: 'Fixture',
      last_name: 'Citizen',
      primary_email_address_id: 'email_fixture',
      email_addresses: [{
        id: 'email_fixture',
        email_address: subject === 'user_fixture' ? 'citizen@example.test' : adminEmail,
        verification: { status: subject === 'user_fixture' || adminVerified ? 'verified' : 'unverified' },
        linked_to: [],
      }],
    });
  });

  const server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(async () => {
    setPool(null);
    await new Promise(resolve => server.close(resolve));
  });
  const base = `http://127.0.0.1:${server.address().port}/api/v1`;

  function request(path, overrides = {}) {
    const now = Math.floor(Date.now() / 1000);
    const encode = value => Buffer.from(JSON.stringify(value)).toString('base64url');
    const header = encode({ alg: 'RS256', typ: 'JWT', kid: jwk.kid });
    const payload = encode({
      sub: 'user_fixture', sid: 'sess_fixture', iss: 'https://fixture.clerk.accounts.dev',
      azp: origin, iat: now - 1, nbf: now - 1, exp: now + 60, ...overrides,
    });
    const content = `${header}.${payload}`;
    const signature = sign('sha256', Buffer.from(content), privateKey).toString('base64url');
    return fetch(base + path, { headers: { Authorization: `Bearer ${content}.${signature}` } });
  }

  assert.equal((await request('/auth/me', { azp: 'https://untrusted.example.test' })).status, 401);
  assert.equal((await request('/auth/me', { sts: 'pending' })).status, 401);
  assert.equal((await request('/admin/users')).status, 401);
  assert.equal(userReads, 0);

  const response = await request('/auth/me');
  assert.equal(response.status, 200);
  assert.equal((await response.json()).data.role, 'citizen');
  assert.equal((await request('/auth/me')).status, 200);
  assert.equal((await request('/admin/users')).status, 403);
  assert.equal(userReads, 1);

  const adminClaims = { sub: 'user_admin_fixture' };
  assert.equal((await request('/auth/me', adminClaims)).status, 403);
  assert.equal(profiles.size, 1);

  adminVerified = true;
  const adminResult = await request('/auth/me', adminClaims);
  assert.equal(adminResult.status, 200);
  assert.equal((await adminResult.json()).data.id, admin.id);
  assert.equal((await request('/auth/me', adminClaims)).status, 200);
  assert.equal((await request('/admin/does-not-exist')).status, 403);
  assert.equal((await request('/admin/does-not-exist', adminClaims)).status, 404);

  adminEmail = 'different@example.test';
  assert.equal((await request('/auth/me', adminClaims)).status, 403);
  assert.equal((await request('/admin/does-not-exist', adminClaims)).status, 403);
  const oldSession = await fetch(base + '/auth/me', { headers: { Authorization: `Bearer ${'a'.repeat(64)}` } });
  assert.equal(oldSession.status, 401);
  assert.equal((await fetch(base + '/auth/sign-in', { method: 'POST' })).status, 403);

  process.env.CLERK_SECRET_KEY = '   ';
  const missingSecret = await request('/auth/me');
  assert.equal(missingSecret.status, 503);
  assert.match((await missingSecret.json()).message, /CLERK_SECRET_KEY/);

  process.env.CLERK_SECRET_KEY = 'sk_test_fixture';
  process.env.CLERK_AUTHORIZED_PARTIES = '   ';
  process.env.FRONTEND_ORIGINS = origin;
  assert.equal((await request('/auth/me')).status, 200);
});
