import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fixture, report, missing } from './helpers/fixture.js';
const f = fixture();
test('admin lists users and changes active status', async () => {
  const r = f.request;
  await r('officer', '/admin/users');
  const path = '/admin/users/' + f.worker.id + '/status';
  await r('officer', path, 200, 'PATCH', { is_active: false });
  await r('worker', '/reports', 403);
  await r('officer', path, 200, 'PATCH', { is_active: true });
  await r('worker', '/reports');
  await r('officer', '/admin/audit/actions');
});
for (const [field, body] of [
  ['role', { role: 'citizen' }],
  ['status', { is_active: false }],
])
  test('prevent self ' + field, () =>
    f.request('officer', '/admin/users/' + f.officer.id + '/' + field, 400, 'PATCH', body),
  );
test('category creation and update', async () => {
  const body = { name: 'Food', code: 'FOOD', name_kn: 'ಆಹಾರ' };
  const item = await f.request('officer', '/admin/categories', 201, 'POST', body);
  await f.request('officer', '/admin/categories/' + item.id, 200, 'PATCH', { name: 'Organic food' });
  await f.request('officer', '/admin/categories', 409, 'POST', body);
});
test('enable worker', async () => {
  await f.request('officer', '/reports/field/workers', 200, 'POST', {
    email: f.resident.email,
    enabled: true,
  });
  assert.ok((await f.request('resident', '/reports/field/mine')).enabled);
});
