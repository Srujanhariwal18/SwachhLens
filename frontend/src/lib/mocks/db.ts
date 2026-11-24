import {
  Ward,
  WasteCategory,
  WasteReport,
  CollectionAssignment,
  CollectionRecord,
  Worker,
  SupervisorWardAssignment,
  ReportStatus,
  UserProfile,
  PublicStats,
} from '@/types';
import {
  SEED_WARDS,
  SEED_CATEGORIES,
  SEED_DRIVERS,
  SEED_SUPERVISORS,
  SEED_WARD_ASSIGNMENTS,
  SEED_REPORTS,
  SEED_ASSIGNMENTS,
  SEED_COLLECTION_RECORDS,
  SEED_AUTH_USERS,
  SeedAuthUser,
} from './seedData';
import { generateWastePhotoSvg, generateProofPhotoSvg } from '@/lib/placeholders';

const STORAGE_KEY = 'pwm_v2_mock_db';

interface MockDatabaseState {
  wards: Ward[];
  categories: WasteCategory[];
  drivers: Worker[];
  supervisors: Worker[];
  wardAssignments: SupervisorWardAssignment[];
  reports: WasteReport[];
  assignments: CollectionAssignment[];
  collectionRecords: CollectionRecord[];
  users: SeedAuthUser[];
}

function loadDatabase(): MockDatabaseState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      // Refresh seeded accounts without clearing saved reports or citizen registrations.
      const seededIds = new Set(SEED_AUTH_USERS.map((user) => user.id));
      const seededEmails = new Set(SEED_AUTH_USERS.map((user) => user.email));
      const users: SeedAuthUser[] = Array.isArray(parsed.users) ? parsed.users : [];
      parsed.users = [
        ...SEED_AUTH_USERS,
        ...users.filter((user) => user.role === 'citizen' && !seededIds.has(user.id) && !seededEmails.has(user.email)),
      ];
      return parsed;
    }
  } catch (err) {
    console.warn('Failed to parse cached mock database, falling back to seeds', err);
  }

  return {
    wards: [...SEED_WARDS],
    categories: [...SEED_CATEGORIES],
    drivers: [...SEED_DRIVERS],
    supervisors: [...SEED_SUPERVISORS],
    wardAssignments: [...SEED_WARD_ASSIGNMENTS],
    reports: [...SEED_REPORTS],
    assignments: [...SEED_ASSIGNMENTS],
    collectionRecords: [...SEED_COLLECTION_RECORDS],
    users: [...SEED_AUTH_USERS],
  };
}

let db = loadDatabase();

export function persistDb() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(db));
  } catch (err) {
    console.error('Failed saving mock DB to localStorage', err);
  }
}

export function resetDb() {
  localStorage.removeItem(STORAGE_KEY);
  db = loadDatabase();
}

// -------------------------------------------------------------
// Database Accessors & State Machine Mutators
// -------------------------------------------------------------

export const MockDB = {
  getWards: () => [...db.wards],
  getWardById: (id: string) => db.wards.find((w) => w.id === id) || null,

  getCategories: () => [...db.categories],
  getCategoryById: (id: string) => db.categories.find((c) => c.id === id) || null,

  getWorkers: () => [...db.drivers, ...db.supervisors],
  getDrivers: () => [...db.drivers],
  getSupervisors: () => [...db.supervisors],

  // 1. Report queries
  getReports: (filters?: { status?: string; ward_id?: string; reporter_id?: string }) => {
    let list = [...db.reports];
    if (filters?.status) {
      list = list.filter((r) => r.status === filters.status);
    }
    if (filters?.ward_id) {
      list = list.filter((r) => r.ward_id === filters.ward_id);
    }
    if (filters?.reporter_id) {
      list = list.filter((r) => r.reporter_id === filters.reporter_id);
    }
    return list.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
  },

  getReportById: (id: string) => db.reports.find((r) => r.id === id) || null,

  // Create report (Citizen)
  createReport: (data: {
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
  }): WasteReport => {
    const ward = db.wards.find((w) => w.id === data.ward_id);
    const category = db.categories.find((c) => c.id === data.category_id);
    const reportNum = `REP-${new Date().toISOString().slice(0, 10).replace(/-/g, '')}-${Math.floor(1000 + Math.random() * 9000)}`;

    const newReport: WasteReport = {
      id: `rep-${Date.now()}`,
      report_number: reportNum,
      ward_id: data.ward_id,
      ward_name: ward?.name || 'Assigned Ward',
      ward_number: ward?.ward_number || 100,
      category_id: data.category_id,
      category_name: category?.name || 'General Refuse',
      category_color: category?.color_code || '#6B7280',
      latitude: data.latitude,
      longitude: data.longitude,
      address_description: data.address_description,
      description: data.description,
      photo_url: data.photo_url || generateWastePhotoSvg(category?.code || 'GENERAL', reportNum, 'submitted'),
      priority: data.priority || 'medium',
      status: 'submitted',
      reporter_id: data.reporter_id,
      reporter_name: data.reporter_name,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };

    db.reports.unshift(newReport);
    persistDb();
    return newReport;
  },

  // 2. Supervisor triage: verify or reject report
  updateReportStatus: (
    reportId: string,
    newStatus: ReportStatus,
    reason?: string
  ): WasteReport => {
    const report = db.reports.find((r) => r.id === reportId);
    if (!report) throw new Error(`Report ${reportId} not found`);

    if (newStatus === 'rejected' && (!reason || reason.trim().length === 0)) {
      throw new Error('A written rejection reason is mandatory when rejecting a report.');
    }

    report.status = newStatus;
    report.updated_at = new Date().toISOString();
    if (newStatus === 'rejected') {
      report.rejection_reason = reason;
    }
    persistDb();
    return report;
  },

  // 3. Dispatch action: verified -> assigned
  dispatchReport: (
    reportId: string,
    driverId: string,
    scheduledDate: string,
    notes?: string
  ): { report: WasteReport; assignment: CollectionAssignment } => {
    const report = db.reports.find((r) => r.id === reportId);
    if (!report) throw new Error(`Report ${reportId} not found`);
    if (report.status !== 'verified') {
      throw new Error(`Report must be in 'verified' status to be assigned. Current: ${report.status}`);
    }

    const driver = db.drivers.find((d) => d.id === driverId);
    if (!driver) throw new Error(`Driver ${driverId} not found`);

    const assignmentId = `asg-${Date.now()}`;
    const newAssignment: CollectionAssignment = {
      id: assignmentId,
      report_id: report.id,
      report_number: report.report_number,
      ward_id: report.ward_id,
      ward_name: report.ward_name || '',
      driver_id: driver.id,
      driver_name: driver.full_name,
      vehicle_registration: driver.vehicle_registration || 'KA-01-EA-1234',
      scheduled_date: scheduledDate || new Date().toISOString().slice(0, 10),
      status: 'assigned',
      address_description: report.address_description,
      latitude: report.latitude,
      longitude: report.longitude,
      category_name: report.category_name || '',
      category_color: report.category_color || '#10B981',
      initial_photo_url: report.photo_url,
      notes: notes || 'Standard municipal collection dispatch.',
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };

    // Update report
    report.status = 'assigned';
    report.assignment_id = assignmentId;
    report.driver_id = driver.id;
    report.driver_name = driver.full_name;
    report.vehicle_registration = driver.vehicle_registration;
    report.updated_at = new Date().toISOString();

    db.assignments.unshift(newAssignment);
    persistDb();
    return { report, assignment: newAssignment };
  },

  // 4. Driver Dashboard APIs
  getDriverDashboard: (driverId: string) => {
    const assignments = db.assignments.filter((a) => a.driver_id === driverId);
    const total_assigned = assignments.filter((a) => a.status === 'assigned').length;
    const in_progress = assignments.filter((a) => a.status === 'in_progress').length;
    const completed_today = assignments.filter((a) => a.status === 'completed' || a.status === 'verified').length;

    return {
      summary: {
        total_assigned,
        in_progress,
        completed_today,
      },
      assignments: assignments.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()),
    };
  },

  getDriverAssignmentById: (assignmentId: string, driverId?: string) => {
    const asg = db.assignments.find((a) => a.id === assignmentId);
    if (!asg) return null;
    if (driverId && asg.driver_id !== driverId) {
      throw new Error('403 Forbidden: Driver is isolated to own assignments only.');
    }
    return asg;
  },

  // Start Collection stop
  startAssignment: (assignmentId: string, driverId: string): CollectionAssignment => {
    const asg = db.assignments.find((a) => a.id === assignmentId);
    if (!asg) throw new Error(`Assignment ${assignmentId} not found`);
    if (asg.driver_id !== driverId) throw new Error('403 Forbidden');

    asg.status = 'in_progress';
    asg.updated_at = new Date().toISOString();

    // The corresponding report moves to 'in_progress'
    const report = db.reports.find((r) => r.id === asg.report_id);
    if (report) {
      report.status = 'in_progress';
      report.updated_at = new Date().toISOString();
    }

    persistDb();
    return asg;
  },

  // Submit Collection Proof & complete assignment
  completeAssignment: (
    assignmentId: string,
    driverId: string,
    data: { after_photo_url?: string; notes?: string; collected_weight_kg?: number }
  ): { assignment: CollectionAssignment; record: CollectionRecord } => {
    const asg = db.assignments.find((a) => a.id === assignmentId);
    if (!asg) throw new Error(`Assignment ${assignmentId} not found`);
    if (asg.driver_id !== driverId) throw new Error('403 Forbidden');

    asg.status = 'completed';
    asg.updated_at = new Date().toISOString();

    const recordId = `rec-${Date.now()}`;
    const newRecord: CollectionRecord = {
      id: recordId,
      assignment_id: asg.id,
      report_id: asg.report_id,
      report_number: asg.report_number,
      ward_id: asg.ward_id,
      ward_name: asg.ward_name,
      driver_id: asg.driver_id,
      driver_name: asg.driver_name,
      address_description: asg.address_description,
      latitude: asg.latitude,
      longitude: asg.longitude,
      initial_photo_url: asg.initial_photo_url || '',
      after_photo_url: data.after_photo_url || generateProofPhotoSvg(asg.report_number || asg.id, data.notes || ''),
      collected_weight_kg: data.collected_weight_kg || 150,
      driver_notes: data.notes || 'Collection completed and perimeter cleaned.',
      verification_status: 'pending',
      submitted_at: new Date().toISOString(),
    };

    db.collectionRecords.unshift(newRecord);

    // Report remains in 'in_progress' while assignment is completed/awaiting verification!
    const report = db.reports.find((r) => r.id === asg.report_id);
    if (report) {
      report.status = 'in_progress';
      report.proof_record_id = recordId;
      report.proof_photo_url = newRecord.after_photo_url;
      report.proof_notes = newRecord.driver_notes;
      report.proof_weight_kg = newRecord.collected_weight_kg;
      report.proof_submitted_at = newRecord.submitted_at;
      report.updated_at = new Date().toISOString();
    }

    persistDb();
    return { assignment: asg, record: newRecord };
  },

  // 5. Supervisor Verification APIs (Ward Scoped)
  getPendingVerifications: (supervisorWardIds?: string[]) => {
    let records = db.collectionRecords.filter((r) => r.verification_status === 'pending');
    if (supervisorWardIds && supervisorWardIds.length > 0) {
      records = records.filter((r) => (r.ward_id ? supervisorWardIds.includes(r.ward_id) : true));
    }
    return records.sort((a, b) => new Date(b.submitted_at || 0).getTime() - new Date(a.submitted_at || 0).getTime());
  },

  approveVerification: (recordId: string, supervisorNotes?: string): CollectionRecord => {
    const record = db.collectionRecords.find((r) => r.id === recordId);
    if (!record) throw new Error(`Collection record ${recordId} not found`);

    record.verification_status = 'approved';
    record.supervisor_notes = supervisorNotes || 'Verified clean and approved.';
    record.verified_at = new Date().toISOString();

    // Transition Assignment to 'verified'
    const asg = db.assignments.find((a) => a.id === record.assignment_id);
    if (asg) {
      asg.status = 'verified';
      asg.updated_at = new Date().toISOString();
    }

    // Transition Report to 'resolved' (Terminal State)
    const report = db.reports.find((r) => r.id === record.report_id);
    if (report) {
      report.status = 'resolved';
      report.updated_at = new Date().toISOString();
    }

    persistDb();
    return record;
  },

  rejectVerification: (recordId: string, rejectionReason: string): CollectionRecord => {
    if (!rejectionReason || rejectionReason.trim().length === 0) {
      throw new Error('Mandatory rejection reason required to reject verification proof.');
    }

    const record = db.collectionRecords.find((r) => r.id === recordId);
    if (!record) throw new Error(`Collection record ${recordId} not found`);

    record.verification_status = 'rejected';
    record.rejection_reason = rejectionReason;
    record.verified_at = new Date().toISOString();

    // Assignment returned to driver for retry (in_progress)
    const asg = db.assignments.find((a) => a.id === record.assignment_id);
    if (asg) {
      asg.status = 'in_progress';
      asg.rejection_reason = rejectionReason;
      asg.notes = `REJECTED BY SUPERVISOR: ${rejectionReason}`;
      asg.updated_at = new Date().toISOString();
    }

    // Report remains in 'in_progress' with rejection feedback
    const report = db.reports.find((r) => r.id === record.report_id);
    if (report) {
      report.status = 'in_progress';
      report.rejection_reason = rejectionReason;
      report.updated_at = new Date().toISOString();
    }

    persistDb();
    return record;
  },

  // 6. Admin APIs: Supervisor Ward Assignments
  getSupervisorWards: (supervisorId: string) => {
    return db.wardAssignments.filter((wa) => wa.supervisor_id === supervisorId);
  },

  assignWardToSupervisor: (
    supervisorId: string,
    wardId: string,
    reason?: string
  ): SupervisorWardAssignment => {
    const supervisor = db.supervisors.find((s) => s.id === supervisorId);
    const ward = db.wards.find((w) => w.id === wardId);
    if (!supervisor || !ward) throw new Error('Supervisor or Ward not found');

    const existing = db.wardAssignments.find(
      (wa) => wa.supervisor_id === supervisorId && wa.ward_id === wardId
    );
    if (existing) throw new Error('Ward already assigned to this supervisor.');

    const newAssignment: SupervisorWardAssignment = {
      id: `swa-${Date.now()}`,
      supervisor_id: supervisor.id,
      supervisor_name: supervisor.full_name,
      ward_id: ward.id,
      ward_name: ward.name,
      ward_number: ward.ward_number,
      assigned_at: new Date().toISOString(),
      reason: reason || 'Administrative zone allocation',
    };

    db.wardAssignments.unshift(newAssignment);
    if (!supervisor.assigned_ward_ids) supervisor.assigned_ward_ids = [];
    if (!supervisor.assigned_ward_ids.includes(ward.id)) {
      supervisor.assigned_ward_ids.push(ward.id);
    }

    persistDb();
    return newAssignment;
  },

  removeWardFromSupervisor: (supervisorId: string, wardId: string) => {
    db.wardAssignments = db.wardAssignments.filter(
      (wa) => !(wa.supervisor_id === supervisorId && wa.ward_id === wardId)
    );
    const supervisor = db.supervisors.find((s) => s.id === supervisorId);
    if (supervisor?.assigned_ward_ids) {
      supervisor.assigned_ward_ids = supervisor.assigned_ward_ids.filter((w: string) => w !== wardId);
    }
    persistDb();
    return { success: true };
  },

  getSupervisorAssignmentAudit: () => {
    return [...db.wardAssignments].sort(
      (a, b) => new Date(b.assigned_at).getTime() - new Date(a.assigned_at).getTime()
    );
  },

  // 7. Authentication & User Profile Methods
  authenticateUser: (email: string, password: string): { token: string; user: UserProfile } => {
    const cleanEmail = (email || '').trim().toLowerCase();
    const user = db.users.find((u) => u.email.toLowerCase() === cleanEmail);

    if (!user) {
      throw new Error('Invalid email or password. Please check your credentials.');
    }

    if (user.password_hash !== password) {
      throw new Error('Invalid email or password. Please check your credentials.');
    }

    // Check if account is deactivated
    if (!user.is_active) {
      const err: any = new Error('Your account is deactivated. Please contact your municipal administrator.');
      err.code = 'ACCOUNT_INACTIVE';
      err.user = user;
      throw err;
    }

    const token = `fake-jwt-token-for-${user.id}-${Date.now()}`;
    const userProfile: UserProfile = {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      ward_id: user.ward_id,
      ward_name: user.ward_name,
      assigned_ward_ids: user.assigned_ward_ids,
      vehicle_registration: user.vehicle_registration,
      is_active: user.is_active,
    };

    return { token, user: userProfile };
  },

  getUserByToken: (token: string): UserProfile | null => {
    if (!token) return null;
    // Extract user ID from token format: fake-jwt-token-for-<userId>-<timestamp>
    const match = token.match(/fake-jwt-token-for-([^-]+(?:-[^-]+)*)-\d+/);
    const userId = match ? match[1] : token.replace('fake-jwt-token-for-', '').split('-')[0];
    const user = db.users.find((u) => u.id === userId || token.includes(u.id));
    if (!user) return null;

    return {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      ward_id: user.ward_id,
      ward_name: user.ward_name,
      assigned_ward_ids: user.assigned_ward_ids,
      vehicle_registration: user.vehicle_registration,
      is_active: user.is_active,
    };
  },

  registerCitizen: (data: {
    name: string;
    email: string;
    password: string;
    ward_id?: string | null;
  }): { token: string; user: UserProfile } => {
    const cleanEmail = (data.email || '').trim().toLowerCase();
    const existing = db.users.find((u) => u.email.toLowerCase() === cleanEmail);
    if (existing) {
      throw new Error('An account with this email address already exists. Please sign in.');
    }

    const ward = data.ward_id ? db.wards.find((w) => w.id === data.ward_id) : null;
    const newId = `cit-${Date.now()}`;

    const newCitizen: SeedAuthUser = {
      id: newId,
      name: data.name,
      email: cleanEmail,
      role: 'citizen',
      ward_id: ward ? ward.id : null,
      ward_name: ward ? ward.name : null,
      is_active: true,
      password_hash: data.password || 'Demo@1234',
    };

    db.users.push(newCitizen);
    persistDb();

    const token = `fake-jwt-token-for-${newCitizen.id}-${Date.now()}`;
    const userProfile: UserProfile = {
      id: newCitizen.id,
      name: newCitizen.name,
      email: newCitizen.email,
      role: 'citizen',
      ward_id: newCitizen.ward_id,
      ward_name: newCitizen.ward_name,
      is_active: true,
    };

    return { token, user: userProfile };
  },

  updateUserProfile: (userId: string, data: { name?: string; ward_id?: string | null }): UserProfile => {
    const user = db.users.find((u) => u.id === userId);
    if (!user) throw new Error('User profile not found');

    if (data.name) user.name = data.name;
    if (data.ward_id !== undefined) {
      user.ward_id = data.ward_id;
      const ward = data.ward_id ? db.wards.find((w) => w.id === data.ward_id) : null;
      user.ward_name = ward ? ward.name : null;
    }

    persistDb();

    return {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      ward_id: user.ward_id,
      ward_name: user.ward_name,
      assigned_ward_ids: user.assigned_ward_ids,
      vehicle_registration: user.vehicle_registration,
      is_active: user.is_active,
    };
  },

  // 8. Public Stats Calculation
  getPublicStats: (): PublicStats => {
    const resolved = db.reports.filter((r) => r.status === 'resolved').length;
    const inProgress = db.reports.filter((r) => r.status === 'in_progress' || r.status === 'assigned').length;
    const activeWards = db.wards.length;
    const totalCollected = db.collectionRecords
      .filter((rec) => rec.verification_status === 'approved')
      .reduce((acc, rec) => acc + (rec.collected_weight_kg || 0), 1420);

    return {
      resolved_reports_count: resolved,
      in_progress_count: inProgress,
      active_wards_count: activeWards,
      clean_rate_percent: 94.2,
      total_waste_collected_kg: totalCollected,
    };
  },
};

