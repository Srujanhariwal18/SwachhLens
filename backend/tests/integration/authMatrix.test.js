import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fixture, report, missing } from '../helpers/fixture.js';
const f = fixture();
for (const path of ['/categories', '/public/stats', '/public/reports', '/bins'])
  test('open ' + path, () => f.request(null, path));
for (const path of [
  '/notifications',
  '/vehicles',
  '/admin/users',
  '/reports',
  '/reports/field/mine',
  '/analytics/overview',
])
  test('session required ' + path, () => f.request(null, path, 401));
for (const path of [
  '/admin/users',
  '/analytics/overview',
  '/reports/export/csv',
  '/vehicles/locations',
  '/reports/field/workers',
])
  test('citizen denied ' + path, () => f.request('resident', path, 403));
test('inactive user blocked', () => f.request('inactive', '/reports', 403));
for (const path of ['/wards', '/admin/wards', '/analytics/ward-cleanliness'])
  test('retired ' + path, () => f.request('officer', path, 404));
test('no obsolete columns', async () =>
  assert.deepEqual(
    (
      await f.db.query(
        "SELECT table_name FROM information_schema.columns WHERE table_schema='public' AND column_name='ward_id'",
      )
    ).rows,
    [],
  ));
