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
  PublicTrackedReport,
  SmartBin,
  CollectionVehicle,
  SystemNotification,
  OverviewAnalytics,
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
  phone_number?: string;
}): Promise<UserProfile> {
  return apiClient<UserProfile>('/users/profile', {
    method: 'PATCH',
    body: JSON.stringify(data),
  });
}

// -------------------------------------------------------------
// Public Civic Telemetry & Incident APIs (Frictionless, No Login)
// -------------------------------------------------------------
export async function getPublicStats(): Promise<PublicStats> {
  return apiClient<PublicStats>('/public/stats');
}

export async function getCategories(): Promise<WasteCategory[]> {
  return apiClient<WasteCategory[]>('/categories');
}

export async function getWards(): Promise<Ward[]> {
  return apiClient<Ward[]>('/wards');
}

export interface PublicReportSubmission {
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
  ward_id?: string;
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
  category_id?: string;
  search?: string;
}): Promise<PaginatedResponse<WasteReport>> {
  const query = new URLSearchParams();
  if (params?.page) query.set('page', params.page.toString());
  if (params?.limit) query.set('limit', params.limit.toString());
  if (params?.status && params.status !== 'all') query.set('status', params.status);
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
// Smart IoT Waste Bins APIs
// -------------------------------------------------------------
export async function getBins(): Promise<SmartBin[]> {
  const res = await apiClient<any>('/bins');
  return Array.isArray(res) ? res : res.data || [];
}

export async function getBin(id: string): Promise<SmartBin> {
  const res = await apiClient<any>(`/bins/${id}`);
  return res.data || res;
}

// -------------------------------------------------------------
// Fleet Vehicles Management APIs
// -------------------------------------------------------------
export async function getVehicles(): Promise<CollectionVehicle[]> {
  const res = await apiClient<any>('/vehicles');
  return Array.isArray(res) ? res : res.data || [];
}

export async function getVehicleLocations(): Promise<Array<{
  id: string;
  vehicle_number: string;
  latitude: number;
  longitude: number;
  status: string;
  driver_name?: string;
}>> {
  const res = await apiClient<any>('/vehicles/locations');
  return Array.isArray(res) ? res : res.data || [];
}

// -------------------------------------------------------------
// Operational Analytics APIs
// -------------------------------------------------------------
export async function getOverviewAnalytics(): Promise<OverviewAnalytics> {
  const res = await apiClient<any>('/analytics/overview');
  return res.data || res;
}

export async function getHotspotAnalytics(): Promise<any[]> {
  const res = await apiClient<any>('/analytics/hotspots');
  return Array.isArray(res) ? res : res.data || [];
}

export async function getPerformanceAnalytics(): Promise<any> {
  const res = await apiClient<any>('/analytics/performance');
  return res.data || res;
}

// -------------------------------------------------------------
// In-App Real-Time Notification APIs
// -------------------------------------------------------------
export async function getNotifications(): Promise<SystemNotification[]> {
  const res = await apiClient<any>('/notifications');
  return Array.isArray(res) ? res : res.data || [];
}

export async function getUnreadNotificationsCount(): Promise<{ count: number }> {
  return apiClient<{ count: number }>('/notifications/unread-count');
}

export async function markNotificationRead(id: string): Promise<{ success: boolean }> {
  return apiClient<{ success: boolean }>(`/notifications/${id}/read`, {
    method: 'PATCH',
  });
}

export async function markAllNotificationsRead(): Promise<{ success: boolean }> {
  return apiClient<{ success: boolean }>('/notifications/read-all', {
    method: 'PATCH',
  });
}

// -------------------------------------------------------------
// Standard Reports Management APIs (Head of Operations)
// -------------------------------------------------------------
export interface GetReportsParams {
  status?: string;
  category_id?: string;
  reporter_id?: string;
  page?: number;
  limit?: number;
  search?: string;
}

export async function getReports(
  params?: GetReportsParams
): Promise<PaginatedResponse<WasteReport>> {
  const query = new URLSearchParams();
  if (params?.status && params.status !== 'all') query.set('status', params.status);
  if (params?.category_id && params.category_id !== 'all') query.set('category_id', params.category_id);
  if (params?.reporter_id && params.reporter_id !== 'all') query.set('reporter_id', params.reporter_id);
  if (params?.page) query.set('page', params.page.toString());
  if (params?.limit) query.set('limit', params.limit.toString());
  if (params?.search) query.set('search', params.search);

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
// Driver Mobile Cockpit APIs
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
    cancelled?: number;
  };
  driver?: {
    id?: string;
    full_name?: string;
    vehicle_registration?: string | null;
  };
}> {
  return apiClient<any>('/driver/dashboard');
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
// Photographic Verification Audit Desk APIs (Head of Operations)
// -------------------------------------------------------------
export async function getPendingVerifications(): Promise<CollectionRecord[]> {
  return apiClient<CollectionRecord[]>('/verification/pending');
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
// Admin Fleet & Workforce Management APIs
// -------------------------------------------------------------
export async function getAdminWorkers(): Promise<Worker[]> {
  return apiClient<Worker[]>('/admin/workers');
}

export async function createAdminWorker(data: {
  full_name: string;
  email: string;
  role?: string;
  phone_number?: string;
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

export async function exportReportsCsv(): Promise<Blob> {
  return apiClient<Blob>('/reports/export/csv');
}
