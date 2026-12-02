export type UserRole = 'citizen' | 'admin';

export type ReportStatus =
  | 'submitted'
  | 'verified'
  | 'assigned'
  | 'in_progress'
  | 'resolved'
  | 'rejected';

export type AssignmentStatus =
  | 'assigned'
  | 'in_progress'
  | 'completed'
  | 'cancelled'
  | 'verified';

export type BinStatus = 'active' | 'full' | 'maintenance' | 'inactive';

export type VehicleStatus = 'available' | 'on_route' | 'maintenance' | 'inactive';

export interface UserProfile {
  id: string;
  name: string;
  full_name?: string;
  email: string;
  phone_number?: string | null;
  role: UserRole;
  is_active: boolean;
  vehicle_registration?: string | null;
  ward_id?: string | null;
  ward_name?: string | null;
  assigned_ward_ids?: string[];
  token?: string;
  created_at?: string;
  updated_at?: string;
}

export interface AuthResponse {
  user: UserProfile;
  token?: string;
}

export interface Ward {
  id: string;
  ward_number: number;
  name: string;
  zone_name: string;
  description?: string;
  boundary?: any;
  supervisor_id?: string;
  supervisor_name?: string;
}

export interface WasteCategory {
  id: string;
  name: string;
  name_kn?: string;
  code: string;
  description?: string;
  color_code?: string;
  icon_name?: string;
  sla_hours?: number;
  is_active?: boolean;
}

export interface WasteReport {
  id: string;
  report_number: string;
  ticket_number?: string;
  reporter_id?: string;
  reporter_name?: string;
  ward_id?: string;
  ward_name?: string;
  ward_number?: number;
  category_id?: string;
  category_name?: string;
  category_color?: string;
  latitude: number;
  longitude: number;
  address_description: string;
  description: string;
  photo_url?: string;
  initial_photo_url?: string;
  triage_score?: number;
  priority: 'low' | 'medium' | 'high' | 'urgent';
  status: ReportStatus;
  created_at: string;
  updated_at: string;
  resolved_at?: string | null;
  rejection_reason?: string | null;
  driver_name?: string | null;
  driver_id?: string | null;
  assignment_id?: string | null;
  proof_record_id?: string | null;
  proof_submitted_at?: string | null;
  driver_vehicle?: string | null;
  vehicle_registration?: string | null;
  after_photo_url?: string | null;
  proof_photo_url?: string | null;
  weight_collected_kg?: number | null;
  proof_weight_kg?: number | null;
  proof_notes?: string | null;
}

export interface StageNotification {
  stage: string;
  title: string;
  message: string;
  completed: boolean;
  timestamp: string | null;
}

export interface PublishedReportReview {
  id: string;
  decision: 'verified' | 'rejected';
  reason: string;
  reviewed_at: string;
}

export interface PublicTrackedReport extends WasteReport {
  admin_review?: PublishedReportReview | null;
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

export interface CollectionAssignment {
  id: string;
  report_id?: string;
  report_number?: string;
  bin_id?: string;
  bin_code?: string;
  assignment_code?: string;
  driver_id: string;
  driver_name?: string;
  driver_phone?: string;
  ward_id?: string;
  ward_name?: string;
  ward_number?: number;
  vehicle_id?: string;
  vehicle_number?: string;
  vehicle_registration?: string;
  vehicle_type?: string;
  scheduled_date: string;
  status: AssignmentStatus;
  address_description: string;
  latitude: number;
  longitude: number;
  category_name?: string;
  category_color?: string;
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
  started_at?: string | null;
  completed_at?: string | null;
  created_at: string;
  updated_at: string;
}

export interface CollectionRecord {
  id: string;
  assignment_id: string;
  report_id?: string;
  ward_id?: string;
  ward_name?: string;
  assignment_code?: string;
  weight_collected_kg?: number | null;
  collected_weight_kg?: number | null;
  before_photo_url?: string | null;
  after_photo_url: string;
  driver_notes?: string | null;
  supervisor_notes?: string | null;
  rejection_reason?: string | null;
  verification_status: 'pending' | 'approved' | 'rejected';
  collected_at?: string;
  submitted_at?: string;
  verified_at?: string | null;
  verified_by?: string | null;
  report_number?: string;
  address_description?: string;
  category_name?: string;
  driver_name?: string;
  driver_id?: string;
  vehicle_number?: string;
  latitude?: number;
  longitude?: number;
  initial_photo_url?: string;
}

export interface SmartBin {
  id: string;
  bin_code: string;
  ward_id?: string;
  category_id?: string;
  category_name?: string;
  category_color?: string;
  address_description: string;
  latitude: number;
  longitude: number;
  capacity_liters: number;
  fill_level_percentage: number;
  status: BinStatus;
  last_cleaned_at?: string | null;
  created_at: string;
  updated_at: string;
}

export interface CollectionVehicle {
  id: string;
  vehicle_number: string;
  vehicle_type: 'compactor' | 'tipper' | 'e-rickshaw' | 'open_truck';
  capacity_kg: number;
  status: VehicleStatus;
  driver_id?: string | null;
  driver_name?: string | null;
  current_latitude?: number | null;
  current_longitude?: number | null;
  last_maintenance_date?: string | null;
  created_at: string;
  updated_at: string;
}

export interface SystemNotification {
  id: string;
  recipient_id: string;
  title: string;
  message: string;
  type: string;
  entity_type?: string;
  entity_id?: string;
  is_read: boolean;
  created_at: string;
}

export interface OverviewAnalytics {
  reports_summary: {
    total: number;
    submitted: number;
    verified: number;
    assigned: number;
    in_progress: number;
    resolved: number;
    rejected: number;
    resolution_rate_percent: number;
  };
  collections_summary: {
    total_records: number;
    approved_records: number;
    rejected_records: number;
    pending_records: number;
    total_weight_kg: number;
  };
  active_personnel: {
    active_drivers: number;
    active_supervisors: number;
  };
}

export interface Worker {
  id: string;
  full_name: string;
  email: string;
  role: string;
  phone_number?: string | null;
  is_active: boolean;
  vehicle_registration?: string | null;
  vehicle_type?: string | null;
  ward_id?: string;
  ward_name?: string;
  assigned_ward_ids?: string[];
  total_completed?: number;
  created_at?: string;
}

export interface SupervisorWardAssignment {
  id: string;
  supervisor_id: string;
  supervisor_name?: string;
  ward_id: string;
  ward_name?: string;
  ward_number?: number;
  reason?: string;
  assigned_at: string;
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

export interface PublicStats {
  total_reports_handled?: number;
  resolved_reports_count?: number;
  average_resolution_hours?: number;
  city_coverage_percentage?: number;
  active_patrol_vehicles?: number;
  total_waste_cleared_tons?: number;
  total_waste_collected_kg?: number;
  active_cleanups_today?: number;
  active_wards_count?: number;
  in_progress_count?: number;
  clean_rate_percent?: number;
}
