import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createServer } from 'vite';

test('the public reports client sends the cleanup filters and keeps the API total', async t => {
  globalThis.window = { location: { pathname: '/' } };
  const sessionStorage = Object.getOwnPropertyDescriptor(globalThis, 'sessionStorage');
  Object.defineProperty(globalThis, 'sessionStorage', {
    configurable: true,
    value: { getItem: () => null },
  });
  t.after(() => {
    delete globalThis.window;
    if (sessionStorage) Object.defineProperty(globalThis, 'sessionStorage', sessionStorage);
    else delete globalThis.sessionStorage;
  });

  const vite = await createServer({
    server: { middlewareMode: true, watch: null, ws: false },
  });
  t.after(() => vite.close());
  const { getPublicReportsFeed } = await vite.ssrLoadModule('/src/lib/api/index.ts');
  const reports = ['ticket-1', 'ticket-2', 'ticket-3'].map(id => ({ id, status: 'resolved' }));

  const request = t.mock.method(globalThis, 'fetch', async (input) => {
    const url = new URL(input, 'http://localhost');
    assert.equal(url.pathname, '/api/v1/public/reports');
    assert.deepEqual(Object.fromEntries(url.searchParams), {
      status: 'resolved',
      sort: 'resolved_at',
      limit: '3',
    });
    return Response.json({
      status: 'success',
      data: reports,
      pagination: { page: 1, limit: 3, total: 12, totalPages: 4 },
    });
  });

  const result = await getPublicReportsFeed({ status: 'resolved', sort: 'resolved_at', limit: 3 });
  assert.deepEqual(result.items, reports);
  assert.deepEqual(result.pagination, { page: 1, limit: 3, total: 12, total_pages: 4 });
  assert.equal(request.mock.callCount(), 1);
});
