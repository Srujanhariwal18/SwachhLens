import React, { useState, useEffect } from 'react';
import { Link, NavLink } from 'react-router-dom';
import { useAuth } from '@/features/auth/AuthProvider';
import { Button } from '@/shared/ui/Button';
import { Trash2, Sun, Moon, ArrowRight, Camera, Search, Layers, Shield, Sparkles } from 'lucide-react';
import { cn } from '@/lib/utils';

export const PublicNavbar: React.FC = () => {
  const { isSignedIn, role } = useAuth();
  const [isDark, setIsDark] = useState<boolean>(() => {
    return document.documentElement.classList.contains('dark') ||
      window.matchMedia('(prefers-color-scheme: dark)').matches;
  });

  useEffect(() => {
    if (isDark) {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  }, [isDark]);

  const toggleTheme = () => {
    setIsDark(!isDark);
  };

  const navLinks = [
    { to: '/', label: 'Home' },
    { to: '/track', label: 'Track Complaint', icon: <Search className="w-3.5 h-3.5 mr-1" /> },
    { to: '/feed', label: 'Public Feed', icon: <Layers className="w-3.5 h-3.5 mr-1" /> },
    { to: '/wards', label: 'Wards & Coverage' },
    { to: '/how-it-works', label: 'How It Works' },
  ];

  return (
    <header className="sticky top-0 z-40 w-full border-b border-border bg-card/85 backdrop-blur-md">
      <div className="max-w-7xl mx-auto flex h-16 items-center justify-between px-4 sm:px-6 lg:px-8">
        {/* Brand & Logo */}
        <Link to="/" className="flex items-center gap-2.5 group">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-600 to-teal-700 text-white shadow-md shadow-emerald-700/20 group-hover:scale-105 transition-transform">
            <Trash2 className="h-5 w-5" />
          </div>
          <div>
            <span className="text-base font-bold tracking-tight text-foreground flex items-center gap-1.5">
              CleanCity <span className="text-emerald-600 dark:text-emerald-400 text-xs uppercase px-1.5 py-0.5 rounded-md bg-emerald-500/10 font-mono font-bold">CIVICOPS</span>
            </span>
            <p className="text-[11px] text-muted-foreground hidden sm:block">
              Public Municipal Waste Monitoring
            </p>
          </div>
        </Link>

        {/* Center Nav Links */}
        <nav className="hidden lg:flex items-center gap-1">
          {navLinks.map((link) => (
            <NavLink
              key={link.to}
              to={link.to}
              className={({ isActive }) =>
                cn(
                  'flex items-center px-3 py-1.5 rounded-lg text-sm font-medium transition-colors',
                  isActive && link.to !== '/'
                    ? 'text-emerald-700 dark:text-emerald-400 font-bold bg-emerald-500/10'
                    : 'text-muted-foreground hover:text-foreground hover:bg-secondary'
                )
              }
            >
              {link.icon}
              {link.label}
            </NavLink>
          ))}
        </nav>

        {/* Right Action Buttons */}
        <div className="flex items-center gap-2 sm:gap-3">
          {/* Public Report Waste Button (Instant / No login needed) */}
          <Link to="/report">
            <Button
              size="sm"
              className="bg-gradient-to-r from-emerald-600 to-teal-700 hover:from-emerald-700 hover:to-teal-800 text-white font-bold text-xs sm:text-sm shadow-md shadow-emerald-900/15 gap-1.5 border-0"
            >
              <Camera className="w-4 h-4" />
              <span>Report Waste</span>
              <span className="hidden sm:inline-block text-[10px] font-normal uppercase opacity-90 px-1 py-0.2 bg-white/20 rounded font-mono">
                Public
              </span>
            </Button>
          </Link>

          {/* Dark / Light Toggle */}
          <button
            onClick={toggleTheme}
            className="flex h-9 w-9 items-center justify-center rounded-lg border border-border text-muted-foreground hover:bg-secondary hover:text-foreground transition-colors"
            aria-label="Toggle theme"
          >
            {isDark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>

          {/* Staff Login / Dashboard */}
          {isSignedIn && role ? (
            <Link to={role === 'supervisor' ? '/admin' : `/${role}`}>
              <Button variant="outline" size="sm" className="gap-1.5 text-xs font-semibold">
                <span className="capitalize">{role === 'supervisor' ? 'Admin' : role} Portal</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Button>
            </Link>
          ) : (
            <Link to="/sign-in">
              <Button variant="ghost" size="sm" className="text-xs text-muted-foreground hover:text-foreground gap-1.5">
                <Shield className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Staff Sign In</span>
                <span className="sm:hidden">Staff</span>
              </Button>
            </Link>
          )}
        </div>
      </div>
    </header>
  );
};
