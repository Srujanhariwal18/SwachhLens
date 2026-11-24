import React, { useState, useEffect, useRef } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '@/features/auth/AuthProvider';
import { StatusBadge } from '@/shared/components/StatusBadge';
import { 
  Trash2, 
  Sun, 
  Moon, 
  Bell, 
  LogOut, 
  User, 
  ChevronDown, 
  ShieldCheck 
} from 'lucide-react';

export const Navbar: React.FC = () => {
  const { user, role, signOut, isSignedIn } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [isDark, setIsDark] = useState<boolean>(() => {
    return document.documentElement.classList.contains('dark') ||
      window.matchMedia('(prefers-color-scheme: dark)').matches;
  });
  const [isUserMenuOpen, setIsUserMenuOpen] = useState<boolean>(false);
  const [showNotificationsToast, setShowNotificationsToast] = useState<boolean>(false);
  const userMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (isDark) {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  }, [isDark]);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (userMenuRef.current && !userMenuRef.current.contains(e.target as Node)) {
        setIsUserMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const toggleTheme = () => setIsDark(!isDark);

  const handleSignOut = () => {
    signOut();
    navigate('/sign-in');
  };

  // Derive simple page title from pathname
  const getPageTitle = (): string => {
    const path = location.pathname;
    if (path === '/report') return 'Public Waste Reporting';
    if (path.startsWith('/track')) return 'Public Live Complaint Tracker';
    if (path === '/feed' || path === '/complaints') return 'Public Complaints & Cleanups Feed';
    if (path === '/citizen') return 'Public Complaints Feed';
    if (path === '/citizen/report') return 'Report Waste Incident';
    if (path === '/citizen/reports') return 'Public Complaints Feed';
    if (path.startsWith('/citizen/reports/')) return 'Complaint Live Tracker';
    if (path === '/citizen/profile') return 'Resident Profile';
    if (path === '/driver') return 'Driver Route Dashboard';
    if (path.startsWith('/driver/assignments/')) return 'Stop Assignment';
    if (path === '/supervisor') return 'Operations Command Center';
    if (path === '/supervisor/reports') return 'Report Triage & Dispatch';
    if (path === '/supervisor/verification') return 'Proof Verification Queue';
    if (path === '/admin') return 'Head of Operations Command Center';
    if (path === '/admin/triage') return 'Operations Triage & Dispatch';
    if (path === '/admin/verification') return 'Driver Proof Verification Queue';
    if (path === '/admin/workers') return 'Workforce & Fleet Roster';
    if (path.startsWith('/admin/reports/')) return 'Incident Audit & Verification Details';
    if (path.startsWith('/supervisor/reports/')) return 'Incident Audit & Verification Details';
    if (path === '/admin/reports') return 'System Reports & Audit Explorer';
    return 'Municipal Civic Operations';
  };

  return (
    <header className="sticky top-0 z-40 w-full border-b border-border bg-card/90 backdrop-blur-md">
      <div className="flex h-16 items-center justify-between px-4 sm:px-6 lg:px-8">
        {/* Left: Brand Logo & Contextual Page Title */}
        <div className="flex items-center gap-4">
          <Link to="/" className="flex items-center gap-2.5 group">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary text-primary-foreground shadow-xs group-hover:scale-105 transition-transform">
              <Trash2 className="h-5 w-5" />
            </div>
            <span className="text-base font-bold tracking-tight text-foreground hidden sm:flex items-center gap-1.5">
              CleanCity <span className="text-primary text-[10px] uppercase px-1.5 py-0.5 rounded-md bg-primary/10 font-mono">Ops</span>
            </span>
          </Link>

          {/* Contextual Page Title divider */}
          <div className="h-4 w-px bg-border hidden sm:block" />
          <h2 className="text-xs sm:text-sm font-semibold text-foreground truncate max-w-[200px] md:max-w-md">
            {getPageTitle()}
          </h2>
        </div>

        {/* Right: Actions, Notifications, Theme, User Menu */}
        <div className="flex items-center gap-2.5">
          {/* Notifications Placeholder with unread dot */}
          <div className="relative">
            <button
              onClick={() => setShowNotificationsToast(!showNotificationsToast)}
              className="flex h-9 w-9 items-center justify-center rounded-lg border border-border text-muted-foreground hover:bg-secondary hover:text-foreground transition-colors relative"
              aria-label="View notifications"
            >
              <Bell className="h-4 w-4" />
              <span className="absolute top-1.5 right-1.5 h-2 w-2 rounded-full bg-emerald-500 ring-2 ring-card" />
            </button>

            {showNotificationsToast && (
              <div className="absolute right-0 mt-2 w-72 p-3 rounded-xl bg-card border border-border shadow-lg z-50 text-xs space-y-2 animate-in fade-in zoom-in-95">
                <div className="flex items-center justify-between font-bold text-foreground">
                  <span>Municipal Alerts</span>
                  <span className="text-[10px] text-primary uppercase font-mono">Real-time</span>
                </div>
                <div className="p-2 rounded-lg bg-secondary/50 text-muted-foreground text-[11px] flex items-center gap-2">
                  <Bell className="h-3.5 w-3.5 text-emerald-500 shrink-0" />
                  <span>System operational. All citywide dispatch and collection proof pipelines are synced.</span>
                </div>
              </div>
            )}
          </div>

          {/* Theme Toggle */}
          <button
            onClick={toggleTheme}
            className="flex h-9 w-9 items-center justify-center rounded-lg border border-border text-muted-foreground hover:bg-secondary hover:text-foreground transition-colors"
            aria-label="Toggle theme"
          >
            {isDark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>

          {/* User Profile Menu */}
          {isSignedIn && user && role ? (
            <div className="relative" ref={userMenuRef}>
              <button
                onClick={() => setIsUserMenuOpen(!isUserMenuOpen)}
                className="flex items-center gap-2 pl-2 pr-1 py-1 rounded-xl border border-border hover:bg-secondary/60 transition-colors"
                aria-label="User account menu"
              >
                <div className="flex flex-col text-right hidden md:block">
                  <span className="text-xs font-bold text-foreground leading-none">{user.name}</span>
                  <span className="text-[10px] text-muted-foreground capitalize mt-0.5">{role}</span>
                </div>
                <StatusBadge status={role} size="sm" showIcon={false} />
                <ChevronDown className="h-3.5 w-3.5 text-muted-foreground" />
              </button>

              {/* Dropdown Menu */}
              {isUserMenuOpen && (
                <div className="absolute right-0 mt-2 w-56 rounded-xl border border-border bg-card p-1.5 shadow-xl z-50 animate-in fade-in zoom-in-95 space-y-1">
                  <div className="px-3 py-2 border-b border-border text-xs">
                    <p className="font-bold text-foreground truncate">{user.name}</p>
                    <p className="text-[11px] text-muted-foreground truncate">{user.email}</p>
                  </div>

                  {role === 'citizen' && (
                    <Link
                      to="/citizen/profile"
                      onClick={() => setIsUserMenuOpen(false)}
                      className="flex items-center gap-2 px-3 py-2 text-xs font-medium rounded-lg text-foreground hover:bg-secondary transition-colors"
                    >
                      <User className="h-3.5 w-3.5 text-primary" /> My Resident Profile
                    </Link>
                  )}

                  <button
                    onClick={handleSignOut}
                    className="w-full flex items-center gap-2 px-3 py-2 text-xs font-semibold rounded-lg text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors"
                  >
                    <LogOut className="h-3.5 w-3.5" /> Sign Out
                  </button>
                </div>
              )}
            </div>
          ) : (
            <Link to="/sign-in">
              <button className="px-3 py-1.5 rounded-lg bg-primary text-primary-foreground text-xs font-bold shadow-xs">
                Sign In
              </button>
            </Link>
          )}
        </div>
      </div>
    </header>
  );
};
