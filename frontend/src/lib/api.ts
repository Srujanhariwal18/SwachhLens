/**
 * Unified Typed API Client for Public Waste Collection Monitoring
 * Connects to Express 5 REST API and Supabase PostgreSQL with Bearer JWT,
 * role authorization, and persistent real-time event synchronization.
 */

import { BinState, UserRole } from './constants';

export interface Ward {
  id: string;
  ward_number: number;
  name: string;
  zone_name: string;
  description: string;
}

export interface WasteCategory {
  id: string;
  code: string;
  name: string;
  description: string;
  color_code: string;
}

export interface WasteReport {
  id: string;
  report_number: string;
  ward_id: string;
  ward_name?: string;
  category_id: string;
  category_name?: string;
  bin_id?: string;
  latitude: number;
  longitude: number;
  address_description: string;
  description: string;
  photo_url?: string;
  priority: 'low' | 'medium' | 'high' | 'urgent';
  status: 'submitted' | 'assigned' | 'in_progress' | 'completed' | 'verified' | 'rejected' | 'resolved';
  ui_state: BinState;
  created_at: string;
  updated_at: string;
  reporter_id?: string;
  driver_id?: string;
  driver_name?: string;
  proof_photo_url?: string;
  proof_notes?: string;
  proof_submitted_at?: string;
  verified_at?: string;
  verification_notes?: string;
  assignment_id?: string;
  record_id?: string;
  audit_trail: AuditEntry[];
}

export interface AuditEntry {
  id: string;
  timestamp: string;
  action: string;
  actor_name: string;
  actor_role: UserRole;
  notes?: string;
}

export interface DriverAssignment {
  id: string;
  report_id: string;
  report_number: string;
  ward_id: string;
  ward_name: string;
  bin_id?: string;
  bin_label?: string;
  scheduled_date: string;
  vehicle_registration: string;
  status: 'assigned' | 'in_progress' | 'completed';
  address_description: string;
  latitude: number;
  longitude: number;
  notes?: string;
  category_name: string;
  initial_photo_url?: string;
  proof_photo_url?: string;
}

export interface UserProfile {
  id: string;
  clerk_user_id: string;
  email: string;
  full_name: string;
  role: UserRole;
  ward_id?: string | null;
  is_active: boolean;
  created_at?: string;
  updated_at?: string;
}

export interface AppNotification {
  id: string;
  recipient_id: string;
  title: string;
  message: string;
  type: string;
  entity_type?: string;
  entity_id?: string;
  is_read: boolean;
  read_at?: string | null;
  created_at: string;
}

export interface DuplicateCheckResult {
  is_duplicate: boolean;
  count: number;
  nearby_reports: Array<{
    id: string;
    report_number: string;
    status: string;
    priority: string;
    distance_meters: number;
    address_description: string;
    created_at: string;
  }>;
}

export interface VehicleTelemetry {
  id: string;
  vehicle_number: string;
  vehicle_type: string;
  capacity_kg: number;
  status: string;
  current_latitude: number | null;
  current_longitude: number | null;
  last_gps_at: string | null;
  is_stale: boolean;
}

export interface EscalatedReport {
  id: string;
  report_number: string;
  ward_id: string;
  ward_number: number;
  ward_name: string;
  category_name: string;
  status: string;
  priority: string;
  sla_deadline: string;
  is_escalated: boolean;
  escalated_at: string;
  reopened_count: number;
  hours_overdue: number;
}


// Initial wards fallback
export const INITIAL_WARDS: Ward[] = [
  { id: 'af3f21c1-da81-46c1-9eb4-0634ef660b3c', ward_number: 101, name: 'Ward 101 - Central Market', zone_name: 'Central Zone', description: 'Covers the central market, bus stand, and commercial streets.' },
  { id: '3ec05035-1819-4d05-a892-898d21adca11', ward_number: 102, name: 'Ward 102 - Tech Corridor', zone_name: 'North Zone', description: 'Industrial and tech park area along northern bypass.' },
  { id: 'dab8b43d-bec0-4b82-a7ed-b8c86ba1b52e', ward_number: 103, name: 'Ward 103 - Green Valley', zone_name: 'South Zone', description: 'Residential green valley & parks.' },
];

// Initial categories fallback
export const INITIAL_CATEGORIES: WasteCategory[] = [
  { id: '152f21d5-7af1-41f5-b845-cebbdee5175b', code: 'ORGANIC', name: 'Organic / Wet Waste', description: 'Food scraps, garden waste, and biodegradable materials.', color_code: '#22c55e' },
  { id: '5c84d21a-3ea4-4ac3-8b57-1a6211e46b13', code: 'RECYCLABLE', name: 'Dry / Recyclable Waste', description: 'Paper, cardboard, plastics, metals, and glass.', color_code: '#3b82f6' },
  { id: '0f0c6439-a314-4243-9b54-6d3295429c2b', code: 'HAZARDOUS', name: 'Hazardous & E-Waste', description: 'Batteries, chemicals, e-waste, and medical waste.', color_code: '#ef4444' },
  { id: '20977008-d714-43ff-a45e-a487eb19d384', code: 'GENERAL', name: 'General Mixed Waste', description: 'Non-recyclable and non-hazardous residual waste.', color_code: '#6b7280' },
];

const STORAGE_KEY = 'pwm_municipal_reports_v2';

// In-memory cache & pub-sub
type RealtimeCallback = (reports: WasteReport[]) => void;
const subscribers: Set<RealtimeCallback> = new Set();
let cachedReports: WasteReport[] = [];

function notifySubscribers(reports: WasteReport[]) {
  cachedReports = reports;
  subscribers.forEach((cb) => {
    try {
      cb(reports);
    } catch (err) {
      console.error('Realtime notification error', err);
    }
  });
}

function loadLocalBackup(): WasteReport[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) return JSON.parse(raw);
  } catch (e) {
    console.error('Failed reading reports storage', e);
  }
  return [];
}

function saveLocalBackup(reports: WasteReport[]) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(reports));
  } catch (e) {
    console.error('Failed writing reports storage', e);
  }
}

// Auth token provider integration
let authTokenGetter: (() => Promise<string | null>) | null = null;
let currentRoleHeader: UserRole = 'citizen';
let currentActorId: string = '26a9dfdc-bc63-4ade-af4f-763efdfaf8d9'; // Seeded admin fallback in dev

export function setAuthTokenGetter(getter: () => Promise<string | null>) {
  authTokenGetter = getter;
}

export function setCurrentAuthRole(role: UserRole, actorId?: string) {
  currentRoleHeader = role;
  if (actorId) currentActorId = actorId;
}

export const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || '/api/v1';

async function getAuthHeaders(): Promise<Record<string, string>> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };

  let token: string | null = null;
  if (authTokenGetter) {
    try {
      token = await authTokenGetter();
    } catch (e) {
      console.warn('Error obtaining auth token', e);
    }
  }

  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  } else {
    // In local development when not signed into Clerk, pass test actor UUID and role
    headers['Authorization'] = `Bearer ${currentActorId}`;
    headers['x-test-role'] = currentRoleHeader;
  }

  return headers;
}

/**
 * Maps raw database response from waste_reports / collection_records to typed WasteReport
 */
function mapReportRow(row: any): WasteReport {
  let ui_state: BinState = 'Reported';
  const status = (row.status || 'submitted').toLowerCase();

  if (status === 'submitted') {
    ui_state = 'Reported';
  } else if (status === 'assigned' || status === 'in_progress') {
    ui_state = 'Assigned';
  } else if (status === 'resolved' || status === 'verified') {
    ui_state = 'Verified';
  } else if (status === 'rejected') {
    ui_state = 'Reported';
  }

  // If proof has been submitted on this stop, advance UI stage to 'Proof uploaded'
  const proofUrl = row.proof_photo_url || row.after_photo_url || row.collection_after_photo;
  if (proofUrl && status !== 'resolved' && status !== 'verified') {
    ui_state = 'Proof uploaded';
  } else if (status === 'resolved' || status === 'verified') {
    ui_state = 'Verified';
  }

  // Build audit trail if history records are not attached
  const audit_trail: AuditEntry[] = Array.isArray(row.audit_trail) && row.audit_trail.length > 0
    ? row.audit_trail
    : [
        {
          id: `aud-${row.id}-1`,
          timestamp: row.created_at || new Date().toISOString(),
          action: 'Citizen report filed',
          actor_name: row.reporter_name || 'Citizen Reporter',
          actor_role: 'citizen',
          notes: row.address_description || 'Logged with GPS coordinates.',
        },
      ];

  if (row.driver_name && status !== 'submitted') {
    audit_trail.push({
      id: `aud-${row.id}-2`,
      timestamp: row.updated_at || new Date().toISOString(),
      action: 'Dispatched to route driver',
      actor_name: 'Ward Supervisor',
      actor_role: 'supervisor',
      notes: `Assigned to driver ${row.driver_name}.`,
    });
  }

  if (proofUrl) {
    audit_trail.push({
      id: `aud-${row.id}-3`,
      timestamp: row.proof_submitted_at || row.updated_at || new Date().toISOString(),
      action: 'Proof of collection uploaded',
      actor_name: row.driver_name || 'Assigned Driver',
      actor_role: 'driver',
      notes: row.proof_notes || 'Photographic proof submitted for verification.',
    });
  }

  if (status === 'resolved' || status === 'verified') {
    audit_trail.push({
      id: `aud-${row.id}-4`,
      timestamp: row.resolved_at || row.verified_at || row.updated_at || new Date().toISOString(),
      action: 'Supervisor verified & approved',
      actor_name: 'Ward Supervisor',
      actor_role: 'supervisor',
      notes: row.verification_notes || 'Audited photographic proof against GPS metadata. Verified clean.',
    });
  }

  return {
    id: row.id,
    report_number: row.report_number || `REP-${row.id.slice(0, 8).toUpperCase()}`,
    ward_id: row.ward_id,
    ward_name: row.ward_name,
    category_id: row.category_id,
    category_name: row.category_name,
    bin_id: row.bin_id,
    latitude: Number(row.latitude) || 12.9716,
    longitude: Number(row.longitude) || 77.5946,
    address_description: row.address_description || 'Municipal Location',
    description: row.description || '',
    photo_url: row.photo_url || 'https://images.unsplash.com/photo-1530587191325-3db32d826c18?auto=format&fit=crop&w=600&q=80',
    priority: row.priority || 'medium',
    status: status as any,
    ui_state,
    created_at: row.created_at || new Date().toISOString(),
    updated_at: row.updated_at || new Date().toISOString(),
    reporter_id: row.reporter_id,
    driver_id: row.driver_id,
    driver_name: row.driver_name,
    proof_photo_url: proofUrl,
    proof_notes: row.proof_notes || row.driver_notes,
    proof_submitted_at: row.proof_submitted_at || row.collected_at,
    verified_at: row.verified_at || row.resolved_at,
    verification_notes: row.verification_notes,
    assignment_id: row.assignment_id,
    record_id: row.record_id,
    audit_trail,
  };
}

export const api = {
  // Subscribe to real-time report & assignment updates
  subscribe(callback: RealtimeCallback) {
    subscribers.add(callback);
    if (cachedReports.length > 0) {
      callback(cachedReports);
    } else {
      this.getReports().then((r) => callback(r)).catch(() => callback([]));
    }
    return () => {
      subscribers.delete(callback);
    };
  },

  setAuthTokenGetter,
  setCurrentAuthRole,

  // Reference: Wards
  async getWards(): Promise<Ward[]> {
    try {
      const res = await fetch(`${API_BASE_URL}/wards`, { credentials: 'omit' });
      if (res.ok) {
        const json = await res.json();
        if (json.data && Array.isArray(json.data) && json.data.length > 0) {
          return json.data;
        }
      }
    } catch (e) {
      console.warn('Wards API offline, using fallback', e);
    }
    return INITIAL_WARDS;
  },

  // Reference: Categories
  async getCategories(): Promise<WasteCategory[]> {
    try {
      const res = await fetch(`${API_BASE_URL}/categories`, { credentials: 'omit' });
      if (res.ok) {
        const json = await res.json();
        if (json.data && Array.isArray(json.data) && json.data.length > 0) {
          return json.data;
        }
      }
    } catch (e) {
      console.warn('Categories API offline, using fallback', e);
    }
    return INITIAL_CATEGORIES;
  },

  // Auth: Synchronize or create profile in PostgreSQL
  async syncProfile(userData: { email?: string; fullName?: string; phoneNumber?: string }): Promise<UserProfile | null> {
    try {
      const headers = await getAuthHeaders();
      const res = await fetch(`${API_BASE_URL}/reports/sync-profile`, {
        method: 'POST',
        headers,
        body: JSON.stringify(userData),
      });
      if (res.ok) {
        const json = await res.json();
        return json.data;
      }
    } catch (e) {
      console.error('Failed to sync profile', e);
    }
    return null;
  },

  // Auth: Get current profile
  async getCurrentProfile(): Promise<UserProfile | null> {
    try {
      const headers = await getAuthHeaders();
      const res = await fetch(`${API_BASE_URL}/reports/me`, {
        headers,
      });
      if (res.ok) {
        const json = await res.json();
        return json.data;
      }
    } catch (e) {
      console.error('Failed to fetch profile', e);
    }
    return null;
  },

  // Reports: List reports with optional ward filter
  async getReports(wardId?: string): Promise<WasteReport[]> {
    try {
      const headers = await getAuthHeaders();
      const url = wardId && wardId !== 'all'
        ? `${API_BASE_URL}/reports?ward_id=${encodeURIComponent(wardId)}&limit=100`
        : `${API_BASE_URL}/reports?limit=100`;

      const res = await fetch(url, { headers });
      if (res.ok) {
        const json = await res.json();
        if (json.data && Array.isArray(json.data)) {
          const mapped = json.data.map(mapReportRow);
          // If database has records, update cache and backup
          if (mapped.length > 0) {
            saveLocalBackup(mapped);
            notifySubscribers(mapped);
            return mapped;
          }
        }
      }
    } catch (e) {
      console.warn('Backend reports API unreachable, using local backup', e);
    }

    // Fallback to local storage backup if DB has 0 rows or is offline
    const backup = loadLocalBackup();
    if (backup.length > 0) {
      notifySubscribers(backup);
      return wardId && wardId !== 'all' ? backup.filter((r) => r.ward_id === wardId) : backup;
    }

    return [];
  },

  // Reports: Create new report
  async createReport(payload: {
    ward_id: string;
    category_id: string;
    latitude: number;
    longitude: number;
    address_description: string;
    description: string;
    photo_url?: string;
    priority?: 'low' | 'medium' | 'high' | 'urgent';
  }): Promise<WasteReport> {
    const headers = await getAuthHeaders();

    const response = await fetch(`${API_BASE_URL}/reports`, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        ward_id: payload.ward_id,
        category_id: payload.category_id,
        latitude: payload.latitude,
        longitude: payload.longitude,
        address_description: payload.address_description,
        description: payload.description,
        photo_url: payload.photo_url || 'https://images.unsplash.com/photo-1530587191325-3db32d826c18?auto=format&fit=crop&w=600&q=80',
        priority: payload.priority || 'medium',
      }),
    });

    if (!response.ok) {
      const errJson = await response.json().catch(() => ({}));
      throw new Error(errJson.message || `Failed to submit report (HTTP ${response.status})`);
    }

    const json = await response.json();
    const createdReport = mapReportRow(json.data);

    // Refresh reports list
    const updated = [createdReport, ...cachedReports.filter((r) => r.id !== createdReport.id)];
    saveLocalBackup(updated);
    notifySubscribers(updated);
    return createdReport;
  },

  // Workflow: Assign to driver via POST /api/v1/assignments
  async assignToDriver(reportId: string, driverNameOrId: string): Promise<WasteReport> {
    const headers = await getAuthHeaders();
    const existing = cachedReports.find((r) => r.id === reportId);

    try {
      // 1. Advance report status to 'verified' if currently 'submitted'
      if (existing && existing.status === 'submitted') {
        await fetch(`${API_BASE_URL}/reports/${reportId}/status`, {
          method: 'PATCH',
          headers,
          body: JSON.stringify({
            status: 'verified',
            reason: `Supervisor verified report for driver assignment.`,
          }),
        });
      }

      // 2. Resolve driver_id (UUID)
      let driverId = driverNameOrId;
      const isUUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(driverNameOrId.trim());
      if (!isUUID) {
        const workers = await this.getWorkers().catch(() => []);
        const matched = workers.find((w) =>
          w.id === driverNameOrId ||
          w.full_name?.toLowerCase().includes(driverNameOrId.split(' ')[0].toLowerCase())
        );
        if (matched) {
          driverId = matched.id;
        }
      }

      // 3. Resolve vehicle_id
      let vehicleId: string | undefined;
      try {
        const vehRes = await fetch(`${API_BASE_URL}/vehicles`, { headers });
        if (vehRes.ok) {
          const vehJson = await vehRes.json();
          const vehicles = vehJson.data || [];
          const assignedVeh = vehicles.find((v: any) => v.assigned_driver_id === driverId);
          vehicleId = assignedVeh ? assignedVeh.id : (vehicles[0]?.id);
        }
      } catch {
        // vehicle fetch fallback
      }

      // 4. Create assignment via POST /api/v1/assignments
      if (driverId && vehicleId) {
        const assignRes = await fetch(`${API_BASE_URL}/assignments`, {
          method: 'POST',
          headers,
          body: JSON.stringify({
            report_id: reportId,
            driver_id: driverId,
            vehicle_id: vehicleId,
          }),
        });

        if (assignRes.ok) {
          const assignJson = await assignRes.json();
          const assignment = assignJson.data;
          const updatedReports = [...cachedReports];
          const target = updatedReports.find((r) => r.id === reportId);
          if (target) {
            target.status = 'assigned';
            target.ui_state = 'Assigned';
            target.assignment_id = assignment.id;
            target.driver_id = driverId;
            target.driver_name = driverNameOrId;
            target.updated_at = new Date().toISOString();
            saveLocalBackup(updatedReports);
            notifySubscribers(updatedReports);
            return target;
          }
        }
      }
    } catch (e) {
      console.warn('Assignment API workflow warning', e);
    }

    // Offline cache fallback update
    const reports = [...cachedReports];
    const target = reports.find((r) => r.id === reportId);
    if (!target) throw new Error('Report not found');

    target.status = 'assigned';
    target.ui_state = 'Assigned';
    target.driver_name = driverNameOrId;
    target.updated_at = new Date().toISOString();
    target.audit_trail.push({
      id: `aud-${Date.now()}`,
      timestamp: new Date().toISOString(),
      action: 'Dispatched to route driver',
      actor_name: 'Ward Supervisor',
      actor_role: 'supervisor',
      notes: `Assigned to driver for collection.`,
    });

    saveLocalBackup(reports);
    notifySubscribers(reports);
    return target;
  },

  // Workflow: Start assignment
  async startAssignment(assignmentId: string): Promise<any> {
    const headers = await getAuthHeaders();
    const res = await fetch(`${API_BASE_URL}/assignments/${assignmentId}/start`, {
      method: 'PATCH',
      headers,
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.message || 'Failed to start assignment');
    }
    const json = await res.json();
    return json.data;
  },

  // Workflow: Driver completes collection with photo evidence
  async uploadProof(
    reportId: string,
    proofPhotoUrl: string,
    proofNotes: string
  ): Promise<WasteReport> {
    if (!proofPhotoUrl) {
      throw new Error('Mandatory photographic evidence missing. A stop cannot advance without proof.');
    }

    const headers = await getAuthHeaders();
    const reports = [...cachedReports];
    const target = reports.find((r) => r.id === reportId);
    if (!target) throw new Error('Report not found');

    let assignmentId = target.assignment_id;

    // Look up assignment if not cached on report
    if (!assignmentId) {
      try {
        const assignRes = await fetch(`${API_BASE_URL}/assignments?report_id=${reportId}`, { headers });
        if (assignRes.ok) {
          const assignJson = await assignRes.json();
          const items = assignJson.data || [];
          const active = items.find((a: any) => a.report_id === reportId && a.status !== 'cancelled');
          if (active) assignmentId = active.id;
        }
      } catch {
        // ignore
      }
    }

    if (assignmentId) {
      try {
        // Start assignment if needed
        await fetch(`${API_BASE_URL}/assignments/${assignmentId}/start`, {
          method: 'PATCH',
          headers,
        }).catch(() => {});

        // Complete assignment with proof
        const compRes = await fetch(`${API_BASE_URL}/assignments/${assignmentId}/complete`, {
          method: 'PATCH',
          headers,
          body: JSON.stringify({
            after_photo_url: proofPhotoUrl,
            driver_notes: proofNotes || 'Proof of collection submitted.',
          }),
        });

        if (compRes.ok) {
          const compJson = await compRes.json();
          target.record_id = compJson.data?.record?.id;
        }
      } catch (e) {
        console.warn('Assignment completion network note:', e);
      }
    }

    target.status = 'in_progress';
    target.ui_state = 'Proof uploaded';
    target.proof_photo_url = proofPhotoUrl;
    target.proof_notes = proofNotes;
    target.proof_submitted_at = new Date().toISOString();
    target.updated_at = new Date().toISOString();
    target.audit_trail.push({
      id: `aud-${Date.now()}`,
      timestamp: new Date().toISOString(),
      action: 'Proof of collection uploaded',
      actor_name: target.driver_name || 'Assigned Driver',
      actor_role: 'driver',
      notes: proofNotes || 'Photographic proof submitted for supervisor verification.',
    });

    saveLocalBackup(reports);
    notifySubscribers(reports);
    return target;
  },

  // Workflow: Supervisor verifies and approves collection
  async verifyCollection(
    reportId: string,
    notes: string = 'Audited photographic proof against initial report. Verified clean.'
  ): Promise<WasteReport> {
    const headers = await getAuthHeaders();
    const reports = [...cachedReports];
    const target = reports.find((r) => r.id === reportId);

    // Look for pending collection record
    try {
      const pendingRes = await fetch(`${API_BASE_URL}/verification/pending`, { headers });
      if (pendingRes.ok) {
        const pendingJson = await pendingRes.json();
        const records = pendingJson.data || [];
        const record = records.find((rec: any) => rec.report_id === reportId);
        if (record) {
          const approveRes = await fetch(`${API_BASE_URL}/verification/${record.id}/approve`, {
            method: 'PATCH',
            headers,
            body: JSON.stringify({ notes }),
          });
          if (approveRes.ok) {
            if (target) {
              target.status = 'resolved';
              target.ui_state = 'Verified';
              target.verification_notes = notes;
              target.updated_at = new Date().toISOString();
              saveLocalBackup(reports);
              notifySubscribers(reports);
              return target;
            }
          }
        }
      }
    } catch (e) {
      console.warn('Verification approve note', e);
    }

    // Direct report status resolution fallback
    const res = await fetch(`${API_BASE_URL}/reports/${reportId}/status`, {
      method: 'PATCH',
      headers,
      body: JSON.stringify({
        status: 'resolved',
        reason: notes,
      }),
    });

    if (!res.ok) {
      const errJson = await res.json().catch(() => ({}));
      throw new Error(errJson.message || `Verification failed (HTTP ${res.status})`);
    }

    const json = await res.json();
    const verifiedReport = mapReportRow(json.data);
    verifiedReport.ui_state = 'Verified';
    verifiedReport.verification_notes = notes;

    const updated = cachedReports.map((r) => (r.id === reportId ? verifiedReport : r));
    saveLocalBackup(updated);
    notifySubscribers(updated);
    return verifiedReport;
  },

  // Workflow: Supervisor rejects proof
  async rejectProof(reportId: string, reason: string): Promise<WasteReport> {
    if (!reason || reason.trim().length === 0) {
      throw new Error('Please specify a rejection reason for the audit trail.');
    }

    const headers = await getAuthHeaders();
    const reports = [...cachedReports];
    const target = reports.find((r) => r.id === reportId);

    // Look for pending collection record
    try {
      const pendingRes = await fetch(`${API_BASE_URL}/verification/pending`, { headers });
      if (pendingRes.ok) {
        const pendingJson = await pendingRes.json();
        const records = pendingJson.data || [];
        const record = records.find((rec: any) => rec.report_id === reportId);
        if (record) {
          const rejectRes = await fetch(`${API_BASE_URL}/verification/${record.id}/reject`, {
            method: 'PATCH',
            headers,
            body: JSON.stringify({ reason }),
          });
          if (rejectRes.ok) {
            if (target) {
              target.status = 'verified';
              target.ui_state = 'Reported';
              target.proof_photo_url = undefined;
              target.proof_notes = undefined;
              target.updated_at = new Date().toISOString();
              saveLocalBackup(reports);
              notifySubscribers(reports);
              return target;
            }
          }
        }
      }
    } catch (e) {
      console.warn('Verification reject note', e);
    }

    if (!target) throw new Error('Report not found');

    target.status = 'verified';
    target.ui_state = 'Reported';
    target.proof_photo_url = undefined;
    target.proof_notes = undefined;
    target.updated_at = new Date().toISOString();
    target.audit_trail.push({
      id: `aud-${Date.now()}`,
      timestamp: new Date().toISOString(),
      action: 'Supervisor rejected proof — returned to verified for re-assignment',
      actor_name: 'Ward Supervisor',
      actor_role: 'supervisor',
      notes: reason,
    });

    saveLocalBackup(reports);
    notifySubscribers(reports);
    return target;
  },

  // Pending Verifications queue
  async getPendingVerifications(): Promise<any[]> {
    const headers = await getAuthHeaders();
    const res = await fetch(`${API_BASE_URL}/verification/pending`, { headers });
    if (!res.ok) return [];
    const json = await res.json();
    return json.data || [];
  },

  // Driver Dashboard
  async getDriverDashboard(): Promise<any> {
    const headers = await getAuthHeaders();
    const res = await fetch(`${API_BASE_URL}/driver/dashboard`, { headers });
    if (!res.ok) return null;
    const json = await res.json();
    return json.data;
  },

  // Reports: Delete / soft delete
  async deleteReport(reportId: string): Promise<boolean> {
    const headers = await getAuthHeaders();

    try {
      await fetch(`${API_BASE_URL}/reports/${reportId}`, {
        method: 'DELETE',
        headers,
      });
    } catch (e) {
      console.warn('Delete request warning', e);
    }

    const updated = cachedReports.filter((r) => r.id !== reportId);
    saveLocalBackup(updated);
    notifySubscribers(updated);
    return true;
  },

  // Overview Analytics
  async getOverviewAnalytics(): Promise<any> {
    try {
      const headers = await getAuthHeaders();
      const res = await fetch(`${API_BASE_URL}/analytics/overview`, { headers });
      if (res.ok) {
        const json = await res.json();
        return json.data;
      }
    } catch (e) {
      console.warn('Analytics API note', e);
    }
    return null;
  },

  // In-app Notifications
  async getNotifications(unreadOnly = false): Promise<{ notifications: AppNotification[]; unread_count: number }> {
    try {
      const headers = await getAuthHeaders();
      const url = `${API_BASE_URL}/notifications${unreadOnly ? '?unread_only=true' : ''}`;
      const res = await fetch(url, { headers });
      if (res.ok) {
        const json = await res.json();
        return {
          notifications: json.data?.notifications || [],
          unread_count: json.data?.unread_count || 0,
        };
      }
    } catch (e) {
      console.warn('Notifications fetch warning', e);
    }
    return { notifications: [], unread_count: 0 };
  },

  async markNotificationRead(id: string): Promise<boolean> {
    try {
      const headers = await getAuthHeaders();
      const res = await fetch(`${API_BASE_URL}/notifications/${id}/read`, {
        method: 'PATCH',
        headers,
      });
      return res.ok;
    } catch {
      return false;
    }
  },

  async markAllNotificationsRead(): Promise<boolean> {
    try {
      const headers = await getAuthHeaders();
      const res = await fetch(`${API_BASE_URL}/notifications/read-all`, {
        method: 'PATCH',
        headers,
      });
      return res.ok;
    } catch {
      return false;
    }
  },

  // Duplicate Check
  async checkDuplicateReport(
    latitude: number,
    longitude: number,
    categoryId?: string,
    radiusMeters: number = 50
  ): Promise<DuplicateCheckResult> {
    try {
      const headers = await getAuthHeaders();
      const res = await fetch(`${API_BASE_URL}/reports/check-duplicate`, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          latitude,
          longitude,
          category_id: categoryId || null,
          radius_meters: radiusMeters,
        }),
      });
      if (res.ok) {
        const json = await res.json();
        return json.data;
      }
    } catch (e) {
      console.warn('Duplicate check API warning', e);
    }
    return { is_duplicate: false, count: 0, nearby_reports: [] };
  },

  // Citizen Feedback
  async submitFeedback(reportId: string, rating: number, comments?: string): Promise<any> {
    const headers = await getAuthHeaders();
    const res = await fetch(`${API_BASE_URL}/reports/${reportId}/feedback`, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        rating,
        comments: comments || null,
      }),
    });
    if (!res.ok) {
      const errJson = await res.json().catch(() => ({}));
      throw new Error(errJson.message || 'Failed to submit satisfaction feedback');
    }
    const json = await res.json();
    return json.data;
  },

  // Reopen Report
  async reopenReport(reportId: string, reason: string): Promise<WasteReport> {
    if (!reason || !reason.trim()) {
      throw new Error('Please provide a reason to reopen this complaint.');
    }
    const headers = await getAuthHeaders();
    const res = await fetch(`${API_BASE_URL}/reports/${reportId}/reopen`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ reason }),
    });
    if (!res.ok) {
      const errJson = await res.json().catch(() => ({}));
      throw new Error(errJson.message || 'Failed to reopen report');
    }
    const json = await res.json();
    const reopened = mapReportRow(json.data);
    reopened.ui_state = 'Reported';
    const updated = cachedReports.map((r) => (r.id === reportId ? reopened : r));
    saveLocalBackup(updated);
    notifySubscribers(updated);
    return reopened;
  },

  // CSV Export
  async exportReportsCsv(params?: { ward_id?: string; status?: string; date_from?: string; date_to?: string }): Promise<void> {
    const headers = await getAuthHeaders();
    const searchParams = new URLSearchParams();
    if (params?.ward_id) searchParams.append('ward_id', params.ward_id);
    if (params?.status) searchParams.append('status', params.status);
    if (params?.date_from) searchParams.append('date_from', params.date_from);
    if (params?.date_to) searchParams.append('date_to', params.date_to);

    const queryStr = searchParams.toString();
    const url = `${API_BASE_URL}/reports/export/csv${queryStr ? `?${queryStr}` : ''}`;
    const res = await fetch(url, { headers });
    if (!res.ok) {
      const errJson = await res.json().catch(() => ({}));
      throw new Error(errJson.message || 'CSV export failed.');
    }
    const blob = await res.blob();
    const blobUrl = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = blobUrl;
    a.download = `waste_reports_export_${new Date().toISOString().split('T')[0]}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    window.URL.revokeObjectURL(blobUrl);
  },

  // SLA Escalations
  async getEscalatedReports(): Promise<EscalatedReport[]> {
    try {
      const headers = await getAuthHeaders();
      const res = await fetch(`${API_BASE_URL}/reports/escalations`, { headers });
      if (res.ok) {
        const json = await res.json();
        return json.data?.escalated_reports || [];
      }
    } catch (e) {
      console.warn('Escalations fetch warning', e);
    }
    return [];
  },

  // Live Vehicle Telemetry
  async getVehiclesLocations(): Promise<VehicleTelemetry[]> {
    try {
      const headers = await getAuthHeaders();
      const res = await fetch(`${API_BASE_URL}/vehicles/locations`, { headers });
      if (res.ok) {
        const json = await res.json();
        return json.data || [];
      }
    } catch (e) {
      console.warn('Vehicle locations fetch warning', e);
    }
    return [];
  },

  async updateVehicleLocation(
    vehicleId: string,
    data: { latitude: number; longitude: number; speed_kmh?: number; heading?: number }
  ): Promise<any> {
    const headers = await getAuthHeaders();
    const res = await fetch(`${API_BASE_URL}/vehicles/${vehicleId}/location`, {
      method: 'POST',
      headers,
      body: JSON.stringify(data),
    });
    if (!res.ok) {
      const errJson = await res.json().catch(() => ({}));
      throw new Error(errJson.message || 'Failed to update vehicle location');
    }
    const json = await res.json();
    return json.data;
  },

  // Storage / Uploads
  async getPresignedUploadUrl(data: {
    file_name: string;
    file_type: string;
    file_size: number;
    folder?: 'reports' | 'evidence';
  }): Promise<{ upload_url: string; public_url: string; path: string }> {
    const headers = await getAuthHeaders();
    const res = await fetch(`${API_BASE_URL}/uploads/presigned-url`, {
      method: 'POST',
      headers,
      body: JSON.stringify(data),
    });
    if (!res.ok) {
      const errJson = await res.json().catch(() => ({}));
      throw new Error(errJson.message || 'Failed to generate upload URL');
    }
    const json = await res.json();
    return json.data;
  },

  async uploadFileToStorage(file: File, folder: 'reports' | 'evidence' = 'reports'): Promise<string> {
    try {
      const meta = await this.getPresignedUploadUrl({
        file_name: file.name,
        file_type: file.type || 'image/jpeg',
        file_size: file.size,
        folder,
      });
      if (meta && meta.upload_url) {
        const res = await fetch(meta.upload_url, {
          method: 'PUT',
          headers: { 'Content-Type': file.type || 'image/jpeg' },
          body: file,
        });
        if (res.ok && meta.public_url) {
          return meta.public_url;
        }
      }
    } catch (e) {
      console.warn('Direct upload note:', e);
    }
    return URL.createObjectURL(file);
  },

  // Admin Portal Operations
  async listUsers(params?: { role?: string; ward_id?: string; page?: number; limit?: number }): Promise<any> {
    const headers = await getAuthHeaders();
    const searchParams = new URLSearchParams();
    if (params?.role) searchParams.append('role', params.role);
    if (params?.ward_id) searchParams.append('ward_id', params.ward_id);
    if (params?.page) searchParams.append('page', String(params.page));
    if (params?.limit) searchParams.append('limit', String(params.limit));

    const q = searchParams.toString();
    const res = await fetch(`${API_BASE_URL}/admin/users${q ? `?${q}` : ''}`, { headers });
    if (!res.ok) {
      const errJson = await res.json().catch(() => ({}));
      throw new Error(errJson.message || 'Failed to list users');
    }
    const json = await res.json();
    return json.data;
  },

  async updateUserRole(userId: string, role: UserRole, wardId?: string): Promise<any> {
    const headers = await getAuthHeaders();
    const res = await fetch(`${API_BASE_URL}/admin/users/${userId}/role`, {
      method: 'PATCH',
      headers,
      body: JSON.stringify({ role, ward_id: wardId || null }),
    });
    if (!res.ok) {
      const errJson = await res.json().catch(() => ({}));
      throw new Error(errJson.message || 'Failed to update user role');
    }
    const json = await res.json();
    return json.data;
  },

  async updateUserStatus(userId: string, is_active: boolean): Promise<any> {
    const headers = await getAuthHeaders();
    const res = await fetch(`${API_BASE_URL}/admin/users/${userId}/status`, {
      method: 'PATCH',
      headers,
      body: JSON.stringify({ is_active }),
    });
    if (!res.ok) {
      const errJson = await res.json().catch(() => ({}));
      throw new Error(errJson.message || 'Failed to update user status');
    }
    const json = await res.json();
    return json.data;
  },

  async getWorkers(params?: { ward_id?: string; role?: string }): Promise<any[]> {
    try {
      const headers = await getAuthHeaders();
      const res = await fetch(`${API_BASE_URL}/admin/workers`, { headers });
      if (res.ok) {
        const json = await res.json();
        return json.data || [];
      }
    } catch (e) {
      console.warn('Workers fetch warning', e);
    }
    return [];
  },

  async createWard(data: { ward_number: number; name: string; zone_name: string; description?: string }): Promise<Ward> {
    const headers = await getAuthHeaders();
    const res = await fetch(`${API_BASE_URL}/admin/wards`, {
      method: 'POST',
      headers,
      body: JSON.stringify(data),
    });
    if (!res.ok) {
      const errJson = await res.json().catch(() => ({}));
      throw new Error(errJson.message || 'Failed to create ward');
    }
    const json = await res.json();
    return json.data;
  },

  async updateWard(id: string, data: Partial<Ward>): Promise<Ward> {
    const headers = await getAuthHeaders();
    const res = await fetch(`${API_BASE_URL}/admin/wards/${id}`, {
      method: 'PATCH',
      headers,
      body: JSON.stringify(data),
    });
    if (!res.ok) {
      const errJson = await res.json().catch(() => ({}));
      throw new Error(errJson.message || 'Failed to update ward');
    }
    const json = await res.json();
    return json.data;
  },

  async createCategory(data: {
    code: string;
    name: string;
    description?: string;
    color_code?: string;
    name_kn?: string;
    name_hi?: string;
  }): Promise<WasteCategory> {
    const headers = await getAuthHeaders();
    const res = await fetch(`${API_BASE_URL}/admin/categories`, {
      method: 'POST',
      headers,
      body: JSON.stringify(data),
    });
    if (!res.ok) {
      const errJson = await res.json().catch(() => ({}));
      throw new Error(errJson.message || 'Failed to create category');
    }
    const json = await res.json();
    return json.data;
  },

  async updateCategory(id: string, data: Partial<WasteCategory>): Promise<WasteCategory> {
    const headers = await getAuthHeaders();
    const res = await fetch(`${API_BASE_URL}/admin/categories/${id}`, {
      method: 'PATCH',
      headers,
      body: JSON.stringify(data),
    });
    if (!res.ok) {
      const errJson = await res.json().catch(() => ({}));
      throw new Error(errJson.message || 'Failed to update category');
    }
    const json = await res.json();
    return json.data;
  },

  async getSupervisorWardAssignments(supervisorId: string): Promise<any[]> {
    const headers = await getAuthHeaders();
    const res = await fetch(`${API_BASE_URL}/admin/supervisors/${supervisorId}/wards`, { headers });
    if (!res.ok) return [];
    const json = await res.json();
    return json.data?.wards || [];
  },

  async assignSupervisorWard(supervisorId: string, wardId: string, reason?: string): Promise<any> {
    const headers = await getAuthHeaders();
    const res = await fetch(`${API_BASE_URL}/admin/supervisors/${supervisorId}/wards`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ ward_id: wardId, reason }),
    });
    if (!res.ok) {
      const errJson = await res.json().catch(() => ({}));
      throw new Error(errJson.message || 'Failed to assign supervisor to ward');
    }
    const json = await res.json();
    return json.data;
  },

  async removeSupervisorWard(supervisorId: string, wardId: string, reason?: string): Promise<any> {
    const headers = await getAuthHeaders();
    const res = await fetch(`${API_BASE_URL}/admin/supervisors/${supervisorId}/wards/${wardId}`, {
      method: 'DELETE',
      headers,
      body: JSON.stringify({ reason }),
    });
    if (!res.ok) {
      const errJson = await res.json().catch(() => ({}));
      throw new Error(errJson.message || 'Failed to remove supervisor ward');
    }
    return true;
  },

  async getSupervisorAuditHistory(): Promise<any[]> {
    const headers = await getAuthHeaders();
    const res = await fetch(`${API_BASE_URL}/admin/audit/supervisors`, { headers });
    if (!res.ok) return [];
    const json = await res.json();
    return json.data || [];
  },

  // Reset demo test data
  resetDemoData() {
    localStorage.removeItem(STORAGE_KEY);
    cachedReports = [];
    return this.getReports();
  },
};
