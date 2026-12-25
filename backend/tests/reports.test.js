import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fixture, report, missing } from './helpers/fixture.js';
const f = fixture();
import { randomUUID } from 'node:crypto';
for (const [field, value] of [
  ['latitude', 91],
  ['longitude', -181],
  ['description', ''],
  ['address_description', ''],
  ['category_id', 'invalid'],
  ['bin_id', 'invalid'],
  ['photo_url', 'http://example.org'],
  ['category_id', missing],
])
  test('invalid ' + field + ' ' + value, () =>
    f.request('resident', '/reports', 400, 'POST', { ...report, [field]: value }),
  );
for (const filter of ['page=0', 'status=invalid', 'priority=invalid', 'reporter_id=bad'])
  test('invalid ' + filter, () => f.request('officer', '/reports?' + filter, 400));
for (const [id, status] of [
  ['bad', 400],
  [missing, 404],
])
  test('lookup ' + status, () => f.request('resident', '/reports/' + id, status));
test('report creation, pagination, detail and auditing', async () => {
  const item = await f.create();
  assert.ok(item.id);
  assert.equal((await f.request('resident', '/reports/' + item.id)).status, 'submitted');
  const page = await f.request(
    'officer',
    '/reports?status=submitted&priority=medium&reporter_id=' + f.resident.id,
  );
  assert.ok(JSON.stringify(page).includes(item.id));
  assert.equal(
    (await f.db.query('SELECT * FROM report_status_history WHERE report_id=$1', [item.id])).rows.length,
    1,
  );
});
for (const [from, to, expected] of [
  ['submitted', 'verified', 200],
  ['submitted', 'rejected', 200],
  ['verified', 'rejected', 200],
  ['assigned', 'in_progress', 200],
  ['submitted', 'in_progress', 409],
  ['resolved', 'verified', 409],
  ['submitted', 'resolved', 409],
  ['in_progress', 'resolved', 400],
  ['verified', 'resolved', 400],
  ['submitted', 'unknown', 400],
]) {
  test(from + ' -> ' + to, async () => {
    const {
      rows: [item],
    } = await f.db.query(
      "INSERT INTO waste_reports(report_number,reporter_id,latitude,longitude,address_description,description,status) VALUES ($1,$2,0,0,'street','test',$3) RETURNING id",
      [randomUUID(), f.resident.id, from],
    );
    await f.request('officer', '/reports/' + item.id + '/status', expected, 'PATCH', {
      status: to,
      reason: 'review',
    });
    const history = await f.db.query('SELECT new_status FROM report_status_history WHERE report_id=$1', [
      item.id,
    ]);
    assert.deepEqual(history.rows, expected === 200 ? [{ new_status: to }] : []);
  });
}
test('soft deletion hides report', async () => {
  const {
    rows: [item],
  } = await f.db.query('UPDATE waste_reports SET deleted_at=now() RETURNING id');
  await f.request('officer', '/reports/' + item.id, 404);
});

test('rejection review requires a new photo and publishes the decision', async () => {
  const item = await f.create({ latitude: 26 });
  const path = '/reports/' + item.id;
  await f.request('officer', path + '/status', 200, 'PATCH', {
    status: 'rejected',
    reason: 'Review needed',
  });
  const decision = { status: 'verified', reason: 'Confirmed onsite' };
  await f.request('officer', path + '/review', 400, 'PATCH', decision);
  await f.request('officer', path + '/review-photo', 204, 'PUT', Buffer.from('89504e470d0a1a0a', 'hex'));
  await f.request('officer', path + '/review', 200, 'PATCH', decision);
  assert.equal(
    (await f.db.query('SELECT decision FROM published_report_reviews WHERE report_id=$1', [item.id]))
      .rows[0].decision,
    'verified',
  );
});
