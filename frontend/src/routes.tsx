import React, { Suspense, lazy } from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { AppShell } from '@/shared/layout/AppShell';
import { RouteGuard } from '@/features/auth/RouteGuard';
import { Loader2 } from 'lucide-react';

// Public Views
const LandingPage = lazy(() =>
  import('@/features/landing/LandingPage').then((m) => ({ default: m.LandingPage }))
);
const WardsPublicPage = lazy(() =>
  import('@/features/public/WardsPublicPage').then((m) => ({ default: m.WardsPublicPage }))
);
const CategoriesPublicPage = lazy(() =>
  import('@/features/public/CategoriesPublicPage').then((m) => ({ default: m.CategoriesPublicPage }))
);
const HowItWorksPage = lazy(() =>
  import('@/features/public/HowItWorksPage').then((m) => ({ default: m.HowItWorksPage }))
);
const DesignSystemPage = lazy(() =>
  import('@/features/design-system/DesignSystemPage').then((m) => ({ default: m.DesignSystemPage }))
);
const PublicReportWizard = lazy(() =>
  import('@/features/public/PublicReportWizard').then((m) => ({ default: m.PublicReportWizard }))
);
const PublicTracker = lazy(() =>
  import('@/features/public/PublicTracker').then((m) => ({ default: m.PublicTracker }))
);
const PublicFeedPage = lazy(() =>
  import('@/features/public/PublicFeedPage').then((m) => ({ default: m.PublicFeedPage }))
);

// Auth Views
const SignInPage = lazy(() =>
  import('@/features/auth/SignInPage').then((m) => ({ default: m.SignInPage }))
);
const SignUpPage = lazy(() =>
  import('@/features/auth/SignUpPage').then((m) => ({ default: m.SignUpPage }))
);
const ForgotPasswordPage = lazy(() =>
  import('@/features/auth/ForgotPasswordPage').then((m) => ({ default: m.ForgotPasswordPage }))
);
const InactiveAccountPage = lazy(() =>
  import('@/features/auth/InactiveAccountPage').then((m) => ({ default: m.InactiveAccountPage }))
);

// Citizen Views
const CitizenHome = lazy(() =>
  import('@/features/reports/CitizenHome').then((m) => ({ default: m.CitizenHome }))
);
const ReportWizard = lazy(() =>
  import('@/features/reports/ReportWizard').then((m) => ({ default: m.ReportWizard }))
);
const MyReports = lazy(() =>
  import('@/features/reports/MyReports').then((m) => ({ default: m.MyReports }))
);
const ReportDetail = lazy(() =>
  import('@/features/reports/ReportDetail').then((m) => ({ default: m.ReportDetail }))
);
const CitizenProfile = lazy(() =>
  import('@/features/reports/CitizenProfile').then((m) => ({ default: m.CitizenProfile }))
);

// Driver Views
const DriverDashboard = lazy(() =>
  import('@/features/driver/DriverDashboard').then((m) => ({ default: m.DriverDashboard }))
);
const AssignmentDetail = lazy(() =>
  import('@/features/driver/AssignmentDetail').then((m) => ({ default: m.AssignmentDetail }))
);

// Supervisor Views
const SupervisorOverview = lazy(() =>
  import('@/features/supervisor/SupervisorOverview').then((m) => ({ default: m.SupervisorOverview }))
);
const ReportTriage = lazy(() =>
  import('@/features/supervisor/ReportTriage').then((m) => ({ default: m.ReportTriage }))
);
const VerificationQueue = lazy(() =>
  import('@/features/supervisor/VerificationQueue').then((m) => ({ default: m.VerificationQueue }))
);

// Admin Views
const AdminOverview = lazy(() =>
  import('@/features/admin/AdminOverview').then((m) => ({ default: m.AdminOverview }))
);
const WorkersTable = lazy(() =>
  import('@/features/admin/WorkersTable').then((m) => ({ default: m.WorkersTable }))
);
const SupervisorWardManager = lazy(() =>
  import('@/features/admin/SupervisorWardManager').then((m) => ({ default: m.SupervisorWardManager }))
);
const ReportsExplorer = lazy(() =>
  import('@/features/admin/ReportsExplorer').then((m) => ({ default: m.ReportsExplorer }))
);

const PageFallback = () => (
  <div className="flex h-[60vh] w-full items-center justify-center">
    <div className="flex flex-col items-center gap-3">
      <Loader2 className="h-8 w-8 animate-spin text-primary" />
      <p className="text-xs text-muted-foreground font-mono">Loading civic module...</p>
    </div>
  </div>
);

export const AppRoutes: React.FC = () => {
  return (
    <Suspense fallback={<PageFallback />}>
      <Routes>
        <Route element={<AppShell />}>
          {/* Public Routes (No Authentication Required) */}
          <Route path="/" element={<LandingPage />} />
          <Route path="/report" element={<PublicReportWizard />} />
          <Route path="/track" element={<PublicTracker />} />
          <Route path="/track/:identifier" element={<PublicTracker />} />
          <Route path="/feed" element={<PublicFeedPage />} />
          <Route path="/complaints" element={<PublicFeedPage />} />
          <Route path="/design-system" element={<DesignSystemPage />} />
          <Route path="/wards" element={<WardsPublicPage />} />
          <Route path="/categories" element={<CategoriesPublicPage />} />
          <Route path="/how-it-works" element={<HowItWorksPage />} />
          <Route path="/sign-in" element={<SignInPage />} />
          <Route path="/sign-up" element={<SignUpPage />} />
          <Route path="/forgot-password" element={<ForgotPasswordPage />} />
          <Route path="/inactive-account" element={<InactiveAccountPage />} />

          {/* Citizen Routes - Redirected to Public Frictionless Views */}
          <Route path="/citizen" element={<Navigate to="/feed" replace />} />
          <Route path="/citizen/report" element={<PublicReportWizard />} />
          <Route path="/citizen/reports" element={<PublicFeedPage />} />
          <Route path="/citizen/reports/:id" element={<PublicTracker />} />
          <Route
            path="/citizen/profile"
            element={
              <RouteGuard allowedRoles={['citizen', 'admin']}>
                <CitizenProfile />
              </RouteGuard>
            }
          />

          {/* Driver Routes */}
          <Route
            path="/driver"
            element={
              <RouteGuard allowedRoles={['driver', 'admin']}>
                <DriverDashboard />
              </RouteGuard>
            }
          />
          <Route
            path="/driver/assignments/:id"
            element={
              <RouteGuard allowedRoles={['driver', 'admin']}>
                <AssignmentDetail />
              </RouteGuard>
            }
          />

          {/* Supervisor Legacy Routes - Direct to Admin Operations Head */}
          <Route path="/supervisor" element={<Navigate to="/admin" replace />} />
          <Route path="/supervisor/reports" element={<Navigate to="/admin/triage" replace />} />
          <Route path="/supervisor/verification" element={<Navigate to="/admin/verification" replace />} />
          <Route path="/supervisor/reports/:id" element={<Navigate to="/admin/reports" replace />} />

          {/* Admin Routes (Head of Operations) */}
          <Route
            path="/admin"
            element={
              <RouteGuard allowedRoles={['admin']}>
                <AdminOverview />
              </RouteGuard>
            }
          />
          <Route
            path="/admin/triage"
            element={
              <RouteGuard allowedRoles={['admin']}>
                <ReportTriage />
              </RouteGuard>
            }
          />
          <Route
            path="/admin/verification"
            element={
              <RouteGuard allowedRoles={['admin']}>
                <VerificationQueue />
              </RouteGuard>
            }
          />
          <Route
            path="/admin/workers"
            element={
              <RouteGuard allowedRoles={['admin']}>
                <WorkersTable />
              </RouteGuard>
            }
          />
          <Route
            path="/admin/wards"
            element={
              <RouteGuard allowedRoles={['admin']}>
                <SupervisorWardManager />
              </RouteGuard>
            }
          />
          <Route
            path="/admin/reports"
            element={
              <RouteGuard allowedRoles={['admin']}>
                <ReportsExplorer />
              </RouteGuard>
            }
          />
          <Route
            path="/admin/reports/:id"
            element={
              <RouteGuard allowedRoles={['admin', 'supervisor']}>
                <ReportDetail />
              </RouteGuard>
            }
          />

          {/* Fallback */}
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
    </Suspense>
  );
};
