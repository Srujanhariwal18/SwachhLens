import { test, before, after, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { createServer } from 'vite';
import { createElement as h } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
let MemoryRouter;
const loaded = new Set();

let vite, dom, ui, cache;
before(async () => {
  dom = new JSDOM('<!doctype html><body></body>', { url: 'http://localhost/' });
  for (const key of ['window', 'document', 'localStorage', 'navigator', 'HTMLElement', 'Node']) {
    Object.defineProperty(globalThis, key, { value: dom.window[key], configurable: true });
  }
  ({ MemoryRouter } = await import('react-router-dom'));
  ui = await import('@testing-library/react');
  process.env.VITE_CLERK_PUBLISHABLE_KEY = 'pk_test_fixture';
  vite = await createServer({
    ssr: { noExternal: ['@clerk/react', '@huggingface/transformers'] },
    optimizeDeps: { noDiscovery: true, include: [] },
    server: { middlewareMode: true, watch: null, ws: false },
    plugins: [
      {
        name: 'test-session',
        enforce: 'pre',
        resolveId(id) {
          if (
            id.endsWith('/AuthProvider') ||
            id === '@clerk/react' ||
            id === '@huggingface/transformers'
          )
            return '\0' + id;
        },
        load(id) {
          if (id.endsWith('/HeroCity3D.tsx')) {
            loaded.add('city');
            return 'export const HeroCity3D = () => "Interactive city loaded";';
          }
          if (id.endsWith('@huggingface/transformers')) {
            loaded.add('ai');
            return 'export const env = {}, pipeline = async () => async () => [{score: 1, label: "Clean site"}];';
          }
          if (id === '\0@clerk/react')
            return `
          import {createElement} from 'react';
          export const ClerkLoaded = props => props.children, ClerkLoading = () => null,
            ClerkFailed = () => null, SignIn = () => null, useAuth = () => ({isLoaded:true});
          export const SignUp = props => createElement('div',null,props.forceRedirectUrl);
        `;
          if (id.startsWith('\0') && id.endsWith('/AuthProvider'))
            return 'export const useAuth = () => globalThis.testSession';
        },
      },
    ],
  });
});
afterEach(() => {
  ui.cleanup();
  cache?.clear();
  globalThis.testSession = {};
});
after(async () => {
  await vite?.close();
  dom.window.close();
});
function mount(Component, props) {
  cache = new QueryClient({
    defaultOptions: {
      queries: { retry: false, gcTime: Infinity },
      mutations: { gcTime: Infinity },
    },
  });
  return ui.render(h(QueryClientProvider, { client: cache }, h(Component, props)));
}
const success = (data) => Response.json({ status: 'success', data });

test('registration hands a citizen sign-up to the session bridge', async () => {
  globalThis.testSession = {};
  const { ClerkAuthPage } = await vite.ssrLoadModule('/src/features/auth/ClerkAuthPage.tsx');
  const page = ui.render(
    h(
      MemoryRouter,
      { future: { v7_startTransition: true, v7_relativeSplatPath: true } },
      h(ClerkAuthPage, { mode: 'sign-up' }),
    ),
  );
  page.getByText('Create citizen account');
  page.getByText('/auth/session');
});

test('officer verifies then assigns a worker', async (t) => {
  const { updateReportStatus } = await vite.ssrLoadModule('/src/lib/api/index.ts');
  const { OfficerReview } = await vite.ssrLoadModule('/src/features/admin/FieldWork.tsx');
  const writes = [];
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    if (options.method) writes.push([url, options.method, JSON.parse(options.body)]);
    return success(
      url.endsWith('/workers') ? [{ id: 'w', full_name: 'Worker' }] : { status: 'verified' },
    );
  });
  await updateReportStatus('r', 'verified');
  const page = mount(OfficerReview, { id: 'r', close: () => {} });
  await page.findByText(/Worker ·/);
  ui.fireEvent.change(page.getByLabelText('Assign worker'), { target: { value: 'w' } });
  ui.fireEvent.click(page.getByText('Assign task'));
  await ui.waitFor(() => assert.equal(writes.length, 2));
  assert.deepEqual(writes, [
    ['/api/v1/reports/r/status', 'PATCH', { status: 'verified' }],
    ['/api/v1/reports/field/r/assign', 'POST', { worker_id: 'w' }],
  ]);
});

test('camera denial leaves the worker able to retry', async () => {
  navigator.mediaDevices = {
    getUserMedia: async () => {
      throw Error('Camera permission denied');
    },
  };
  const { LiveCamera } = await vite.ssrLoadModule('/src/shared/LiveCamera.tsx');
  const page = mount(LiveCamera, { onCapture: assert.fail });
  ui.fireEvent.click(page.getByText('Open live camera'));
  await page.findByText('Camera permission denied');
  assert.equal(page.getByText('Open live camera').disabled, false);
});

test('weight and accurate GPS are required before one photo submission', async (t) => {
  const { CleanupPhotoCard } = await vite.ssrLoadModule('/src/features/admin/CleanupPhotoCard.tsx');
  const requests = [];
  t.mock.method(globalThis, 'fetch', async (url, opts) => {
    requests.push([url, opts]);
    return new Response(null, { status: 204 });
  });
  navigator.mediaDevices = { getUserMedia: async () => ({ getTracks: () => [] }) };
  const page = mount(CleanupPhotoCard, { worker: true, reportId: 'r' });
  const video = page.getByLabelText('Live cleanup camera');
  Object.defineProperties(video, { videoWidth: { value: 640 }, videoHeight: { value: 480 } });
  video.play = async () => {};
  window.HTMLCanvasElement.prototype.getContext = () => ({ drawImage() {} });
  window.HTMLCanvasElement.prototype.toBlob = (fn) => fn(new Blob(['image']));
  ui.fireEvent.click(page.getByText('Open live camera'));
  ui.fireEvent.click(await page.findByText('Capture photo'));
  const save = () => ui.fireEvent.click(page.getByText('Save photo'));
  save();
  await page.findByText(/Enter the collected weight/);
  ui.fireEvent.change(page.getByLabelText('Collected weight (kg)'), { target: { value: '3.25' } });
  navigator.geolocation = { getCurrentPosition: (_, fail) => fail({ code: 1 }) };
  save();
  await page.findByText(/Location permission denied/);
  let accuracy = 1900;
  navigator.geolocation.getCurrentPosition = (ok) =>
    ok({ coords: { latitude: 12, longitude: 77, accuracy } });
  save();
  await page.findByText(/GPS accuracy must/);
  assert.equal(requests.length, 0);
  accuracy = 50;
  save();
  await page.findByText('Photo saved.');
  assert.equal(requests.length, 1);
  assert.equal(requests[0][0], '/api/v1/reports/r/cleanup-photo?lat=12&lng=77&accuracy=50&kg=3.25');
  assert.equal(requests[0][1].body.type, 'image/jpeg');
});

test('tracker resolves proof URLs and the reporter can reopen the report', async (t) => {
  globalThis.testSession = { user: { id: 'mine' }, role: 'citizen' };
  const { trackPublicReport } = await vite.ssrLoadModule('/src/lib/api/index.ts');
  const { ReopenReport } = await vite.ssrLoadModule('/src/features/public/ReopenReport.tsx');
  const proof = '/public/reports/track/REP/cleanup-photo/version';
  const writes = [];
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    if (options.method) writes.push([url, JSON.parse(options.body)]);
    return success({ reporter_id: 'mine', status: 'resolved', proof_photo_url: proof });
  });
  assert.equal((await trackPublicReport('REP')).proof_photo_url, '/api/v1' + proof);
  const page = mount(ReopenReport, { id: 'r' });
  ui.fireEvent.change(await page.findByLabelText('Reason for reopening (public)'), {
    target: { value: ' Waste returned ' },
  });
  ui.fireEvent.click(page.getByText('Reopen report'));
  await ui.waitFor(() =>
    assert.deepEqual(writes, [['/api/v1/reports/r/reopen', { reason: 'Waste returned' }]]),
  );
});

test('mobile visitors can use the landing page without starting the 3D scene', async (t) => {
  window.matchMedia = () => ({ matches: true });
  t.mock.method(globalThis, 'fetch', async () => success([]));
  const { LandingPage } = await vite.ssrLoadModule('/src/features/landing/LandingPage.tsx');
  const page = mount(MemoryRouter, {
    future: { v7_startTransition: true, v7_relativeSplatPath: true },
    children: h(LandingPage),
  });
  page.getByText('Load interactive 3D city');
  assert.equal(page.container.querySelector('canvas'), null);
  assert.equal(loaded.has('city'), false);
  ui.fireEvent.click(page.getByText('Load interactive 3D city'));
  await page.findByText('Interactive city loaded');
  assert.equal(loaded.has('city'), true);
});

test('AI code loads only when a photo analysis is requested', async () => {
  const { PhotoAdvice } = await vite.ssrLoadModule('/src/shared/PhotoAdvice.tsx');
  const page = mount(PhotoAdvice, { source: 'blob:test', labels: ['Clean site'] });
  assert.equal(loaded.has('ai'), false);
  ui.fireEvent.click(page.getByText('Check photo with AI'));
  await page.findByText('Clean site');
  assert.equal(loaded.has('ai'), true);
});

test('citizen dashboard links, worker tasks, filtering and reset work together', async (t) => {
  globalThis.testSession = { role: 'citizen', user: { id: 'worker' } };
  const { PublicFeedPage } = await vite.ssrLoadModule('/src/features/public/PublicFeedPage.tsx');
  t.mock.method(globalThis, 'fetch', async (input) => {
    const url = new URL(input, 'http://localhost');
    if (url.pathname.endsWith('/mine')) return success({ enabled: true, tasks: [] });
    if (url.pathname.endsWith('/categories')) return success([]);
    const status = url.searchParams.get('status');
    return Response.json({
      status: 'success',
      data: [
        {
          id: 'r',
          report_number: status ? 'REP-2' : 'REP-1',
          status: status || 'submitted',
          created_at: '2026-01-01',
          address_description: 'Market Road',
        },
      ],
      pagination: { page: 1, limit: 12, total: 1, totalPages: 1 },
    });
  });
  const page = mount(MemoryRouter, {
    future: { v7_startTransition: true, v7_relativeSplatPath: true },
    children: h(PublicFeedPage),
  });
  await page.findByText('My field assignments (0)');
  for (const [label, href] of [
    ['Report issue', '/report'],
    ['Track ticket', '/track'],
    ['Smart bins', '/bins'],
    ['Waste guide', '/categories'],
  ])
    assert.equal(page.getByRole('link', { name: label }).getAttribute('href'), href);
  await page.findByText('REP-1');
  ui.fireEvent.change(page.getByLabelText('Filter by status'), { target: { value: 'resolved' } });
  const link = await page.findByRole('link', { name: 'Track progress for REP-2' });
  assert.equal(link.getAttribute('href'), '/track/REP-2');
  ui.fireEvent.click(page.getByText('Clear filters'));
  await page.findByText('REP-1');
  assert.equal(page.getByLabelText('Filter by status').value, 'all');
  const search = page.getByLabelText('Search reports');
  ui.fireEvent.change(search, { target: { value: 'Market' } });
  await page.findByText('Updating reports');
  await page.findByText('1 matching report, page 1');
  assert.equal(cache.getQueryData(['public-reports-feed', 1, 'all', 'all', 'Market']).items[0].report_number, 'REP-1');
});
