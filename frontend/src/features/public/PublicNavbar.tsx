import React, { useState, useEffect } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useAuth } from '@/features/auth/AuthProvider';
import { demoMode } from '@/features/auth/demoMode';
import { Button } from '@/shared/ui/Button';
import { NotificationBell } from '@/shared/components/NotificationBell';
import { 
  Trash2, 
  Sun, 
  Moon, 
  ArrowRight, 
  Shield, 
  Globe, 
  Radio, 
  Menu, 
  X, 
  Search, 
  Activity, 
  Cpu, 
  Recycle, 
  HelpCircle 
} from 'lucide-react';

export const PublicNavbar: React.FC = () => {
  const { isSignedIn, role, signOut } = useAuth();
  const location = useLocation();
  const isLanding = location.pathname === '/';
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  const [isDark, setIsDark] = useState<boolean>(() => {
    return document.documentElement.classList.contains('dark') ||
      window.matchMedia('(prefers-color-scheme: dark)').matches;
  });

  const [lang, setLang] = useState<'en' | 'kn'>(() => {
    return (localStorage.getItem('cleancity_lang') as 'en' | 'kn') || 'en';
  });

  useEffect(() => {
    if (isDark) {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  }, [isDark]);

  // Close mobile menu on route change
  useEffect(() => {
    setIsMobileMenuOpen(false);
  }, [location.pathname]);

  const toggleTheme = () => {
    setIsDark(!isDark);
  };

  const toggleLanguage = () => {
    const nextLang = lang === 'en' ? 'kn' : 'en';
    setLang(nextLang);
    localStorage.setItem('cleancity_lang', nextLang);
    window.dispatchEvent(new CustomEvent('language_changed', { detail: nextLang }));
  };

  const navLinks = [
    { 
      to: isLanding ? '#how-it-works' : '/#how-it-works', 
      label: lang === 'kn' ? 'ಇದು ಹೇಗೆ ಕಾರ್ಯನಿರ್ವಹಿಸುತ್ತದೆ' : 'How it works',
      icon: HelpCircle,
      active: false
    },
    { 
      to: '/feed', 
      label: lang === 'kn' ? 'ಲೈವ್ ದೂರುಗಳು' : 'Live Feed',
      icon: Activity,
      active: location.pathname === '/feed' || location.pathname === '/complaints'
    },
    { 
      to: '/bins', 
      label: lang === 'kn' ? 'ಸ್ಮಾರ್ಟ್ ಬಿನ್‌ಗಳು' : 'Smart Bins',
      icon: Cpu,
      active: location.pathname === '/bins'
    },
    { 
      to: '/categories', 
      label: lang === 'kn' ? 'ತ್ಯಾಜ್ಯ ವಿಭಾಗಗಳು' : 'Categories',
      icon: Recycle,
      active: location.pathname === '/categories'
    },
    { 
      to: '/track', 
      label: lang === 'kn' ? 'ದೂರು ಟ್ರ್ಯಾಕ್ ಮಾಡಿ' : 'Track Status',
      icon: Search,
      active: location.pathname.startsWith('/track')
    },
  ];

  return (
    <>
      {/* Skip to Content for Accessibility */}
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:px-4 focus:py-2 focus:bg-emerald-700 focus:text-white focus:font-bold focus:rounded-md focus:shadow-lg focus:outline-hidden"
      >
        Skip to main content
      </a>

      <header className="sticky top-0 z-40 w-full border-b border-border/80 bg-background/95 backdrop-blur-md transition-colors">
        <div className="max-w-7xl mx-auto flex h-16 items-center justify-between px-4 sm:px-6 lg:px-8">
          {/* Brand & Logo */}
          <Link 
            to="/" 
            className="flex items-center gap-2.5 focus:outline-hidden focus:ring-2 focus:ring-primary rounded-xl pr-2 cursor-pointer group"
            aria-label="CleanCity Home"
          >
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-600 text-white shadow-md shadow-emerald-600/25 group-hover:bg-emerald-500 transition-colors">
              <Trash2 className="h-5 w-5" />
            </div>
            <div>
              <span className="text-base font-extrabold tracking-tight text-foreground flex items-center gap-1.5 font-display">
                CleanCity <span className="inline-flex items-center gap-1 text-[11px] font-mono px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 font-bold border border-emerald-500/20"><Radio className="w-2.5 h-2.5 animate-pulse text-emerald-500" /> LIVE</span>
              </span>
              <p className="text-[10px] uppercase font-mono tracking-wider text-muted-foreground hidden sm:block">
                Public Waste Monitoring System
              </p>
            </div>
          </Link>

          {/* Center Nav Links */}
          <nav className="hidden lg:flex items-center gap-1 text-sm font-medium" aria-label="Main Navigation">
            {navLinks.map((link) => (
              <Link
                key={link.to}
                to={link.to}
                className={`px-3 py-1.5 rounded-xl transition-all cursor-pointer font-medium text-xs ${
                  link.active
                    ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 font-bold'
                    : 'text-muted-foreground hover:text-foreground hover:bg-secondary/70'
                }`}
              >
                {link.label}
              </Link>
            ))}
          </nav>

          {/* Right Controls */}
          <div className="flex items-center gap-1.5 sm:gap-2.5">
            {/* Live In-App Notifications */}
            <NotificationBell />

            {/* Language Switcher */}
            <button
              onClick={toggleLanguage}
              className="flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold rounded-xl border border-border text-foreground hover:bg-secondary transition-colors cursor-pointer"
              title="Toggle English / Kannada"
              aria-label="Toggle language between English and Kannada"
            >
              <Globe className="w-3.5 h-3.5 text-muted-foreground" />
              <span>{lang === 'en' ? 'EN' : 'ಕನ್ನಡ'}</span>
            </button>

            {/* Theme Toggle */}
            <button
              onClick={toggleTheme}
              className="p-2 rounded-xl text-muted-foreground hover:text-foreground hover:bg-secondary transition-colors cursor-pointer"
              title={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
              aria-label="Toggle dark mode"
            >
              {isDark ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4 text-slate-700" />}
            </button>

            {/* Auth or Dashboard CTA */}
            {demoMode && isSignedIn && (
              <Button variant="ghost" size="sm" onClick={() => void signOut()}>Exit demo</Button>
            )}
            {isSignedIn ? (
              <Link to={role === 'admin' ? '/admin' : '/feed'} className="hidden sm:inline-block">
                <Button size="sm" variant="outline" className="font-bold border-emerald-600/50 text-emerald-700 dark:text-emerald-300 gap-1.5">
                  <Shield className="w-3.5 h-3.5" />
                  {role === 'admin' ? 'Command Center' : 'My Reports'}
                </Button>
              </Link>
            ) : (
              <Link to="/sign-in" className="hidden sm:inline-block">
                <Button variant="ghost" size="sm" className="text-xs text-muted-foreground hover:text-foreground">
                  Sign in
                </Button>
              </Link>
            )}

            {/* Primary Action Button (Single Primary CTA) */}
            <Link to="/report">
              <Button size="sm" className="font-bold shadow-md shadow-emerald-600/20 bg-emerald-600 hover:bg-emerald-700 text-white gap-1.5">
                <span>{lang === 'kn' ? 'ದೂರು ಸಲ್ಲಿಸಿ' : 'Report a problem'}</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Button>
            </Link>

            {/* Mobile Menu Hamburger Toggle */}
            <button
              onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
              className="lg:hidden p-2 rounded-xl text-muted-foreground hover:text-foreground hover:bg-secondary transition-colors cursor-pointer"
              aria-label="Toggle navigation menu"
              aria-expanded={isMobileMenuOpen}
            >
              {isMobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Mobile Slide-Down Drawer */}
        {isMobileMenuOpen && (
          <div className="lg:hidden border-t border-border/80 bg-background/98 backdrop-blur-xl px-4 py-4 space-y-2 shadow-xl animate-in slide-in-from-top-2 duration-200">
            <nav className="flex flex-col space-y-1" aria-label="Mobile Navigation">
              {navLinks.map((link) => {
                const Icon = link.icon;
                return (
                  <Link
                    key={link.to}
                    to={link.to}
                    onClick={() => setIsMobileMenuOpen(false)}
                    className={`flex items-center gap-3 px-3.5 py-3 rounded-xl text-sm font-semibold transition-colors cursor-pointer ${
                      link.active
                        ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 font-bold'
                        : 'text-muted-foreground hover:text-foreground hover:bg-secondary'
                    }`}
                  >
                    <Icon className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                    <span>{link.label}</span>
                  </Link>
                );
              })}

              <div className="pt-3 border-t border-border/60 flex flex-col gap-2">
                {isSignedIn ? (
                  <Link 
                    to={role === 'admin' ? '/admin' : '/feed'}
                    onClick={() => setIsMobileMenuOpen(false)}
                  >
                    <Button variant="outline" className="w-full justify-center gap-2 text-xs font-bold border-emerald-600/50">
                      <Shield className="w-4 h-4 text-emerald-600" />
                      {role === 'admin' ? 'Open Command Center' : 'View My Reports'}
                    </Button>
                  </Link>
                ) : (
                  <Link 
                    to="/sign-in"
                    onClick={() => setIsMobileMenuOpen(false)}
                  >
                    <Button variant="outline" className="w-full justify-center text-xs font-semibold">
                      Sign in
                    </Button>
                  </Link>
                )}
              </div>
            </nav>
          </div>
        )}
      </header>
    </>
  );
};
