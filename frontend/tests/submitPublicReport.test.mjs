import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createServer } from 'vite';

test('submitPublicReport extracts report_number from apiClient unwrapped payload', async t => {
  const vite = await createServer({
    server: { middlewareMode: true, watch: null, ws: false },
  });
  t.after(() => vite.close());
  const { submitPublicReport } = await vite.ssrLoadModule('/src/lib/api/index.ts');
  const ticket = 'REP-20261226-ABCD1234';
  const created = { id: 'rep-1', report_number: ticket, status: 'submitted' };

  t.mock.method(globalThis, 'fetch', async () =>
    Response.json({
      status: 'success',
      data: created,
      ticket_number: ticket,
      tracking_url: `/track/${ticket}`,
    }, { status: 201 })
  );

  const result = await submitPublicReport({
    latitude: 12.9716,
    longitude: 77.5946,
    address_description: 'MG Road',
    description: 'Waste overflow',
  });

  assert.deepEqual(result.report, created);
  assert.equal(result.ticket_number, ticket);
  assert.equal(result.tracking_url, `/track/${ticket}`);
});
