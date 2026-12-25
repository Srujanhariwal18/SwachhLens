import React, { Suspense, lazy } from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { AppShell } from '@/shared/layout/AppShell';
import { RouteGuard } from '@/features/auth/RouteGuard';
import { clerkConfigError, clerkEnabled } from '@/features/auth/clerkConfig';
import { Loader2 } from 'lucide-react';

// Public Views
const LandingPage = lazy(() =>
  import('@/features/landing/LandingPage').then((m) => ({ default: m.LandingPage }))
);
const CategoriesPublicPage = lazy(() =>
  import('@/features/public/CategoriesPublicPage').then((m) => ({ default: m.CategoriesPublicPage }))
);
const HowItWorksPage = lazy(() =>
  import('@/features/public/HowItWorksPage').then((m) => ({ default: m.HowItWorksPage }))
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
const SmartBinsPage = lazy(() =>
  import('@/features/public/SmartBinsPage').then((m) => ({ default: m.SmartBinsPage }))
);

// Auth Views
const SignInPage = lazy(() =>
  import('@/features/auth/SignInPage').then((m) => ({ default: m.SignInPage }))
);
const SignUpPage = lazy(() =>
  import('@/features/auth/SignUpPage').then((m) => ({ default: m.SignUpPage }))
);
const ClerkAuthPage = lazy(() =>
  import('@/features/auth/ClerkAuthPage').then((m) => ({ default: m.ClerkAuthPage }))
);
const InactiveAccountPage = lazy(() =>
  import('@/features/auth/InactiveAccountPage').then((m) => ({ default: m.InactiveAccountPage }))
);

const CityView = lazy(() => import('@/features/admin/CityView'));

// Admin Operations Views (Head of Operations)
const AdminOverview = lazy(() =>
  import('@/features/admin/AdminOverview').then((m) => ({ default: m.AdminOverview }))
);
const ReportTriage = lazy(() =>
  import('@/features/admin/ReportTriage').then((m) => ({ default: m.ReportTriage }))
);
const ReportsExplorer = lazy(() =>
  import('@/features/admin/ReportsExplorer').then((m) => ({ default: m.ReportsExplorer }))
);
const ReportDetail = lazy(() =>
  import('@/features/admin/ReportDetail').then((m) => ({ default: m.ReportDetail }))
);

const PageFallback = () => (
  <div className="flex h-[60vh] w-full items-center justify-center">
    <div className="flex flex-col items-center gap-3">
      <Loader2 className="h-8 w-8 animate-spin text-emerald-600" />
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
          <Route path="/bins" element={<SmartBinsPage />} />
          <Route path="/categories" element={<CategoriesPublicPage />} />
          <Route path="/how-it-works" element={<HowItWorksPage />} />

          {/* Auth Routes */}
          <Route path="/sign-in" element={clerkEnabled || clerkConfigError ? <ClerkAuthPage mode="admin" /> : <SignInPage />} />
          <Route path="/sign-up" element={clerkEnabled || clerkConfigError ? <ClerkAuthPage mode="sign-up" /> : <SignUpPage />} />
          {(clerkEnabled || clerkConfigError) && <Route path="/citizen/sign-in" element={<ClerkAuthPage mode="citizen" />} />}
          {(clerkEnabled || clerkConfigError) && <Route path="/auth/session" element={<ClerkAuthPage mode="session" />} />}
          {(clerkEnabled || clerkConfigError) && <Route path="/citizen/session" element={<Navigate to="/auth/session" replace />} />}
          <Route path="/inactive-account" element={<InactiveAccountPage />} />

          {/* Citizen Routes - Redirected to Public Frictionless Views */}
          <Route path="/citizen" element={<Navigate to="/feed" replace />} />
          <Route path="/citizen/report" element={<PublicReportWizard />} />
          <Route path="/citizen/reports" element={<PublicFeedPage />} />
          <Route path="/citizen/reports/:id" element={<PublicTracker />} />

          {/* Admin & Operations Command Center */}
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
              <RouteGuard allowedRoles={['admin']}>
                <ReportDetail />
              </RouteGuard>
            }
          />

          <Route path="/admin/city" element={<RouteGuard allowedRoles={['admin']}><CityView /></RouteGuard>} />
          {/* Fallback */}
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
    </Suspense>
  );
};
