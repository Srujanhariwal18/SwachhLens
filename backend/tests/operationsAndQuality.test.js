import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fixture, report, missing } from './helpers/fixture.js';
const f = fixture();
const file = { file_name: 'a.png', file_type: 'image/png', file_size: 100 };
for (const [field, value, status] of [
  ['file_type', 'text/plain', 400],
  ['file_size', 6 * 1024 * 1024, 400],
  ['folder', 'evidence', 403],
  ['folder', 'other', 400],
])
  test('reject upload ' + value, () =>
    f.request('resident', '/uploads/presigned-url', status, 'POST', { ...file, [field]: value }),
  );
test('isolated signed upload', async () => {
  const out = await f.request('resident', '/uploads/presigned-url', 200, 'POST', file);
  assert.ok(out.path.includes(f.resident.id));
  assert.ok(out.upload_url.includes('token='));
});
test('refresh marker changes without disclosing rows', async () => {
  const signal = async () => (await f.db.query('SELECT * FROM refresh_signal')).rows[0];
  const before = await signal();
  await f.create();
  const after = await signal();
  assert.deepEqual(Object.keys(after), ['id', 'revision']);
  assert.notEqual(before.revision, after.revision);
});

test('anon can read refresh revisions without private data', async () => {
  await f.db.exec('SET ROLE anon');
  try {
    assert.equal((await f.db.query('SELECT * FROM refresh_signal')).rows.length, 1);
    await assert.rejects(f.db.query('SELECT * FROM delivery_queue'), /permission denied/);
    await assert.rejects(f.db.query('SELECT * FROM push_subscriptions'), /permission denied/);
  } finally {
    await f.db.exec('RESET ROLE');
  }
});
test('expired GPS and alerts are detected only once', async () => {
  const { detectStaleGps } = await import('../src/jobs/sla.js');
  await f.db.exec(
    "INSERT INTO collection_vehicles (vehicle_number,vehicle_type,status) VALUES ('TEST-STALE','compactor','on_route')",
  );
  assert.equal((await detectStaleGps()).alerted, 1);
  assert.equal((await detectStaleGps()).alerted, 0);
});
