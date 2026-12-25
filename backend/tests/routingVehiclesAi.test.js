import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fixture, report, missing } from './helpers/fixture.js';
const f = fixture();
test('vehicle registration, optional capacity and telemetry', async () => {
  const r = f.request;
  const v = await r('officer', '/vehicles', 201, 'POST', {
    vehicle_type: 'mini_truck',
    vehicle_number: 'T-1',
    capacity_kg: 150,
  });
  const p = '/vehicles/' + v.id;
  assert.equal(+v.capacity_kg, 150);
  await r('officer', p, 400, 'PATCH', { capacity_kg: -1 });
  await r('officer', p, 200, 'PATCH', { capacity_kg: 120 });
  await r('resident', p + '/location', 403, 'POST', report);
  await r('officer', p + '/location', 400, 'POST', { latitude: 91, longitude: 0 });
  await r('officer', p + '/location', 200, 'POST', report);
  await r('worker', p + '/location', 403, 'POST', report);
  await r('officer', p + '/driver', 200, 'PATCH', { driver_id: f.worker.id });
  await r('worker', p + '/location', 200, 'POST', report);
  const item = await f.create();
  await r('officer', '/reports/' + item.id + '/status', 200, 'PATCH', { status: 'verified' });
  await r('officer', '/reports/field/' + item.id + '/assign', 200, 'POST', { worker_id: f.worker.id });
  const breach = await r('officer', p + '/geofence-check', 200, 'POST', { ...report, latitude: 13 });
  assert.equal(breach.within_geofence, false);
  assert.equal(+(await r('officer', p)).current_latitude, 12);
  await r('officer', '/vehicles/locations');
  await r('officer', p + '/history');
  await r('officer', p + '/geofence-check', 200, 'POST', report);
  assert.equal((await f.db.query('SELECT * FROM vehicle_locations')).rows.length, 2);
});
test('nearest stop first and correct distance', async () => {
  const result = await f.request('worker', '/routes/optimize', 200, 'POST', {
    start_location: { latitude: 0, longitude: 0 },
    waypoints: [3, 1, 2].map((longitude) => ({ latitude: 0, longitude })),
  });
  assert.deepEqual(
    result.waypoints.map((x) => x.longitude),
    [1, 2, 3],
  );
  assert.ok(Math.abs(result.total_distance_km - 333.6) < 0.1);
});
for (const stops of [[], [{}], [{ latitude: 91, longitude: 1 }], Array(101).fill(report)])
  test('reject invalid stops ' + JSON.stringify(stops).slice(0, 22), () =>
    f.request('resident', '/routes/optimize', 400, 'POST', { waypoints: stops }),
  );
for (const path of ['/routes/optimize', '/ai/classify-waste'])
  test('private ' + path, () => f.request(null, path, 401, 'POST'));
test('classifier rejects links', () =>
  f.request('worker', '/ai/classify-waste', 400, 'POST', { photo_url: 'food.jpg' }));
test('image bytes reach configured model and scores are ranked', async (t) => {
  const fetch = globalThis.fetch;
  process.env.WASTE_MODEL_URL = 'https://classifier.invalid';
  t.after(() => {
    delete process.env.WASTE_MODEL_URL;
  });
  const image = Buffer.from('89504e470d0a1a0a', 'hex');
  t.mock.method(globalThis, 'fetch', async (url, init) => {
    if (url !== process.env.WASTE_MODEL_URL) return fetch(url, init);
    assert.deepEqual(init.body, image);
    return Response.json([
      { label: 'paper', score: 0.1 },
      { label: 'glass', score: 0.9 },
    ]);
  });
  assert.equal((await f.request('worker', '/ai/classify-waste', 200, 'POST', image)).category, 'glass');
});

test('classification is explicit when no service is configured', async (t) => {
  const previous = process.env.WASTE_MODEL_URL;
  delete process.env.WASTE_MODEL_URL;
  t.after(() => {
    if (previous) process.env.WASTE_MODEL_URL = previous;
  });
  await f.request('worker', '/ai/classify-waste', 503, 'POST', Buffer.from('89504e470d0a1a0a', 'hex'));
});
test('disabled field workers lose vehicle reporting access', async () => {
  await f.request('officer', '/reports/field/workers', 200, 'POST', {
    email: f.resident.email,
    enabled: true,
  });
  const v = await f.request('officer', '/vehicles', 201, 'POST', {
    vehicle_number: 'T-2',
    vehicle_type: 'compactor',
  });
  await f.request('officer', '/vehicles/' + v.id + '/driver', 200, 'PATCH', {
    driver_id: f.resident.id,
  });
  await f.request('officer', '/reports/field/workers', 200, 'POST', {
    email: f.resident.email,
    enabled: false,
  });
  await f.request('resident', '/vehicles/' + v.id + '/location', 403, 'POST', report);
});
