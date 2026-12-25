import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fixture, report, missing } from './helpers/fixture.js';
const f = fixture();
for (const path of ['overview', 'performance', 'hotspots'])
  test('analytics ' + path, async () => assert.ok(await f.request('officer', '/analytics/' + path)));
test('CSV neutralizes formula prefixes', async () => {
  await f.create({ address_description: '=SUM(1)', description: '=SUM(2)' });
  const csv = await f.request('officer', '/reports/export/csv');
  assert.match(csv, /'=SUM/);
});
