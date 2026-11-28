import { test, describe, before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import app from '../src/app.js';
import { setPool, closePool } from '../src/config/database.js';

let server;
let baseUrl;

before(async () => {
  server = app.listen(0);
  await new Promise((resolve) => server.once('listening', resolve));
  const address = server.address();
  baseUrl = `http://127.0.0.1:${address.port}`;
});

after(async () => {
  await closePool();
  await new Promise((resolve, reject) => {
    server.close((err) => (err ? reject(err) : resolve()));
  });
});

beforeEach(async () => {
  await closePool();
});

const sampleDriverId = '11111111-1111-1111-1111-111111111111';
const sampleCitizenId = '22222222-2222-2222-2222-222222222222';
const sampleVehicleId = '33333333-3333-3333-3333-333333333333';

describe('Vehicle Live GPS Telemetry API', () => {
  test('POST /api/v1/vehicles/:id/location rejects citizen with 403', async () => {
    const res = await fetch(`${baseUrl}/api/v1/vehicles/${sampleVehicleId}/location`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${sampleCitizenId}`,
        'x-test-role': 'citizen',
      },
      body: JSON.stringify({ latitude: 12.9716, longitude: 77.5946 }),
    });

    assert.equal(res.status, 403);
  });

  test('POST /api/v1/vehicles/:id/location rejects invalid coordinates with 400', async () => {
    const res = await fetch(`${baseUrl}/api/v1/vehicles/${sampleVehicleId}/location`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${sampleDriverId}`,
        'x-test-role': 'driver',
      },
      body: JSON.stringify({ latitude: 95.0, longitude: 77.5946 }),
    });

    assert.equal(res.status, 400);
    const body = await res.json();
    assert.match(body.message, /latitude/i);
  });

  test('POST /api/v1/vehicles/:id/location updates coordinates and logs telemetry', async () => {
    const queries = [];
    const mockClient = {
      async query(text, params) {
        queries.push({ text, params });
        if (text === 'BEGIN' || text === 'COMMIT') return { rows: [] };
        if (text.includes('SELECT id, vehicle_number, status FROM collection_vehicles')) {
          return { rows: [{ id: sampleVehicleId, vehicle_number: 'KA-01-EA-1234', status: 'active' }] };
        }
        if (text.includes('UPDATE collection_vehicles')) {
          return {
            rows: [
              {
                id: sampleVehicleId,
                vehicle_number: 'KA-01-EA-1234',
                current_latitude: '12.9716000',
                current_longitude: '77.5946000',
                last_gps_at: new Date().toISOString(),
              },
            ],
          };
        }
        if (text.includes('INSERT INTO vehicle_locations')) {
          return { rows: [] };
        }
        return { rows: [] };
      },
      release() {},
    };

    setPool({
      end: async () => {},
      connect: async () => mockClient,
    });

    const res = await fetch(`${baseUrl}/api/v1/vehicles/${sampleVehicleId}/location`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${sampleDriverId}`,
        'x-test-role': 'driver',
      },
      body: JSON.stringify({
        latitude: 12.9716,
        longitude: 77.5946,
        speed_kmh: 32.5,
        heading: 180,
      }),
    });

    assert.equal(res.status, 200);
    const body = await res.json();
    assert.equal(body.status, 'success');
    assert.equal(body.data.current_latitude, '12.9716000');
  });

  test('GET /api/v1/vehicles/locations returns active vehicle locations', async () => {
    setPool({
      end: async () => {},
      async query(text) {
        if (text.includes('SELECT') && text.includes('FROM collection_vehicles')) {
          return {
            rows: [
              {
                id: sampleVehicleId,
                vehicle_number: 'KA-01-EA-1234',
                vehicle_type: 'compactor',
                current_latitude: '12.9716000',
                current_longitude: '77.5946000',
                last_gps_at: new Date().toISOString(),
              },
            ],
          };
        }
        return { rows: [] };
      },
    });

    const res = await fetch(`${baseUrl}/api/v1/vehicles/locations`, {
      headers: {
        Authorization: `Bearer ${sampleDriverId}`,
        'x-test-role': 'driver',
      },
    });

    assert.equal(res.status, 200);
    const body = await res.json();
    assert.equal(body.data.length, 1);
    assert.equal(body.data[0].vehicle_number, 'KA-01-EA-1234');
  });
});
