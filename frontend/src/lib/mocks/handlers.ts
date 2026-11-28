import { http, HttpResponse, delay } from 'msw';
import { MockDB } from './db';
import type { PublicReportSubmission } from '@/lib/api';

// Simulate realistic municipal network latency between 300ms and 650ms
const networkDelay = () => delay(Math.floor(300 + Math.random() * 350));

export const handlers = [
  ...['cleanup-photo', 'review-photo'].flatMap((kind) => [
  http.get(`/api/v1/reports/:id/${kind}`, async ({ params, request }) => {
    const user = MockDB.getUserByToken(request.headers.get('Authorization')?.replace(/^Bearer /, '') || '');
    if (!user || user.role !== 'admin') return HttpResponse.json({ message: 'Admin access required.' }, { status: user ? 403 : 401 });
    if (!MockDB.getReportById(String(params.id))) return HttpResponse.json({ message: 'Report not found.' }, { status: 404 });
    const cache = await caches.open('cleancity-demo-cleanup-photos');
    const response = await cache.match(request.url);
    return response ?? new HttpResponse(null, { status: 204 });
  }),
  http.put(`/api/v1/reports/:id/${kind}`, async ({ params, request }) => {
    const user = MockDB.getUserByToken(request.headers.get('Authorization')?.replace(/^Bearer /, '') || '');
    if (!user || user.role !== 'admin') return HttpResponse.json({ message: 'Admin access required.' }, { status: user ? 403 : 401 });
    const report = MockDB.getReportById(String(params.id));
    if (!report) return HttpResponse.json({ message: 'Report not found.' }, { status: 404 });
    if (kind === 'review-photo' && report.status !== 'rejected') {
      return HttpResponse.json({ message: 'Review photos can only be saved on a rejected report.' }, { status: 409 });
    }
    const photo = await request.blob();
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(photo.type) || !photo.size || photo.size > 5 * 1024 * 1024) {
      return HttpResponse.json({ message: 'Choose a JPEG, PNG, or WebP image up to 5 MB.' }, { status: 415 });
    }
    try {
      const cache = await caches.open('cleancity-demo-cleanup-photos');
      await cache.put(request.url, new Response(photo, { headers: { 'Content-Type': photo.type } }));
      return new HttpResponse(null, { status: 204 });
    } catch {
      return HttpResponse.json({ message: 'Could not save the photo to browser storage.' }, { status: 507 });
    }
  }),
  ]),
  http.patch('/api/v1/reports/:id/review', async ({ params, request }) => {
    const user = MockDB.getUserByToken(request.headers.get('Authorization')?.replace(/^Bearer /, '') || '');
    if (!user || user.role !== 'admin') return HttpResponse.json({ message: 'Admin access required.' }, { status: user ? 403 : 401 });
    const report = MockDB.getReportById(String(params.id));
    if (!report) return HttpResponse.json({ message: 'Report not found.' }, { status: 404 });
    if (report.status !== 'rejected') return HttpResponse.json({ message: 'Only rejected reports can be reviewed again.' }, { status: 409 });
    const { status, reason } = await request.json() as { status?: string; reason?: string };
    if ((status !== 'verified' && status !== 'rejected') || typeof reason !== 'string' || !reason.trim() || reason.length > 1000) {
      return HttpResponse.json({ message: 'Choose a review decision and enter a reason of up to 1,000 characters.' }, { status: 400 });
    }
    const cache = await caches.open('cleancity-demo-cleanup-photos');
    const draft = await cache.match(new URL('review-photo', request.url).href);
    if (!draft) {
      return HttpResponse.json({ message: 'Save a review photo before updating the decision.' }, { status: 400 });
    }
    const review = {
      id: crypto.randomUUID(),
      decision: status,
      reason: reason.trim(),
      reviewed_at: new Date().toISOString(),
    } as const;
    const photoPath = `/api/v1/public/reports/track/${encodeURIComponent(report.report_number)}/review-photo/`;
    try {
      await cache.put(new URL(photoPath + review.id, request.url).href, draft);
    } catch {
      return HttpResponse.json({ message: 'Could not publish the photo to browser storage.' }, { status: 507 });
    }
    const previousId = report.admin_review?.id;
    const updated = MockDB.updateReportStatus(report.id, status, review.reason, review);
    if (previousId) await cache.delete(new URL(photoPath + previousId, request.url).href);
    return HttpResponse.json({ status: 'success', data: updated });
  }),
  // -------------------------------------------------------------
  // Public Stats & Analytics (Public)
  // -------------------------------------------------------------
  http.get('/api/v1/public/stats', async () => {
    await networkDelay();
    return HttpResponse.json({
      status: 'success',
      data: MockDB.getPublicStats(),
    });
  }),

  http.get('/api/v1/public/reports', ({ request }) => {
    const params = new URL(request.url).searchParams;
    const page = Number(params.get('page')) || 1;
    const limit = Number(params.get('limit')) || 10;
    const category = params.get('category_id');
    const search = params.get('search')?.toLowerCase();
    const reports = MockDB.getReports({ status: params.get('status') || undefined })
      .filter((report) => !category || report.category_id === category)
      .filter((report) => !search || [report.report_number, report.address_description, report.description]
        .some((text) => text.toLowerCase().includes(search)));
    if (params.get('sort') === 'resolved_at') {
      reports.sort((a, b) => {
        const aResolved = a.resolved_at ? Date.parse(a.resolved_at) : -Infinity;
        const bResolved = b.resolved_at ? Date.parse(b.resolved_at) : -Infinity;
        return (bResolved - aResolved) || (Date.parse(b.created_at) - Date.parse(a.created_at)) || b.id.localeCompare(a.id);
      });
    }
    return HttpResponse.json({ status: 'success', data: {
      items: reports.slice((page - 1) * limit, page * limit),
      pagination: { page, limit, total: reports.length, total_pages: Math.ceil(reports.length / limit) },
    } });
  }),

  http.post('/api/v1/public/reports', async ({ request }) => {
    const input = await request.json() as PublicReportSubmission;
    const report = MockDB.createReport({
      ...input,
      ward_id: input.ward_id || '',
      category_id: input.category_id || '',
      reporter_id: 'public-demo',
      reporter_name: input.reporter_name || 'Public reporter',
    });
    return HttpResponse.json({ status: 'success', data: {
      data: report,
      ticket_number: report.report_number,
      tracking_url: `/track/${report.report_number}`,
    } }, { status: 201 });
  }),

  http.get('/api/v1/public/reports/track/:identifier', ({ params }) => {
    const identifier = String(params.identifier).toLowerCase();
    const report = MockDB.getReports().find((item) =>
      item.id.toLowerCase() === identifier || item.report_number.toLowerCase() === identifier);
    if (!report) return HttpResponse.json({ status: 'error', message: 'Report not found.' }, { status: 404 });
    return HttpResponse.json({ status: 'success', data: { ...report, history: [], notifications: [] } });
  }),

  http.get('/api/v1/public/reports/track/:identifier/review-photo/:reviewId', async ({ params, request }) => {
    const report = MockDB.getReports().find((item) => item.report_number.toLowerCase() === String(params.identifier).toLowerCase());
    const review = report?.admin_review;
    if (!report || !review || review.id !== params.reviewId) return new HttpResponse(null, { status: 404 });
    const cache = await caches.open('cleancity-demo-cleanup-photos');
    const path = `/api/v1/public/reports/track/${encodeURIComponent(report.report_number)}/review-photo/${review.id}`;
    return await cache.match(new URL(path, request.url).href) ?? new HttpResponse(null, { status: 404 });
  }),

  // -------------------------------------------------------------
  // Authentication Endpoints (MSW Mock)
  // -------------------------------------------------------------
  http.post('/api/v1/auth/sign-in', async ({ request }) => {
    await networkDelay();
    try {
      const body = (await request.json()) as any;
      if (!body.email || !body.password) {
        return HttpResponse.json(
          { status: 'error', message: 'Email and password are required.' },
          { status: 400 }
        );
      }

      const result = MockDB.authenticateUser(body.email, body.password);
      return HttpResponse.json({
        status: 'success',
        data: result,
      });
    } catch (err: any) {
      if (err.code === 'ACCOUNT_INACTIVE') {
        return HttpResponse.json(
          { status: 'error', message: err.message, code: 'ACCOUNT_INACTIVE' },
          { status: 403 }
        );
      }
      return HttpResponse.json(
        { status: 'error', message: err.message || 'Authentication failed' },
        { status: 401 }
      );
    }
  }),

  http.post('/api/v1/auth/sign-up', async ({ request }) => {
    await networkDelay();
    try {
      const body = (await request.json()) as any;
      if (!body.name || !body.email || !body.password) {
        return HttpResponse.json(
          { status: 'error', message: 'Name, email, and password are required for citizen registration.' },
          { status: 400 }
        );
      }

      const result = MockDB.registerCitizen({
        name: body.name,
        email: body.email,
        password: body.password,
        ward_id: body.ward_id || null,
      });

      return HttpResponse.json(
        { status: 'success', data: result },
        { status: 201 }
      );
    } catch (err: any) {
      return HttpResponse.json(
        { status: 'error', message: err.message || 'Registration failed' },
        { status: 400 }
      );
    }
  }),

  http.get('/api/v1/auth/me', async ({ request }) => {
    await networkDelay();
    const authHeader = request.headers.get('Authorization') || '';
    const token = authHeader.replace('Bearer ', '').trim();

    const user = MockDB.getUserByToken(token);
    if (!user) {
      return HttpResponse.json(
        { status: 'error', message: 'Unauthorized session.' },
        { status: 401 }
      );
    }

    if (!user.is_active) {
      return HttpResponse.json(
        { status: 'error', message: 'Your account is deactivated.', code: 'ACCOUNT_INACTIVE' },
        { status: 403 }
      );
    }

    return HttpResponse.json({
      status: 'success',
      data: user,
    });
  }),

  http.post('/api/v1/auth/sign-out', () => HttpResponse.json({ status: 'success' })),

  http.get('/api/v1/notifications', () => HttpResponse.json({ status: 'success', data: [] })),
  http.get('/api/v1/vehicles', () => HttpResponse.json({ status: 'success', data: [] })),


  http.patch('/api/v1/users/profile', async ({ request }) => {
    await networkDelay();
    try {
      const authHeader = request.headers.get('Authorization') || '';
      const token = authHeader.replace('Bearer ', '').trim();
      const currentUser = MockDB.getUserByToken(token);
      if (!currentUser) {
        return HttpResponse.json(
          { status: 'error', message: 'Unauthorized.' },
          { status: 401 }
        );
      }

      const body = (await request.json()) as any;
      const updated = MockDB.updateUserProfile(currentUser.id, body);
      return HttpResponse.json({
        status: 'success',
        data: updated,
      });
    } catch (err: any) {
      return HttpResponse.json(
        { status: 'error', message: err.message || 'Update failed' },
        { status: 400 }
      );
    }
  }),
  // -------------------------------------------------------------
  // Reference Data Endpoints (Public)
  // -------------------------------------------------------------
  http.get('/api/v1/wards', async () => {
    await networkDelay();
    return HttpResponse.json({
      status: 'success',
      data: MockDB.getWards(),
    });
  }),

  http.get('/api/v1/wards/:id', async ({ params }) => {
    await networkDelay();
    const ward = MockDB.getWardById(params.id as string);
    if (!ward) {
      return HttpResponse.json(
        { status: 'error', message: `Ward ${params.id} not found` },
        { status: 404 }
      );
    }
    return HttpResponse.json({
      status: 'success',
      data: ward,
    });
  }),

  http.get('/api/v1/categories', async () => {
    await networkDelay();
    return HttpResponse.json({
      status: 'success',
      data: MockDB.getCategories(),
    });
  }),

  // -------------------------------------------------------------
  // Waste reports
  // -------------------------------------------------------------
  http.get('/api/v1/reports', async ({ request }) => {
    await networkDelay();
    const url = new URL(request.url);
    const status = url.searchParams.get('status') || undefined;
    const ward_id = url.searchParams.get('ward_id') || undefined;
    const reporter_id = url.searchParams.get('reporter_id') || undefined;
    const page = parseInt(url.searchParams.get('page') || '1', 10);
    const limit = parseInt(url.searchParams.get('limit') || '50', 10);

    const allReports = MockDB.getReports({ status, ward_id, reporter_id });
    const startIndex = (page - 1) * limit;
    const paginated = allReports.slice(startIndex, startIndex + limit);

    return HttpResponse.json({
      status: 'success',
      data: {
        items: paginated,
        pagination: {
          page,
          limit,
          total: allReports.length,
          total_pages: Math.ceil(allReports.length / limit),
        },
      },
    });
  }),

  http.post('/api/v1/reports', async ({ request }) => {
    await networkDelay();
    try {
      const body = (await request.json()) as any;
      if (!body.ward_id || !body.category_id || !body.latitude || !body.longitude) {
        return HttpResponse.json(
          { status: 'error', message: 'Missing required report fields: ward_id, category_id, location coordinates.' },
          { status: 400 }
        );
      }

      const report = MockDB.createReport(body);
      return HttpResponse.json(
        { status: 'success', data: report },
        { status: 201 }
      );
    } catch (err: any) {
      return HttpResponse.json(
        { status: 'error', message: err.message || 'Failed to submit report' },
        { status: 400 }
      );
    }
  }),

  http.get('/api/v1/reports/:id', async ({ params }) => {
    await networkDelay();
    const report = MockDB.getReportById(params.id as string);
    if (!report) {
      return HttpResponse.json(
        { status: 'error', message: `Report ${params.id} not found` },
        { status: 404 }
      );
    }
    return HttpResponse.json({
      status: 'success',
      data: report,
    });
  }),

  // Transition report status (Verify or Reject)
  http.patch('/api/v1/reports/:id/status', async ({ params, request }) => {
    await networkDelay();
    try {
      const body = (await request.json()) as any;
      if (!body.status) {
        return HttpResponse.json(
          { status: 'error', message: 'Target status is required.' },
          { status: 400 }
        );
      }

      const updated = MockDB.updateReportStatus(
        params.id as string,
        body.status,
        body.reason
      );
      return HttpResponse.json({
        status: 'success',
        data: updated,
      });
    } catch (err: any) {
      return HttpResponse.json(
        { status: 'error', message: err.message || 'Failed to update report status' },
        { status: 400 }
      );
    }
  }),

  // CSV Export endpoint
  http.get('/api/v1/reports/export/csv', async () => {
    await networkDelay();
    const reports = MockDB.getReports();
    const headers = [
      'Report Number',
      'Ward',
      'Category',
      'Priority',
      'Status',
      'Address',
      'Latitude',
      'Longitude',
      'Reported At',
      'Driver',
      'Weight (kg)',
    ];

    const rows = reports.map((r) => [
      `"${r.report_number}"`,
      `"${r.ward_name || ''}"`,
      `"${r.category_name || ''}"`,
      `"${r.priority}"`,
      `"${r.status}"`,
      `"${(r.address_description || '').replace(/"/g, '""')}"`,
      r.latitude,
      r.longitude,
      `"${r.created_at}"`,
      `"${r.driver_name || 'Unassigned'}"`,
      r.proof_weight_kg || 0,
    ]);

    const csvContent = [headers.join(','), ...rows.map((row) => row.join(','))].join('\n');

    return new HttpResponse(csvContent, {
      status: 200,
      headers: {
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': 'attachment; filename="waste-reports-export.csv"',
      },
    });
  }),
];

