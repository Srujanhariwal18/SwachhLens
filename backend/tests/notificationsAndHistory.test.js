import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fixture, report, missing } from './helpers/fixture.js';
const f = fixture();
import { drainQueue } from '../src/services/delivery/index.js';
test('notification ownership, unread and mark-all', async () => {
  const r = f.request;
  const item = await f.create();
  const page = await r('officer', '/notifications');
  assert.equal(+page.unread_count, 1);
  const path = '/notifications/' + page.notifications[0].id + '/read';
  await r('resident', path, 404, 'PATCH');
  await r('officer', path, 200, 'PATCH');
  await r('officer', '/notifications/read-all', 200, 'PATCH');
  assert.equal(+(await r('officer', '/notifications/unread-count')).unread_count, 0);
  const history = await r('resident', '/reports/' + item.id + '/history');
  assert.match(JSON.stringify(history), /submitted/);
});
test('delivery triggered only after commit and only once on success', async (t) => {
  process.env.EMAIL_DELIVERY_ENABLED = 'true';
  t.after(() => {
    delete process.env.EMAIL_DELIVERY_ENABLED;
  });
  const jobs = [];
  const send = async (j) => jobs.push(j);
  await f.db.exec(
    "BEGIN; INSERT INTO notifications(recipient_id,title,message,type) SELECT id,'rollback','test','system' FROM profiles; ROLLBACK;",
  );
  await drainQueue(send);
  assert.equal(jobs.length, 0);
  await f.db.exec(
    "INSERT INTO notifications(recipient_id,title,message,type) SELECT id,'test','test','system' FROM profiles WHERE role='admin'",
  );
  await drainQueue(send);
  await drainQueue(send);
  assert.equal(jobs.length, 1);
  assert.equal(jobs[0].email, f.officer.email);
});
for (const [id, status] of [
  ['bad', 400],
  [missing, 404],
])
  test('history ' + status, () => f.request('resident', '/reports/' + id + '/history', status));
test('update language', async () =>
  assert.equal(
    (
      await f.request('resident', '/reports/me', 200, 'PATCH', {
        preferred_language: 'kn',
        full_name: 'User',
      })
    ).preferred_language,
    'kn',
  ));
test('invalid language', () =>
  f.request('resident', '/reports/me', 400, 'PATCH', { preferred_language: 'invalid' }));

test('malformed push endpoints return 400', () =>
  f.request('resident', '/notifications/push', 400, 'PUT', { endpoint: 'invalid', keys: {} }));
test('failed delivery keeps a retry lease', async (t) => {
  process.env.EMAIL_DELIVERY_ENABLED = 'true';
  t.after(() => {
    delete process.env.EMAIL_DELIVERY_ENABLED;
  });
  await f.db.exec(
    "INSERT INTO notifications(recipient_id,title,message,type) SELECT id,'retry','test','system' FROM profiles WHERE role='admin'",
  );
  await drainQueue(async () => {
    throw Error('offline');
  });
  const { rows } = await f.db.query(
    "SELECT attempts,available_at>now() AS leased FROM delivery_queue JOIN notifications ON notification_id=id WHERE title='retry' AND channel='email'",
  );
  assert.deepEqual(rows, [{ attempts: 1, leased: true }]);
});
