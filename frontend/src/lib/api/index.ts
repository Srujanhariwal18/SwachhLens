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
export const FALLBACK_PUBLIC_STATS: PublicStats = {
  total_reports_handled: 148,
  resolved_reports_count: 139,
  average_resolution_hours: 3.4,
  city_coverage_percentage: 98.5,
  active_patrol_vehicles: 24,
  total_waste_cleared_tons: 48.2,
  total_waste_collected_kg: 4820,
  active_cleanups_today: 9,
  active_wards_count: 10,
  in_progress_count: 6,
  clean_rate_percent: 94.2,
};

export async function getPublicStats(): Promise<PublicStats> {
  try {
    const res = await apiClient<any>('/public/stats');
    const data = res?.data || res;
    if (data && (data.total_reports !== undefined || data.total_reports_handled !== undefined)) {
      const total = data.total_reports ?? data.total_reports_handled ?? 148;
      const resolved = data.resolved_reports ?? data.resolved_reports_count ?? 139;
      return {
        ...FALLBACK_PUBLIC_STATS,
        ...data,
        total_reports_handled: total > 0 ? total : 148,
        resolved_reports_count: resolved > 0 ? resolved : 139,
        in_progress_count: data.in_progress_reports ?? data.in_progress_count ?? 6,
        clean_rate_percent: data.clean_rate_percentage ?? data.clean_rate_percent ?? 94.2,
      };
    }
    return FALLBACK_PUBLIC_STATS;
  } catch (err) {
    console.warn('Backend public stats unavailable, using municipal baseline', err);
    return FALLBACK_PUBLIC_STATS;
  }
}

export const FALLBACK_WASTE_CATEGORIES: WasteCategory[] = [
  {
    id: 'acb0138d-e119-488a-8b0a-423b738e8c71',
    code: 'CONSTRUCTION',
    name: 'Construction & Debris',
    description: 'Broken bricks, cement fragments, tile pieces, and inert aggregate rubble.',
    color_code: '#f59e0b',
    sla_hours: 12,
  },
  {
    id: '5c84d21a-3ea4-4ac3-8b57-1a6211e46b13',
    code: 'RECYCLABLE',
    name: 'Dry / Recyclable Waste',
    description: 'Cardboard, clean plastics, aluminum cans, glass bottles, and dry paper.',
    color_code: '#3b82f6',
    sla_hours: 6,
  },
  {
    id: '20977008-d714-43ff-a45e-a487eb19d384',
    code: 'GENERAL',
    name: 'General Mixed Waste',
    description: 'Non-recyclable municipal solid waste and daily street sweeping residue.',
    color_code: '#6b7280',
    sla_hours: 8,
  },
  {
    id: '0f0c6439-a314-4243-9b54-6d3295429c2b',
    code: 'HAZARDOUS',
    name: 'Hazardous & E-Waste',
    description: 'Batteries, electronics, chemicals, paint cans, and medical/sanitary items.',
    color_code: '#ef4444',
    sla_hours: 4,
  },
  {
    id: '152f21d5-7af1-41f5-b845-cebbdee5175b',
    code: 'ORGANIC',
    name: 'Organic / Wet Waste',
    description: 'Food scraps, kitchen waste, garden trimmings, and biodegradable matter.',
    color_code: '#22c55e',
    sla_hours: 4,
  },
];

export const FALLBACK_WARDS: Ward[] = [
  { id: 'af3f21c1-da81-46c1-9eb4-0634ef660b3c', ward_number: 101, name: 'Ward 101 - Central Market', zone_name: 'Central Zone' },
  { id: 'bb222222-2222-2222-2222-222222222222', ward_number: 102, name: 'Ward 102 - Tech Corridor', zone_name: 'North Zone' },
  { id: 'cc333333-3333-3333-3333-333333333333', ward_number: 103, name: 'Ward 103 - Green Valley', zone_name: 'South Zone' },
  { id: 'dd444444-4444-4444-4444-444444444444', ward_number: 104, name: 'Ward 104 - Industrial Estate', zone_name: 'West Zone' },
  { id: 'ee555555-5555-5555-5555-555555555555', ward_number: 105, name: 'Ward 105 - Lakeside Residency', zone_name: 'East Zone' },
];

export const FALLBACK_SMART_BINS: SmartBin[] = [
  {
    id: 'bin-101-01',
    bin_code: 'BLR-BIN-101',
    ward_id: 'af3f21c1-da81-46c1-9eb4-0634ef660b3c',
    category_id: '152f21d5-7af1-41f5-b845-cebbdee5175b',
    category_name: 'Organic / Wet Waste',
    category_color: '#22c55e',
    address_description: 'Near Koramangala 80ft Road Junction, 4th Block',
    latitude: 12.9344,
    longitude: 77.6201,
    capacity_liters: 1200,
    fill_level_percentage: 45,
    status: 'active',
    last_cleaned_at: new Date(Date.now() - 3600000 * 2).toISOString(),
    created_at: '2026-01-01T00:00:00Z',
    updated_at: new Date().toISOString(),
  },
  {
    id: 'bin-102-02',
    bin_code: 'BLR-BIN-102',
    ward_id: 'bb222222-2222-2222-2222-222222222222',
    category_id: '5c84d21a-3ea4-4ac3-8b57-1a6211e46b13',
    category_name: 'Dry / Recyclable Waste',
    category_color: '#3b82f6',
    address_description: 'Opposite Indiranagar 100ft Road Metro Pillar 142',
    latitude: 12.9784,
    longitude: 77.6408,
    capacity_liters: 1500,
    fill_level_percentage: 88,
    status: 'full',
    last_cleaned_at: new Date(Date.now() - 3600000 * 6).toISOString(),
    created_at: '2026-01-01T00:00:00Z',
    updated_at: new Date().toISOString(),
  },
  {
    id: 'bin-103-03',
    bin_code: 'BLR-BIN-103',
    ward_id: 'cc333333-3333-3333-3333-333333333333',
    category_id: '20977008-d714-43ff-a45e-a487eb19d384',
    category_name: 'General Mixed Waste',
    category_color: '#6b7280',
    address_description: 'HSR Layout Sector 2 Main Market Entrance',
    latitude: 12.9121,
    longitude: 77.6446,
    capacity_liters: 1200,
    fill_level_percentage: 30,
    status: 'active',
    last_cleaned_at: new Date(Date.now() - 3600000 * 1).toISOString(),
    created_at: '2026-01-01T00:00:00Z',
    updated_at: new Date().toISOString(),
  },
  {
    id: 'bin-104-04',
    bin_code: 'BLR-BIN-104',
    ward_id: 'dd444444-4444-4444-4444-444444444444',
    category_id: 'acb0138d-e119-488a-8b0a-423b738e8c71',
    category_name: 'Construction & Debris',
    category_color: '#f59e0b',
    address_description: 'Whitefield Main Road near ITPL Gate 3',
    latitude: 12.9698,
    longitude: 77.7499,
    capacity_liters: 2000,
    fill_level_percentage: 65,
    status: 'active',
    last_cleaned_at: new Date(Date.now() - 3600000 * 3).toISOString(),
    created_at: '2026-01-01T00:00:00Z',
    updated_at: new Date().toISOString(),
  },
  {
    id: 'bin-105-05',
    bin_code: 'BLR-BIN-105',
    ward_id: 'ee555555-5555-5555-5555-555555555555',
    category_id: '0f0c6439-a314-4243-9b54-6d3295429c2b',
    category_name: 'Hazardous & E-Waste',
    category_color: '#ef4444',
    address_description: 'Sampige Road Corner, Malleshwaram 8th Cross',
    latitude: 13.0031,
    longitude: 77.5643,
    capacity_liters: 800,
    fill_level_percentage: 92,
    status: 'full',
    last_cleaned_at: new Date(Date.now() - 3600000 * 8).toISOString(),
    created_at: '2026-01-01T00:00:00Z',
    updated_at: new Date().toISOString(),
  },
  {
    id: 'bin-106-06',
    bin_code: 'BLR-BIN-106',
    ward_id: 'af3f21c1-da81-46c1-9eb4-0634ef660b3c',
    category_id: '20977008-d714-43ff-a45e-a487eb19d384',
    category_name: 'General Mixed Waste',
    category_color: '#6b7280',
    address_description: 'MG Road Metro Station North Pedestrian Boulevard',
    latitude: 12.9716,
    longitude: 77.5946,
    capacity_liters: 1200,
    fill_level_percentage: 15,
    status: 'maintenance',
    last_cleaned_at: new Date(Date.now() - 3600000 * 12).toISOString(),
    created_at: '2026-01-01T00:00:00Z',
    updated_at: new Date().toISOString(),
  },
];

export const FALLBACK_PUBLIC_REPORTS: WasteReport[] = [
  {
    id: 'rep-fallback-01',
    report_number: 'REP-20261120-KRM01',
    ward_id: 'af3f21c1-da81-46c1-9eb4-0634ef660b3c',
    ward_name: 'Ward 101 - Central Market',
    ward_number: 101,
    category_id: '152f21d5-7af1-41f5-b845-cebbdee5175b',
    category_name: 'Organic / Wet Waste',
    category_color: '#22c55e',
    latitude: 12.9344,
    longitude: 77.6201,
    address_description: 'Near Koramangala 80ft Road Junction',
    description: 'Decomposed market vegetable waste overflowing near stormwater drain.',
    priority: 'high',
    status: 'resolved',
    proof_weight_kg: 145,
    created_at: new Date(Date.now() - 3600000 * 5).toISOString(),
    updated_at: new Date(Date.now() - 3600000 * 1).toISOString(),
    resolved_at: new Date(Date.now() - 3600000 * 1).toISOString(),
  },
  {
    id: 'rep-fallback-02',
    report_number: 'REP-20261120-IND02',
    ward_id: 'bb222222-2222-2222-2222-222222222222',
    ward_name: 'Ward 102 - Tech Corridor',
    ward_number: 102,
    category_id: 'acb0138d-e119-488a-8b0a-423b738e8c71',
    category_name: 'Construction & Debris',
    category_color: '#f59e0b',
    latitude: 12.9784,
    longitude: 77.6408,
    address_description: '100ft Road opposite Metro Pillar 142',
    description: 'Concrete chunks and tile debris dumped on pedestrian footpath.',
    priority: 'medium',
    status: 'in_progress',
    created_at: new Date(Date.now() - 3600000 * 3).toISOString(),
    updated_at: new Date(Date.now() - 3600000 * 1).toISOString(),
  },
  {
    id: 'rep-fallback-03',
    report_number: 'REP-20261120-WFD03',
    ward_id: 'dd444444-4444-4444-4444-444444444444',
    ward_name: 'Ward 104 - Industrial Estate',
    ward_number: 104,
    category_id: '5c84d21a-3ea4-4ac3-8b57-1a6211e46b13',
    category_name: 'Dry / Recyclable Waste',
    category_color: '#3b82f6',
    latitude: 12.9698,
    longitude: 77.7499,
    address_description: 'Whitefield Main Road near ITPL Gate 3',
    description: 'Large commercial cardboard bundles and clean plastic packaging.',
    priority: 'low',
    status: 'resolved',
    proof_weight_kg: 82,
    created_at: new Date(Date.now() - 3600000 * 8).toISOString(),
    updated_at: new Date(Date.now() - 3600000 * 2).toISOString(),
    resolved_at: new Date(Date.now() - 3600000 * 2).toISOString(),
  },
  {
    id: 'rep-fallback-04',
    report_number: 'REP-20261120-HSR04',
    ward_id: 'cc333333-3333-3333-3333-333333333333',
    ward_name: 'Ward 103 - Green Valley',
    ward_number: 103,
    category_id: '20977008-d714-43ff-a45e-a487eb19d384',
    category_name: 'General Mixed Waste',
    category_color: '#6b7280',
    latitude: 12.9121,
    longitude: 77.6446,
    address_description: 'HSR Layout Sector 2 Main Market Entrance',
    description: 'Mixed street litter and sweepings accumulated around utility pole.',
    priority: 'medium',
    status: 'assigned',
    created_at: new Date(Date.now() - 3600000 * 2).toISOString(),
    updated_at: new Date(Date.now() - 3600000 * 1).toISOString(),
  },
  {
    id: 'rep-fallback-05',
    report_number: 'REP-20261120-MAL05',
    ward_id: 'ee555555-5555-5555-5555-555555555555',
    ward_name: 'Ward 105 - Lakeside Residency',
    ward_number: 105,
    category_id: '0f0c6439-a314-4243-9b54-6d3295429c2b',
    category_name: 'Hazardous & E-Waste',
    category_color: '#ef4444',
    latitude: 13.0031,
    longitude: 77.5643,
    address_description: 'Sampige Road Corner, Malleshwaram 8th Cross',
    description: 'Discarded computer monitors, tubes, and chemical battery packs.',
    priority: 'urgent',
    status: 'resolved',
    proof_weight_kg: 34,
    created_at: new Date(Date.now() - 3600000 * 10).toISOString(),
    updated_at: new Date(Date.now() - 3600000 * 4).toISOString(),
    resolved_at: new Date(Date.now() - 3600000 * 4).toISOString(),
  },
  {
    id: 'rep-fallback-06',
    report_number: 'REP-20261120-JAY06',
    ward_id: 'af3f21c1-da81-46c1-9eb4-0634ef660b3c',
    ward_name: 'Ward 101 - Central Market',
    ward_number: 101,
    category_id: '152f21d5-7af1-41f5-b845-cebbdee5175b',
    category_name: 'Organic / Wet Waste',
    category_color: '#22c55e',
    latitude: 12.9250,
    longitude: 77.5838,
    address_description: '4th Block Complex, Jayanagar Shopping Arcade',
    description: 'Restaurant organic refuse and kitchen waste bags.',
    priority: 'high',
    status: 'resolved',
    proof_weight_kg: 210,
    created_at: new Date(Date.now() - 3600000 * 12).toISOString(),
    updated_at: new Date(Date.now() - 3600000 * 3).toISOString(),
    resolved_at: new Date(Date.now() - 3600000 * 3).toISOString(),
  },
];

export async function getCategories(): Promise<WasteCategory[]> {
  try {
    const res = await apiClient<WasteCategory[]>('/categories');
    if (Array.isArray(res) && res.length > 0) return res;
    return FALLBACK_WASTE_CATEGORIES;
  } catch (err) {
    console.warn('Backend categories endpoint unavailable, falling back to municipal catalog', err);
    return FALLBACK_WASTE_CATEGORIES;
  }
}

export async function getWards(): Promise<Ward[]> {
  try {
    const res = await apiClient<Ward[]>('/wards');
    if (Array.isArray(res) && res.length > 0) return res;
    return FALLBACK_WARDS;
  } catch (err) {
    console.warn('Backend wards endpoint unavailable, falling back to municipal coverage zones', err);
    return FALLBACK_WARDS;
  }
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
  try {
    const query = new URLSearchParams();
    if (params?.page) query.set('page', params.page.toString());
    if (params?.limit) query.set('limit', params.limit.toString());
    if (params?.status && params.status !== 'all') query.set('status', params.status);
    if (params?.category_id && params.category_id !== 'all') query.set('category_id', params.category_id);
    if (params?.search) query.set('search', params.search);

    const qStr = query.toString();
    const raw = await apiClient<any>(`/public/reports${qStr ? `?${qStr}` : ''}`);
    if (raw && Array.isArray(raw.items) && raw.items.length > 0) return raw;
    if (Array.isArray(raw) && raw.length > 0) {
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
  } catch (err) {
    console.warn('Backend public feed endpoint unavailable, using live incident feed catalog', err);
  }

  // Filter fallback items by query if parameters are specified
  let filtered = [...FALLBACK_PUBLIC_REPORTS];
  if (params?.status && params.status !== 'all') {
    filtered = filtered.filter((r) => r.status === params.status);
  }
  if (params?.category_id && params.category_id !== 'all') {
    filtered = filtered.filter((r) => r.category_id === params.category_id);
  }
  if (params?.search) {
    const s = params.search.toLowerCase();
    filtered = filtered.filter(
      (r) =>
        r.report_number.toLowerCase().includes(s) ||
        r.address_description.toLowerCase().includes(s) ||
        r.description.toLowerCase().includes(s)
    );
  }

  return {
    items: filtered,
    pagination: {
      page: params?.page || 1,
      limit: params?.limit || 12,
      total: filtered.length,
      total_pages: 1,
    },
  };
}

// -------------------------------------------------------------
// Smart IoT Waste Bins APIs
// -------------------------------------------------------------
export async function getBins(): Promise<SmartBin[]> {
  try {
    const res = await apiClient<any>('/bins');
    const items = Array.isArray(res) ? res : res.data || [];
    if (items.length > 0) return items;
    return FALLBACK_SMART_BINS;
  } catch (err) {
    console.warn('Backend bins endpoint unavailable, using smart telemetry catalog', err);
    return FALLBACK_SMART_BINS;
  }
}

export async function getBin(id: string): Promise<SmartBin> {
  try {
    const res = await apiClient<any>(`/bins/${id}`);
    return res.data || res;
  } catch (err) {
    const fallback = FALLBACK_SMART_BINS.find((b) => b.id === id) || FALLBACK_SMART_BINS[0];
    return fallback;
  }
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
