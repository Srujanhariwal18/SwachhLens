import { http, HttpResponse, delay } from 'msw';
import { MockDB } from './db';
import type { PublicReportSubmission } from '@/lib/api';

// Simulate realistic municipal network latency between 300ms and 650ms
const networkDelay = () => delay(Math.floor(300 + Math.random() * 350));

export const handlers = [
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

  http.post('/api/v1/auth/forgot-password', async ({ request }) => {
    await networkDelay();
    const body = (await request.json()) as any;
    return HttpResponse.json({
      status: 'success',
      data: {
        message: `Password reset instructions sent to ${body.email || 'your email'}. Check your inbox.`,
      },
    });
  }),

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
  // Waste Reports Endpoints (Citizen / Supervisor / Admin)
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

  // Dispatch action: Verified -> Assigned (with driver selection)
  http.post('/api/v1/assignments', async ({ request }) => {
    await networkDelay();
    try {
      const body = (await request.json()) as any;
      if (!body.report_id || !body.driver_id) {
        return HttpResponse.json(
          { status: 'error', message: 'report_id and driver_id are required for dispatch.' },
          { status: 400 }
        );
      }

      const result = MockDB.dispatchReport(
        body.report_id,
        body.driver_id,
        body.scheduled_date,
        body.notes
      );

      return HttpResponse.json({
        status: 'success',
        data: result,
      });
    } catch (err: any) {
      return HttpResponse.json(
        { status: 'error', message: err.message || 'Dispatch failed' },
        { status: 400 }
      );
    }
  }),

  // -------------------------------------------------------------
  // Driver Dashboard & Route APIs
  // -------------------------------------------------------------
  http.get('/api/v1/driver/dashboard', async ({ request }) => {
    await networkDelay();
    const url = new URL(request.url);
    const driverId = url.searchParams.get('driverId') || '0ebceab7-63da-40d1-a3ee-d72e3b7c07d3'; // Default to Ravi Kumar in demo

    const data = MockDB.getDriverDashboard(driverId);
    return HttpResponse.json({
      status: 'success',
      data,
    });
  }),

  http.get('/api/v1/driver/assignments/:id', async ({ params, request }) => {
    await networkDelay();
    const url = new URL(request.url);
    const driverId = url.searchParams.get('driverId') || undefined;

    try {
      const asg = MockDB.getDriverAssignmentById(params.id as string, driverId);
      if (!asg) {
        return HttpResponse.json(
          { status: 'error', message: `Assignment ${params.id} not found` },
          { status: 404 }
        );
      }
      return HttpResponse.json({
        status: 'success',
        data: asg,
      });
    } catch (err: any) {
      return HttpResponse.json(
        { status: 'error', message: err.message },
        { status: 403 }
      );
    }
  }),

  // Driver starts collection stop
  http.patch('/api/v1/assignments/:id/start', async ({ params, request }) => {
    await networkDelay();
    try {
      const body = (await request.json()) as any;
      const driverId = body.driver_id || '0ebceab7-63da-40d1-a3ee-d72e3b7c07d3';
      const updated = MockDB.startAssignment(params.id as string, driverId);
      return HttpResponse.json({
        status: 'success',
        data: updated,
      });
    } catch (err: any) {
      return HttpResponse.json(
        { status: 'error', message: err.message },
        { status: 400 }
      );
    }
  }),

  // Driver submits proof of collection (transitions assignment to completed, report stays in_progress)
  http.patch('/api/v1/assignments/:id/complete', async ({ params, request }) => {
    await networkDelay();
    try {
      const body = (await request.json()) as any;
      const driverId = body.driver_id || '0ebceab7-63da-40d1-a3ee-d72e3b7c07d3';
      const result = MockDB.completeAssignment(params.id as string, driverId, {
        after_photo_url: body.after_photo_url,
        notes: body.notes,
        collected_weight_kg: body.collected_weight_kg ? Number(body.collected_weight_kg) : undefined,
      });
      return HttpResponse.json({
        status: 'success',
        data: result,
      });
    } catch (err: any) {
      return HttpResponse.json(
        { status: 'error', message: err.message },
        { status: 400 }
      );
    }
  }),

  // -------------------------------------------------------------
  // Supervisor Verification APIs (Ward Scoped)
  // -------------------------------------------------------------
  http.get('/api/v1/verification/pending', async ({ request }) => {
    await networkDelay();
    const url = new URL(request.url);
    const wardIds = url.searchParams.getAll('ward_id');

    const pending = MockDB.getPendingVerifications(wardIds.length > 0 ? wardIds : undefined);
    return HttpResponse.json({
      status: 'success',
      data: pending,
    });
  }),

  http.patch('/api/v1/verification/:id/approve', async ({ params, request }) => {
    await networkDelay();
    try {
      const body = (await request.json().catch(() => ({}))) as any;
      const approved = MockDB.approveVerification(params.id as string, body?.notes);
      return HttpResponse.json({
        status: 'success',
        data: approved,
      });
    } catch (err: any) {
      return HttpResponse.json(
        { status: 'error', message: err.message },
        { status: 400 }
      );
    }
  }),

  http.patch('/api/v1/verification/:id/reject', async ({ params, request }) => {
    await networkDelay();
    try {
      const body = (await request.json()) as any;
      if (!body.rejection_reason) {
        return HttpResponse.json(
          { status: 'error', message: 'Mandatory rejection reason required.' },
          { status: 400 }
        );
      }
      const rejected = MockDB.rejectVerification(params.id as string, body.rejection_reason);
      return HttpResponse.json({
        status: 'success',
        data: rejected,
      });
    } catch (err: any) {
      return HttpResponse.json(
        { status: 'error', message: err.message },
        { status: 400 }
      );
    }
  }),

  // -------------------------------------------------------------
  // Admin Endpoints
  // -------------------------------------------------------------
  // Read-only workers list
  http.get('/api/v1/admin/workers', async () => {
    await networkDelay();
    return HttpResponse.json({
      status: 'success',
      data: MockDB.getWorkers(),
    });
  }),

  // Supervisor ward assignments
  http.get('/api/v1/admin/supervisors/:id/wards', async ({ params }) => {
    await networkDelay();
    const wards = MockDB.getSupervisorWards(params.id as string);
    return HttpResponse.json({
      status: 'success',
      data: wards,
    });
  }),

  http.post('/api/v1/admin/supervisors/:id/wards', async ({ params, request }) => {
    await networkDelay();
    try {
      const body = (await request.json()) as any;
      if (!body.ward_id) {
        return HttpResponse.json(
          { status: 'error', message: 'ward_id is required' },
          { status: 400 }
        );
      }
      const created = MockDB.assignWardToSupervisor(params.id as string, body.ward_id, body.reason);
      return HttpResponse.json({
        status: 'success',
        data: created,
      });
    } catch (err: any) {
      return HttpResponse.json(
        { status: 'error', message: err.message },
        { status: 400 }
      );
    }
  }),

  http.delete('/api/v1/admin/supervisors/:id/wards/:wardId', async ({ params }) => {
    await networkDelay();
    try {
      MockDB.removeWardFromSupervisor(params.id as string, params.wardId as string);
      return HttpResponse.json({
        status: 'success',
        data: { removed: true },
      });
    } catch (err: any) {
      return HttpResponse.json(
        { status: 'error', message: err.message },
        { status: 400 }
      );
    }
  }),

  // Supervisor audit history
  http.get('/api/v1/admin/audit/supervisors', async () => {
    await networkDelay();
    return HttpResponse.json({
      status: 'success',
      data: MockDB.getSupervisorAssignmentAudit(),
    });
  }),

  // CSV Export endpoint
  http.get('/api/v1/reports/export/csv', async ({ request }) => {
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

