import { apiClient } from './client';
import {
  Ward,
  WasteCategory,
  WasteReport,
  CollectionAssignment,
  CollectionRecord,
  Worker,
  SupervisorWardAssignment,
  ReportStatus,
  PaginatedResponse,
  UserProfile,
  AuthResponse,
  PublicStats,
} from '@/types';

// -------------------------------------------------------------
// Authentication & Session APIs
// -------------------------------------------------------------
export async function signInApi(credentials: {
  email: string;
  password: string;
}): Promise<AuthResponse> {
  return apiClient<AuthResponse>('/auth/sign-in', {
    method: 'POST',
    body: JSON.stringify(credentials),
  });
}

export async function signUpApi(data: {
  name: string;
  email: string;
  password: string;
  ward_id?: string | null;
}): Promise<AuthResponse> {
  return apiClient<AuthResponse>('/auth/sign-up', {
    method: 'POST',
    body: JSON.stringify(data),
  });
}

export async function getMeApi(): Promise<UserProfile> {
  return apiClient<UserProfile>('/auth/me');
}

export async function forgotPasswordApi(email: string): Promise<{ message: string }> {
  return apiClient<{ message: string }>('/auth/forgot-password', {
    method: 'POST',
    body: JSON.stringify({ email }),
  });
}

export async function updateProfileApi(data: {
  name?: string;
  ward_id?: string | null;
}): Promise<UserProfile> {
  return apiClient<UserProfile>('/users/profile', {
    method: 'PATCH',
    body: JSON.stringify(data),
  });
}

export async function getPublicStats(): Promise<PublicStats> {
  return apiClient<PublicStats>('/public/stats');
}

// -------------------------------------------------------------
// Reference Data APIs
// -------------------------------------------------------------
export async function getWards(): Promise<Ward[]> {
  return apiClient<Ward[]>('/wards');
}

export async function getWard(id: string): Promise<Ward> {
  return apiClient<Ward>(`/wards/${id}`);
}

export async function getCategories(): Promise<WasteCategory[]> {
  return apiClient<WasteCategory[]>('/categories');
}

// -------------------------------------------------------------
// Public Citizen Complaint Submission & Tracking APIs (No login required)
// -------------------------------------------------------------
export interface PublicReportSubmission {
  ward_id: string;
  category_id?: string;
  latitude: number;
  longitude: number;
  address_description: string;
  description: string;
  photo_url?: string;
  priority?: 'low' | 'medium' | 'high' | 'urgent';
  reporter_name?: string;
  reporter_email?: string;
  reporter_phone?: string;
}

export interface StageNotification {
  stage: string;
  title: string;
  message: string;
  completed: boolean;
  timestamp: string | null;
}

export interface PublicTrackedReport extends WasteReport {
  history: Array<{
    id: string;
    previous_status: string | null;
    new_status: string;
    reason: string | null;
    created_at: string;
    changed_by_name?: string | null;
    changed_by_role?: string | null;
  }>;
  notifications: StageNotification[];
}

export async function submitPublicReport(
  data: PublicReportSubmission
): Promise<{ report: WasteReport; ticket_number: string; tracking_url: string }> {
  const res = await apiClient<any>('/public/reports', {
    method: 'POST',
    body: JSON.stringify(data),
  });
  return {
    report: res.data || res,
    ticket_number: res.ticket_number || res.data?.report_number,
    tracking_url: res.tracking_url || `/track/${res.ticket_number || res.data?.report_number}`,
  };
}

export async function trackPublicReport(
  identifier: string
): Promise<PublicTrackedReport> {
  return apiClient<PublicTrackedReport>(`/public/reports/track/${encodeURIComponent(identifier.trim())}`);
}

export async function getPublicReportsFeed(params?: {
  page?: number;
  limit?: number;
  status?: string;
  ward_id?: string;
  category_id?: string;
  search?: string;
}): Promise<PaginatedResponse<WasteReport>> {
  const query = new URLSearchParams();
  if (params?.page) query.set('page', params.page.toString());
  if (params?.limit) query.set('limit', params.limit.toString());
  if (params?.status && params.status !== 'all') query.set('status', params.status);
  if (params?.ward_id && params.ward_id !== 'all') query.set('ward_id', params.ward_id);
  if (params?.category_id && params.category_id !== 'all') query.set('category_id', params.category_id);
  if (params?.search) query.set('search', params.search);

  const qStr = query.toString();
  const raw = await apiClient<any>(`/public/reports${qStr ? `?${qStr}` : ''}`);
  if (raw && Array.isArray(raw.items)) return raw;
  if (Array.isArray(raw)) {
    const p = (raw as any)._pagination;
    return {
      items: raw,
      pagination: {
        page: p?.page ?? (params?.page || 1),
        limit: p?.limit ?? (params?.limit || raw.length),
        total: p?.total ?? raw.length,
        total_pages: p?.totalPages ?? p?.total_pages ?? 1,
      },
    };
  }
  return { items: [], pagination: { page: 1, limit: 10, total: 0, total_pages: 1 } };
}

// -------------------------------------------------------------
// Standard Reports APIs (Admin Head of Operations / Driver)
// -------------------------------------------------------------
export interface GetReportsParams {
  status?: string;
  ward_id?: string;
  reporter_id?: string;
  page?: number;
  limit?: number;
}

export async function getReports(
  params?: GetReportsParams
): Promise<PaginatedResponse<WasteReport>> {
  const query = new URLSearchParams();
  if (params?.status && params.status !== 'all') query.set('status', params.status);
  if (params?.ward_id && params.ward_id !== 'all' && params.ward_id !== 'undefined' && params.ward_id !== 'null') query.set('ward_id', params.ward_id);
  if (params?.reporter_id && params.reporter_id !== 'all') query.set('reporter_id', params.reporter_id);
  if (params?.page) query.set('page', params.page.toString());
  if (params?.limit) query.set('limit', params.limit.toString());

  const qStr = query.toString();
  const raw = await apiClient<any>(`/reports${qStr ? `?${qStr}` : ''}`);
  if (Array.isArray(raw)) {
    const p = (raw as any)._pagination;
    return {
      items: raw,
      pagination: {
        page: p?.page ?? (params?.page || 1),
        limit: p?.limit ?? (params?.limit || raw.length),
        total: p?.total ?? raw.length,
        total_pages: p?.totalPages ?? p?.total_pages ?? 1,
      },
    };
  }
  if (raw && Array.isArray(raw.items)) {
    return raw;
  }
  return {
    items: [],
    pagination: { page: 1, limit: 10, total: 0, total_pages: 1 },
  };
}

export async function getReport(id: string): Promise<WasteReport> {
  return apiClient<WasteReport>(`/reports/${id}`);
}

export async function createReport(data: {
  ward_id: string;
  category_id: string;
  latitude: number;
  longitude: number;
  address_description: string;
  description: string;
  photo_url?: string;
  priority?: 'low' | 'medium' | 'high' | 'urgent';
  reporter_id: string;
  reporter_name: string;
}): Promise<WasteReport> {
  return apiClient<WasteReport>('/reports', {
    method: 'POST',
    body: JSON.stringify(data),
  });
}

export async function updateReportStatus(
  id: string,
  status: ReportStatus,
  reason?: string
): Promise<WasteReport> {
  return apiClient<WasteReport>(`/reports/${id}/status`, {
    method: 'PATCH',
    body: JSON.stringify({ status, reason }),
  });
}

// Dispatch action: assign driver to verified report
export async function assignDriver(
  report_id: string,
  driver_id: string,
  scheduled_date?: string,
  notes?: string
): Promise<CollectionAssignment> {
  return apiClient<CollectionAssignment>('/assignments', {
    method: 'POST',
    body: JSON.stringify({
      report_id,
      driver_id,
      scheduled_date,
      notes,
    }),
  });
}

// -------------------------------------------------------------
// Driver Workflow APIs
// -------------------------------------------------------------
export async function getDriverDashboard(): Promise<{
  active_assignment: CollectionAssignment | null;
  assigned_stops: CollectionAssignment[];
  assignments?: CollectionAssignment[];
  completed_today_count: number;
  driver_name: string;
  vehicle_registration: string | null;
  summary?: {
    assigned?: number;
    in_progress?: number;
    completed?: number;
  };
  driver?: {
    id?: string;
    full_name?: string;
    vehicle_registration?: string | null;
  };
}> {
  return apiClient<any>('/driver/dashboard');
}

export async function getDriverAssignments(): Promise<CollectionAssignment[]> {
  return apiClient<CollectionAssignment[]>('/assignments');
}

export async function getAssignment(id: string): Promise<CollectionAssignment> {
  return apiClient<CollectionAssignment>(`/assignments/${id}`);
}

export async function startAssignment(id: string): Promise<CollectionAssignment> {
  return apiClient<CollectionAssignment>(`/assignments/${id}/start`, {
    method: 'PATCH',
  });
}

export async function completeAssignment(
  id: string,
  data: {
    weight_collected_kg: number;
    after_photo_url: string;
    driver_notes?: string;
  }
): Promise<CollectionRecord> {
  return apiClient<CollectionRecord>(`/assignments/${id}/complete`, {
    method: 'PATCH',
    body: JSON.stringify(data),
  });
}

export async function reportAssignmentIssue(
  id: string,
  data: {
    issue_type: string;
    reason: string;
    notes?: string;
    photo_url?: string;
  }
): Promise<{ status: string; message: string; data: any }> {
  return apiClient<{ status: string; message: string; data: any }>(`/assignments/${id}/issue`, {
    method: 'POST',
    body: JSON.stringify(data),
  });
}

export async function resumeAssignment(id: string): Promise<{ status: string; message: string; data: any }> {
  return apiClient<{ status: string; message: string; data: any }>(`/assignments/${id}/resume`, {
    method: 'POST',
  });
}

export async function retryAssignment(
  id: string,
  data: {
    weight_collected_kg?: number;
    after_photo_url: string;
    before_photo_url?: string;
    driver_notes?: string;
  }
): Promise<{ status: string; message: string; data: any }> {
  return apiClient<{ status: string; message: string; data: any }>(`/assignments/${id}/retry`, {
    method: 'POST',
    body: JSON.stringify(data),
  });
}

// -------------------------------------------------------------
// Admin Head of Operations Verification APIs
// -------------------------------------------------------------
export async function getPendingVerifications(ward_id?: string | string[]): Promise<CollectionRecord[]> {
  let query = '';
  if (Array.isArray(ward_id)) {
    const valid = ward_id.filter((id) => typeof id === 'string' && id.trim().length > 0 && id !== 'all');
    if (valid.length > 0) {
      query = `?ward_id=${valid.join(',')}`;
    }
  } else if (typeof ward_id === 'string' && ward_id.trim().length > 0 && ward_id !== 'all') {
    query = `?ward_id=${encodeURIComponent(ward_id.trim())}`;
  }
  return apiClient<CollectionRecord[]>(`/verification/pending${query}`);
}

export async function approveVerification(
  recordId: string,
  notes?: string
): Promise<{ status: string; record: CollectionRecord }> {
  return apiClient<any>(`/verification/${recordId}/approve`, {
    method: 'PATCH',
    body: JSON.stringify({ supervisor_notes: notes, notes }),
  });
}

export async function rejectVerification(
  recordId: string,
  rejection_reason: string
): Promise<{ status: string; record: CollectionRecord }> {
  return apiClient<any>(`/verification/${recordId}/reject`, {
    method: 'PATCH',
    body: JSON.stringify({ rejection_reason }),
  });
}

// -------------------------------------------------------------
// Admin Head of Operations Workforce & Management APIs
// -------------------------------------------------------------
export async function getAdminWorkers(): Promise<Worker[]> {
  return apiClient<Worker[]>('/admin/workers');
}

export async function createAdminWorker(data: {
  full_name: string;
  email: string;
  role?: string;
  phone_number?: string;
  ward_id?: string;
  vehicle_registration?: string;
  vehicle_type?: string;
}): Promise<Worker> {
  return apiClient<Worker>('/admin/workers', {
    method: 'POST',
    body: JSON.stringify(data),
  });
}

export async function deleteAdminWorker(workerId: string): Promise<{ success: boolean; message: string }> {
  return apiClient<{ success: boolean; message: string }>(`/admin/workers/${workerId}`, {
    method: 'DELETE',
  });
}

export async function getSupervisorWards(
  supervisorId: string
): Promise<SupervisorWardAssignment[]> {
  return apiClient<SupervisorWardAssignment[]>(`/admin/supervisors/${supervisorId}/wards`);
}

export async function assignWardToSupervisor(
  supervisorId: string,
  wardId: string,
  reason?: string
): Promise<SupervisorWardAssignment> {
  return apiClient<SupervisorWardAssignment>(`/admin/supervisors/${supervisorId}/wards`, {
    method: 'POST',
    body: JSON.stringify({ ward_id: wardId, reason }),
  });
}

export async function getSupervisorAudit(): Promise<any[]> {
  return apiClient<any[]>('/admin/audit/supervisors');
}

export async function removeWardFromSupervisor(
  supervisorId: string,
  wardId: string
): Promise<{ success: boolean }> {
  return apiClient<{ success: boolean }>(
    `/admin/supervisors/${supervisorId}/wards/${wardId}`,
    {
      method: 'DELETE',
    }
  );
}

// -------------------------------------------------------------
// Export & Compliance APIs
// -------------------------------------------------------------
export async function exportReportsCsv(): Promise<Blob> {
  return apiClient<Blob>('/reports/export/csv');
}
