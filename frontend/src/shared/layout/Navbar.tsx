import React, { useState, useEffect, useRef } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '@/features/auth/AuthProvider';
import { NotificationBell } from '@/shared/components/NotificationBell';
import { useThemeMode } from '@/lib/useThemeMode';
import {
  Leaf,
  Sun,
  Moon,
  LogOut,
  ChevronDown,
  ExternalLink,
  ShieldCheck,
} from 'lucide-react';

export const Navbar: React.FC = () => {
  const { user, role, signOut, isSignedIn } = useAuth();
  const { isDark, toggleTheme } = useThemeMode();
  const navigate = useNavigate();
  const location = useLocation();

  const [isUserMenuOpen, setIsUserMenuOpen] = useState(false);
  const userMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (userMenuRef.current && !userMenuRef.current.contains(e.target as Node)) {
        setIsUserMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleSignOut = async () => {
    await signOut();
    navigate('/sign-in');
  };

  const getPageTitle = (): string => {
    const path = location.pathname;
    if (path === '/admin') return 'Command Overview';
    if (path === '/admin/triage') return 'Report Triage';
    if (path === '/admin/city') return '3D City View';
    if (path.startsWith('/admin/reports/')) return 'Incident Details';
    if (path === '/admin/reports') return 'Reports Explorer';
    return 'Operations';
  };

  return (
    <header className="sticky top-0 z-40 w-full border-b border-border/70 bg-card/90 backdrop-blur-xl no-print">
      <div className="flex h-16 items-center justify-between px-4 sm:px-6 lg:px-8 gap-3">
        <div className="flex items-center gap-3.5 min-w-0">
          <Link to="/" className="flex items-center gap-2.5 group shrink-0">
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
          <h2 className="text-sm font-semibold text-foreground truncate">{getPageTitle()}</h2>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <Link
            to="/"
            className="hidden md:inline-flex items-center gap-1.5 h-9 px-3 rounded-xl text-xs font-medium text-muted-foreground hover:text-foreground hover:bg-secondary/70 transition-colors"
          >
            <span>Public Portal</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </Link>

          <NotificationBell />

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
                <div className="flex h-6 w-6 items-center justify-center rounded-lg bg-primary/15 text-primary text-xs font-bold">
                  {(user.name || user.email || 'A').charAt(0).toUpperCase()}
                </div>
                <span className="hidden md:block text-xs font-semibold text-foreground max-w-[120px] truncate">
                  {user.name || user.email}
                </span>
                <ChevronDown className="h-3.5 w-3.5 text-muted-foreground" />
              </button>

              {isUserMenuOpen && (
                <div className="absolute right-0 mt-2 w-56 rounded-2xl bg-card border border-border shadow-xl py-2 z-50">
                  <div className="px-3.5 py-2 border-b border-border/60 space-y-1">
                    <div className="text-xs font-semibold text-foreground truncate">{user.name}</div>
                    <div className="text-[11px] text-muted-foreground truncate">{user.email}</div>
                    {role && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-primary/10 text-primary text-[10px] font-bold uppercase">
                        <ShieldCheck className="w-3 h-3" /> {role}
                      </span>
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
