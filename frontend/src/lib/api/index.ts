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
// Reports APIs (Citizen / Supervisor / Admin)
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
    return {
      items: raw,
      pagination: {
        page: params?.page || 1,
        limit: params?.limit || raw.length,
        total: raw.length,
        total_pages: 1,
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
): Promise<{ report: WasteReport; assignment: CollectionAssignment }> {
  return apiClient<{ report: WasteReport; assignment: CollectionAssignment }>(
    '/assignments',
    {
      method: 'POST',
      body: JSON.stringify({ report_id, driver_id, scheduled_date, notes }),
    }
  );
}

// -------------------------------------------------------------
// Driver APIs
// -------------------------------------------------------------
export interface DriverDashboardResponse {
  summary: {
    total_assigned: number;
    in_progress: number;
    completed_today: number;
  };
  assignments: CollectionAssignment[];
}

export async function getDriverDashboard(
  driverId?: string
): Promise<DriverDashboardResponse> {
  const query = driverId ? `?driverId=${driverId}` : '';
  const data = await apiClient<any>(`/driver/dashboard${query}`);
  const summary = data?.summary || {};
  return {
    summary: {
      total_assigned: summary.total_assigned ?? summary.assigned ?? 0,
      in_progress: summary.in_progress ?? 0,
      completed_today: summary.completed_today ?? summary.completed ?? 0,
    },
    assignments: data?.assignments || [],
  };
}

export async function getDriverAssignment(
  id: string,
  driverId?: string
): Promise<CollectionAssignment> {
  const query = driverId ? `?driverId=${driverId}` : '';
  return apiClient<CollectionAssignment>(`/driver/assignments/${id}${query}`);
}

export async function startAssignment(
  id: string,
  driver_id?: string
): Promise<CollectionAssignment> {
  return apiClient<CollectionAssignment>(`/assignments/${id}/start`, {
    method: 'PATCH',
    body: JSON.stringify({ driver_id }),
  });
}

export async function completeAssignment(
  id: string,
  driver_id: string,
  proof: {
    after_photo_url?: string;
    notes?: string;
    collected_weight_kg?: number;
  }
): Promise<{ assignment: CollectionAssignment; record: CollectionRecord }> {
  return apiClient<{ assignment: CollectionAssignment; record: CollectionRecord }>(
    `/assignments/${id}/complete`,
    {
      method: 'PATCH',
      body: JSON.stringify({ driver_id, ...proof }),
    }
  );
}

// -------------------------------------------------------------
// Supervisor Verification APIs
// -------------------------------------------------------------
export async function getPendingVerifications(
  wardIds?: string[]
): Promise<CollectionRecord[]> {
  const query = new URLSearchParams();
  if (wardIds && wardIds.length > 0) {
    wardIds.filter(Boolean).filter((w) => w !== 'all' && w !== 'undefined' && w !== 'null').forEach((w) => query.append('ward_id', w));
  }
  const qStr = query.toString();
  return apiClient<CollectionRecord[]>(`/verification/pending${qStr ? `?${qStr}` : ''}`);
}

export async function approveVerification(
  recordId: string,
  notes?: string
): Promise<CollectionRecord> {
  return apiClient<CollectionRecord>(`/verification/${recordId}/approve`, {
    method: 'PATCH',
    body: JSON.stringify({ notes }),
  });
}

export async function rejectVerification(
  recordId: string,
  rejection_reason: string
): Promise<CollectionRecord> {
  return apiClient<CollectionRecord>(`/verification/${recordId}/reject`, {
    method: 'PATCH',
    body: JSON.stringify({ rejection_reason }),
  });
}

// -------------------------------------------------------------
// Admin APIs
// -------------------------------------------------------------
export async function getAdminWorkers(): Promise<Worker[]> {
  return apiClient<Worker[]>('/admin/workers');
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

export async function removeWardFromSupervisor(
  supervisorId: string,
  wardId: string
): Promise<{ removed: boolean }> {
  return apiClient<{ removed: boolean }>(
    `/admin/supervisors/${supervisorId}/wards/${wardId}`,
    {
      method: 'DELETE',
    }
  );
}

export async function getSupervisorAudit(): Promise<SupervisorWardAssignment[]> {
  const res = await apiClient<any>('/admin/audit/supervisors');
  if (Array.isArray(res)) return res;
  if (res && Array.isArray(res.history)) return res.history;
  return [];
}

export async function exportReportsCsv(): Promise<Blob> {
  return apiClient<Blob>('/reports/export/csv');
}

