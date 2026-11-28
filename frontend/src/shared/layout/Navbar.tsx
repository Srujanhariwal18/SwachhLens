import React, { useState, useEffect, useRef } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '@/features/auth/AuthProvider';
import { StatusBadge } from '@/shared/components/StatusBadge';
import {
  Leaf,
  Sun,
  Moon,
  Bell,
  LogOut,
  ChevronDown,
  ExternalLink,
} from 'lucide-react';

export const Navbar: React.FC = () => {
  const { user, role, signOut, isSignedIn } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [isDark, setIsDark] = useState<boolean>(() => {
    return (
      document.documentElement.classList.contains('dark') ||
      window.matchMedia('(prefers-color-scheme: dark)').matches
    );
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

  const handleSignOut = async () => {
    await signOut();
    navigate('/sign-in');
  };

  const getPageTitle = (): string => {
    const path = location.pathname;
    if (path === '/admin') return 'Overview';
    if (path === '/admin/triage') return 'Report Triage';
    if (path.startsWith('/admin/reports/')) return 'Incident Details';
    if (path === '/admin/reports') return 'Reports Explorer';
    return 'Operations';
  };

  return (
    <header className="sticky top-0 z-40 w-full border-b border-border/70 bg-background/85 backdrop-blur-xl">
      <div className="flex h-16 items-center justify-between px-4 sm:px-6 lg:px-8">
        {/* Left: Brand & Page Title */}
        <div className="flex items-center gap-3.5">
          <Link to="/" className="flex items-center gap-2.5 group">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary text-primary-foreground shadow-sm shadow-primary/20 group-hover:scale-105 transition-transform">
              <Leaf className="h-4.5 w-4.5" />
            </div>
            <span className="text-base font-bold tracking-tight text-foreground hidden sm:flex items-center gap-2 font-display">
              CleanCity
              <span className="text-[10px] font-mono uppercase px-1.5 py-0.5 rounded-md bg-secondary text-muted-foreground font-semibold">
                Ops
              </span>
            </span>
          </Link>

          <div className="h-4 w-px bg-border hidden sm:block" />
          <h2 className="text-sm font-semibold text-foreground truncate max-w-[180px] md:max-w-md">
            {getPageTitle()}
          </h2>
        </div>

        {/* Right: Utilities & User Menu */}
        <div className="flex items-center gap-2">
          <Link
            to="/"
            className="hidden md:inline-flex items-center gap-1.5 h-9 px-3 rounded-xl text-xs font-medium text-muted-foreground hover:text-foreground hover:bg-secondary/70 transition-colors"
          >
            <span>Public Portal</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </Link>

          <div className="relative">
            <button
              onClick={() => setShowNotificationsToast(!showNotificationsToast)}
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-border/80 bg-card text-muted-foreground hover:bg-secondary hover:text-foreground transition-colors relative cursor-pointer"
              aria-label="View notifications"
            >
              <Bell className="h-4 w-4" />
              <span className="absolute top-2 right-2 h-2 w-2 rounded-full bg-emerald-500 ring-2 ring-card" />
            </button>

            {showNotificationsToast && (
              <div className="absolute right-0 mt-2 w-72 p-3.5 rounded-2xl bg-card border border-border shadow-xl z-50 text-xs space-y-2 animate-in fade-in zoom-in-95">
                <div className="flex items-center justify-between font-semibold text-foreground">
                  <span>System Status</span>
                  <span className="text-[10px] text-emerald-600 dark:text-emerald-400 uppercase font-mono">
                    Healthy
                  </span>
                </div>
                <p className="text-muted-foreground leading-relaxed">
                  All municipal reporting, triage, and telemetry pipelines are synced and operational.
                </p>
              </div>
            )}
          </div>

          <button
            onClick={toggleTheme}
            className="flex h-9 w-9 items-center justify-center rounded-xl border border-border/80 bg-card text-muted-foreground hover:bg-secondary hover:text-foreground transition-colors cursor-pointer"
            aria-label="Toggle color theme"
          >
            {isDark ? <Sun className="h-4 w-4 text-amber-400" /> : <Moon className="h-4 w-4" />}
          </button>

          {isSignedIn && user && (
            <div className="relative" ref={userMenuRef}>
              <button
                onClick={() => setIsUserMenuOpen(!isUserMenuOpen)}
                className="flex items-center gap-2 rounded-xl border border-border/80 bg-card px-2.5 py-1.5 text-left hover:bg-secondary/70 transition-colors cursor-pointer"
              >
                <div className="flex h-6 w-6 items-center justify-center rounded-lg bg-primary/10 text-primary text-xs font-bold">
                  {(user.name || user.email || 'A').charAt(0).toUpperCase()}
                </div>
                <div className="hidden md:block leading-tight">
                  <div className="text-xs font-semibold text-foreground max-w-[120px] truncate">
                    {user.name || user.email}
                  </div>
                </div>
                <ChevronDown className="h-3.5 w-3.5 text-muted-foreground" />
              </button>

              {isUserMenuOpen && (
                <div className="absolute right-0 mt-2 w-56 rounded-2xl bg-card border border-border shadow-xl py-2 z-50 animate-in fade-in zoom-in-95">
                  <div className="px-3.5 py-2 border-b border-border/60">
                    <div className="text-xs font-semibold text-foreground truncate">{user.name}</div>
                    <div className="text-[11px] text-muted-foreground truncate">{user.email}</div>
                    {role && (
                      <div className="mt-1.5">
                        <StatusBadge status="verified" size="sm" showIcon={false} className="uppercase" />
                      </div>
                    )}
                  </div>
                  <div className="p-1.5">
                    <button
                      onClick={() => void handleSignOut()}
                      className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-xs font-medium text-rose-600 dark:text-rose-400 hover:bg-rose-500/10 transition-colors cursor-pointer"
                    >
                      <LogOut className="h-3.5 w-3.5" />
                      <span>Sign Out</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </header>
  );
};
