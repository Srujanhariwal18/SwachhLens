import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fixture, report, missing } from '../helpers/fixture.js';
const f = fixture();
import { processSlaBreaches } from '../../src/jobs/sla.js';
test('authenticated report to verified cleanup, attendance, review, feedback and reopening', async () => {
  const { request: r } = f;
  const item = await f.create(),
    path = '/reports/' + item.id,
    field = '/reports/field/' + item.id;
  await r('officer', path + '/status', 200, 'PATCH', { status: 'verified' });
  await r('officer', field + '/assign', 200, 'POST', { worker_id: f.worker.id });
  assert.equal((await r('worker', '/reports/field/mine')).tasks[0].id, item.id);
  await r('resident', field + '/start', 403, 'POST');
  await r('worker', field + '/start', 200, 'POST');
  await r('worker', field + '/check-in', 400, 'POST', { ...report, latitude: 14, accuracy: 5 });
  await r('worker', field + '/check-in', 200, 'POST', { ...report, accuracy: 5 });
  await r('worker', field + '/weight', 200, 'PUT', { weight_collected_kg: 3.25 });
  const evidence = path + '/cleanup-photo?lat=12&lng=77&accuracy=5';
  const image = Buffer.from('89504e470d0a1a0a', 'hex');
  await r('resident', evidence, 403, 'PUT', image);
  await r('worker', evidence, 204, 'PUT', image);
  const proof = (await r('officer', field)).proof_version;
  const tracker = '/public/reports/track/' + item.report_number;
  const pending = await r(null, tracker);
  assert.equal(pending.proof_photo_url, null);
  assert.equal(pending.history[0].changed_by_role, 'Citizen');
  assert.ok(pending.history.every((entry) => !('changed_by_name' in entry)));
  await r(null, tracker + '/cleanup-photo/' + proof, 404);
  assert.ok(proof);
  await r('officer', field + '/return', 200, 'POST', { proof_version: proof, reason: 'Try again' });
  await r('worker', evidence + '&kg=-1', 400, 'PUT', image);
  await r('worker', evidence + '&kg=6.75', 204, 'PUT', image);
  await r('officer', path + '/status', 400, 'PATCH', { status: 'resolved', proof_version: proof });
  await r('officer', path + '/status', 200, 'PATCH', {
    status: 'resolved',
    proof_version: (await r('officer', field)).proof_version,
  });
  const stats = await r('officer', '/analytics/performance');
  assert.equal(stats.total_collections_approved, 1);
  assert.equal(stats.collected_kg, 6.75);
  const approved = await r(null, tracker);
  assert.ok(approved.proof_photo_url.startsWith(tracker + '/cleanup-photo/'));
  await r(null, tracker + '/cleanup-photo/' + proof, 404);
  await r(null, approved.proof_photo_url);
  const feed = await r(null, '/public/reports');
  assert.equal(feed.find((row) => row.id === item.id).proof_photo_url, approved.proof_photo_url);
  await r('resident', path + '/feedback', 201, 'POST', { rating: 5 });
  await r('resident', path + '/reopen', 200, 'POST', { reason: 'Waste has returned' });
  await r(null, approved.proof_photo_url, 404);
  assert.equal((await r(null, tracker)).proof_photo_url, null);
  assert.equal((await f.db.query('SELECT count(*)::int AS n FROM worker_attendance')).rows[0].n, 1);
});
test('SLA breach escalates exactly once', async () => {
  await f.create({ latitude: 15 });
  await f.db.exec(
    "UPDATE waste_reports SET sla_deadline=now()-interval '1 day' WHERE status<>'resolved'",
  );
  assert.ok((await processSlaBreaches()).escalated > 0);
  assert.equal((await processSlaBreaches()).escalated, 0);
});
test('full bin telemetry', async () => {
  const bin = await f.request('officer', '/bins', 201, 'POST', { ...report, bin_code: 'A01' });
  await f.request('officer', '/bins/' + bin.id + '/fill-level', 200, 'POST', {
    fill_level_percentage: 95,
  });
  assert.equal((await f.request(null, '/bins/' + bin.id)).status, 'full');
});
