import React from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { Navbar } from './Navbar';
import { PublicNavbar } from '@/features/public/PublicNavbar';
import { DesktopSidebar } from './DesktopSidebar';
import { MobileBottomNav } from './MobileBottomNav';
import { useAuth } from '@/features/auth/AuthProvider';

export const AppShell: React.FC = () => {
  const { isSignedIn } = useAuth();
  const location = useLocation();

  // Public route check
  const isPublicRoute =
    location.pathname === '/' ||
    location.pathname.startsWith('/report') ||
    location.pathname.startsWith('/track') ||
    location.pathname.startsWith('/feed') ||
    location.pathname.startsWith('/complaints') ||
    location.pathname.startsWith('/bins') ||
    location.pathname.startsWith('/categories') ||
    location.pathname.startsWith('/how-it-works') ||
    location.pathname.startsWith('/sign-in') ||
    location.pathname.startsWith('/sign-up') ||
    location.pathname === '/citizen/sign-in' ||
    location.pathname === '/citizen/session' ||
    location.pathname === '/auth/session' ||
    location.pathname.startsWith('/inactive-account');

  const isLanding = location.pathname === '/';

  return (
    <div className="min-h-screen flex flex-col bg-background text-foreground antialiased selection:bg-primary/20 selection:text-primary">
      {/* 
        NO DEMO QUICK-SWITCHER BAR!
        Use PublicNavbar on public routes; Navbar on authenticated application routes.
      */}
      {isPublicRoute ? <PublicNavbar /> : <Navbar />}

      <div className="flex-1 flex">
        {/* Role-Specific Desktop Sidebar only on authenticated non-public routes */}
        {isSignedIn && !isPublicRoute && <DesktopSidebar />}

        {/* Main Content Area */}
        <main
          id="main-content"
          className={`min-w-0 flex-1 transition-all duration-200 ${
            isSignedIn && !isPublicRoute
              ? 'lg:pl-64 pb-20 lg:pb-8'
              : isLanding
              ? 'pb-0'
              : 'pb-12'
          }`}
        >
          <div className={isLanding ? 'w-full' : 'max-w-7xl mx-auto p-4 sm:p-6 lg:p-8'}>
            <Outlet />
          </div>
        </main>
      </div>

      {/* Role-Specific Mobile Bottom Navigation Bar */}
      {isSignedIn && !isPublicRoute && <MobileBottomNav />}
    </div>
  );
};
