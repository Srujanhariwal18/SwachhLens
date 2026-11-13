/**
 * Core Data Models & Canonical State Types
 * Strictly mirrors docs/API_CONTRACT.md and PostgreSQL Database Schema
 */

export type UserRole = 'citizen' | 'driver' | 'supervisor' | 'admin';

export type ReportStatus =
  | 'submitted'
  | 'verified'
  | 'rejected'
  | 'assigned'
  | 'in_progress'
  | 'resolved';

export type AssignmentStatus =
  | 'assigned'
  | 'in_progress'
  | 'completed'
  | 'verified'
  | 'rejected'
  | 'cancelled';

export type Priority = 'low' | 'medium' | 'high' | 'urgent';

export interface Ward {
  id: string;
  ward_number: number;
  name: string;
  zone_name: string;
  description: string;
  supervisor_id?: string | null;
  supervisor_name?: string | null;
}

export interface WasteCategory {
  id: string;
  code: string;
  name: string;
  description: string;
  color_code: string;
  is_active: boolean;
}

export interface WasteReport {
  id: string;
  report_number: string;
  ward_id: string;
  ward_name?: string;
  ward_number?: number;
  category_id: string;
  category_name?: string;
  category_color?: string;
  bin_id?: string | null;
  latitude: number;
  longitude: number;
  address_description: string;
  description: string;
  photo_url?: string;
  priority: Priority;
  status: ReportStatus;
  rejection_reason?: string | null;
  reporter_id?: string | null;
  reporter_name?: string;
  reporter_email?: string | null;
  reporter_phone?: string | null;
  created_at: string;
  updated_at: string;
  assignment_id?: string | null;
  driver_id?: string | null;
  driver_name?: string | null;
  vehicle_registration?: string | null;
  proof_record_id?: string | null;
  proof_photo_url?: string | null;
  proof_notes?: string | null;
  proof_weight_kg?: number | null;
  proof_submitted_at?: string | null;
}

export interface CollectionAssignment {
  id: string;
  report_id: string;
  report_number: string;
  assignment_code?: string;
  ward_id: string;
  ward_name: string;
  driver_id: string;
  driver_name: string;
  vehicle_registration: string;
  scheduled_date: string;
  status: AssignmentStatus;
  address_description: string;
  latitude: number;
  longitude: number;
  category_name: string;
  category_color: string;
  initial_photo_url?: string;
  photo_url?: string;
  before_photo_url?: string | null;
  after_photo_url?: string | null;
  collected_weight_kg?: number | null;
  weight_collected_kg?: number | null;
  driver_notes?: string | null;
  supervisor_notes?: string | null;
  verification_status?: string | null;
  report_status?: string | null;
  is_approved?: boolean;
  is_rejected?: boolean;
  report?: {
    id?: string;
    report_number?: string;
    status?: string;
    photo_url?: string;
    description?: string;
    address_description?: string;
  };
  collection_record?: CollectionRecord | null;
  notes?: string;
  rejection_reason?: string | null;
  approval_notes?: string | null;
  created_at: string;
  updated_at: string;
}

export interface CollectionRecord {
  id: string;
  assignment_id: string;
  report_id: string;
  report_number: string;
  ward_id: string;
  ward_name: string;
  driver_id: string;
  driver_name: string;
  initial_photo_url: string;
  before_photo_url?: string;
  after_photo_url: string;
  collected_weight_kg?: number | null;
  weight_collected_kg?: number | null;
  driver_notes?: string;
  verification_status: 'pending' | 'approved' | 'rejected';
  rejection_reason?: string | null;
  approval_notes?: string | null;
  supervisor_notes?: string | null;
  submitted_at: string;
  verified_at?: string | null;
  address_description: string;
  latitude: number;
  longitude: number;
}

export interface Worker {
  id: string;
  full_name: string;
  email: string;
  role: 'driver' | 'supervisor';
  ward_id?: string | null;
  ward_name?: string | null;
  assigned_ward_ids?: string[];
  vehicle_registration?: string | null;
  phone_number?: string;
  is_active: boolean;
  total_completed?: number;
}

export interface SupervisorWardAssignment {
  id: string;
  supervisor_id: string;
  supervisor_name: string;
  ward_id: string;
  ward_name: string;
  ward_number: number;
  assigned_at: string;
  reason?: string;
}

export interface AuditEntry {
  id: string;
  timestamp: string;
  action: string;
  actor_name: string;
  actor_role: UserRole;
  notes?: string;
}

export interface UserProfile {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  ward_id?: string | null;
  ward_name?: string | null;
  assigned_ward_ids?: string[];
  vehicle_registration?: string | null;
  is_active: boolean;
}

export interface PublicStats {
  resolved_reports_count: number;
  in_progress_count: number;
  active_wards_count: number;
  clean_rate_percent: number;
  total_waste_collected_kg: number;
}

export interface AuthResponse {
  token: string;
  user: UserProfile;
}

export interface ApiResponse<T> {
  status: 'success' | 'error';
  data: T;
  message?: string;
}

export interface PaginatedResponse<T> {
  items: T[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    total_pages: number;
  };
}
