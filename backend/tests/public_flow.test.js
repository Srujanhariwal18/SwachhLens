import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fixture, report, missing } from './helpers/fixture.js';
const f = fixture();
test('public submission, ticket privacy, tracking and feed', async () => {
  const r = f.request;
  const item = await r(null, '/public/reports', 201, 'POST', {
    ...report,
    reporter_email: 'private@example.org',
  });
  assert.ok(item.report_number);
  const tracked = await r(null, '/public/reports/track/' + item.report_number);
  assert.ok(JSON.stringify(tracked).includes(item.report_number));
  assert.ok(!JSON.stringify(tracked).includes('private@example.org'));
  await r(null, '/public/reports/track/' + item.id, 404);
  const feed = await r(null, '/public/reports?page=1');
  assert.ok(!JSON.stringify(feed).includes('private@example.org'));
});
for (const field of ['latitude', 'longitude', 'description', 'address_description'])
  test('public report needs ' + field, () =>
    f.request(null, '/public/reports', 400, 'POST', { ...report, [field]: null }),
  );
