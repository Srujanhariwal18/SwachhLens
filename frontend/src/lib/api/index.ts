import { API_BASE_URL, apiClient } from './client';
import {
WasteCategory,
WasteReport,
ReportStatus,
PaginatedResponse,
UserProfile,
PublicTrackedReport,
SmartBin,
CollectionVehicle,
SystemNotification,
OverviewAnalytics
} from '@/types';

// -------------------------------------------------------------
// Authentication & Session APIs (Clerk-backed)
// -------------------------------------------------------------
export async function getMeApi(): Promise<UserProfile> {
  return apiClient<UserProfile>('/auth/me');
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
export async function getPublicStats() {
  const data = await apiClient<{ resolved_reports?: number; resolved_reports_count?: number }>('/public/stats');
  return { resolved_reports_count: data.resolved_reports ?? data.resolved_reports_count };
}

export async function getCategories(): Promise<WasteCategory[]> {
  const res = await apiClient<WasteCategory[]>('/categories');
  return Array.isArray(res) ? res : [];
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
}

export async function submitPublicReport(
  data: PublicReportSubmission
): Promise<{ report: WasteReport; ticket_number: string; tracking_url: string }> {
  const res = await apiClient<any>('/public/reports', {
    method: 'POST',
    body: JSON.stringify(data),
  });
  const report = res?.data || res;
  const ticketNumber = res?.ticket_number || report?.report_number || '';
  return {
    report,
    ticket_number: ticketNumber,
    tracking_url: res?.tracking_url || (ticketNumber ? `/track/${encodeURIComponent(ticketNumber)}` : '/track'),
  };
}

function resolveProof<T extends WasteReport>(report: T): T {
  const url = report.proof_photo_url;
  return url?.startsWith('/public/reports/track/')
    ? { ...report, proof_photo_url: API_BASE_URL + url }
    : report;
}

export async function trackPublicReport(
  identifier: string
): Promise<PublicTrackedReport> {
  return resolveProof(await apiClient<PublicTrackedReport>(`/public/reports/track/${encodeURIComponent(identifier.trim())}`));
}

export async function getPublicReportsFeed(params?: {
  page?: number;
  limit?: number;
  status?: string;
  sort?: 'resolved_at';
  category_id?: string;
  search?: string;
}): Promise<PaginatedResponse<WasteReport>> {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(params ?? {})) {
    if (value !== undefined && value !== '' && value !== 'all') query.set(key, String(value));
  }
  type Feed = PaginatedResponse<WasteReport>;
  type Rows = WasteReport[] & { _pagination?: { page: number; limit: number; total: number; totalPages: number } };
  const result = await apiClient<Feed | Rows>(`/public/reports?${query}`);
  if (!Array.isArray(result)) return { ...result, items: result.items.map(resolveProof) };
  const pagination = result._pagination;
  return {
    items: result.map(resolveProof),
    pagination: {
      page: pagination?.page ?? params?.page ?? 1,
      limit: pagination?.limit ?? params?.limit ?? 20,
      total: pagination?.total ?? result.length,
      total_pages: pagination?.totalPages ?? 1,
    },
  };
}

// -------------------------------------------------------------
// Smart IoT Waste Bins APIs
// -------------------------------------------------------------
export async function getBins(): Promise<SmartBin[]> {
  const res = await apiClient<any>('/bins');
  return Array.isArray(res) ? res : res?.data || [];
}

export async function getBin(id: string): Promise<SmartBin> {
  const res = await apiClient<any>(`/bins/${id}`);
  return res?.data || res;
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
  if (params?.status === 'pending') query.set('pending','1');
  else if (params?.status && params.status !== 'all') query.set('status', params.status);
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

export async function exportReportsCsv(): Promise<Blob> {
  return apiClient<Blob>('/reports/export/csv');
}
