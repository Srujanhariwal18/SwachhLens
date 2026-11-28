import {
  Ward,
  WasteCategory,
  WasteReport,
  CollectionRecord,
  ReportStatus,
  UserProfile,
  PublicStats,
  PublishedReportReview,
} from '@/types';
import {
  SEED_WARDS,
  SEED_CATEGORIES,
  SEED_REPORTS,
  SEED_COLLECTION_RECORDS,
  SEED_AUTH_USERS,
  SeedAuthUser,
} from './seedData';
import { generateWastePhotoSvg } from '@/lib/placeholders';

const STORAGE_KEY = 'pwm_v2_mock_db';

interface MockDatabaseState {
  wards: Ward[];
  categories: WasteCategory[];
  reports: (WasteReport & { admin_review?: PublishedReportReview })[];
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
    reports: [...SEED_REPORTS],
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
    reason?: string,
    adminReview?: PublishedReportReview
  ): WasteReport => {
    const report = db.reports.find((r) => r.id === reportId);
    if (!report) throw new Error(`Report ${reportId} not found`);

    if (newStatus === 'rejected' && (!reason || reason.trim().length === 0)) {
      throw new Error('A written rejection reason is mandatory when rejecting a report.');
    }

    report.status = newStatus;
    report.updated_at = new Date().toISOString();
    if (newStatus === 'resolved') report.resolved_at = report.updated_at;
    if (newStatus === 'rejected') {
      report.rejection_reason = reason;
    }
    if (adminReview) report.admin_review = adminReview;
    persistDb();
    return report;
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

