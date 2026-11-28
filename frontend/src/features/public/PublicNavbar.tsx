import React, { useState, useEffect } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useAuth } from '@/features/auth/AuthProvider';
import { demoMode } from '@/features/auth/demoMode';
import { Button } from '@/shared/ui/Button';
import { NotificationBell } from '@/shared/components/NotificationBell';
import {
  Leaf,
  Sun,
  Moon,
  ArrowRight,
  Shield,
  Globe,
  Menu,
  X,
  Search,
  Activity,
  Cpu,
  Recycle,
} from 'lucide-react';

export const PublicNavbar: React.FC = () => {
  const { isSignedIn, role, signOut } = useAuth();
  const location = useLocation();
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  const [isDark, setIsDark] = useState<boolean>(() => {
    return (
      document.documentElement.classList.contains('dark') ||
      window.matchMedia('(prefers-color-scheme: dark)').matches
    );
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

  useEffect(() => {
    setIsMobileMenuOpen(false);
  }, [location.pathname]);

  const toggleTheme = () => setIsDark(!isDark);

  const toggleLanguage = () => {
    const nextLang = lang === 'en' ? 'kn' : 'en';
    setLang(nextLang);
    localStorage.setItem('cleancity_lang', nextLang);
    window.dispatchEvent(new CustomEvent('language_changed', { detail: nextLang }));
  };

  const navLinks = [
    {
      to: '/feed',
      label: lang === 'kn' ? 'ಲೈವ್ ಫೀಡ್' : 'Reports',
      icon: Activity,
      active: location.pathname === '/feed' || location.pathname === '/complaints',
    },
    {
      to: '/bins',
      label: lang === 'kn' ? 'ಸ್ಮಾರ್ಟ್ ಬಿನ್‌ಗಳು' : 'Smart Bins',
      icon: Cpu,
      active: location.pathname === '/bins',
    },
    {
      to: '/categories',
      label: lang === 'kn' ? 'ವಿಭಾಗಗಳು' : 'Waste guide',
      icon: Recycle,
      active: location.pathname === '/categories',
    },
    {
      to: '/track',
      label: lang === 'kn' ? 'ಟ್ರ್ಯಾಕ್ ಮಾಡಿ' : 'Track',
      icon: Search,
      active: location.pathname.startsWith('/track'),
    },
  ];

  return (
    <>
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:px-4 focus:py-2 focus:bg-primary focus:text-primary-foreground focus:font-semibold focus:rounded-xl focus:shadow-lg"
      >
        Skip to main content
      </a>

      <header className="sticky top-0 z-40 w-full border-b border-border/60 bg-card/95 backdrop-blur-xl transition-colors">
        <div className="max-w-7xl mx-auto flex h-16 items-center justify-between px-4 sm:px-6 lg:px-8 gap-4">
          {/* Brand Logo */}
          <Link
            to="/"
            className="flex items-center gap-2.5 rounded-xl focus:outline-hidden group shrink-0"
            aria-label="CleanCity Home"
          >
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary text-primary-foreground shadow-sm shadow-primary/20 group-hover:scale-105 transition-transform duration-150">
              <Leaf className="h-5 w-5" />
            </div>
            <span className="text-xl font-bold tracking-tight text-foreground font-display">
              CleanCity
            </span>
          </Link>

          {/* Center Nav Links */}
          <nav className="hidden lg:flex items-center gap-1" aria-label="Main Navigation">
            {navLinks.map((link) => (
              <Link
                key={link.to}
                to={link.to}
                aria-current={link.active ? 'page' : undefined}
                className={`px-3.5 py-1.5 rounded-lg text-sm font-medium transition-colors ${
                  link.active
                    ? 'bg-secondary text-foreground font-semibold'
                    : 'text-muted-foreground hover:text-foreground hover:bg-secondary/60'
                }`}
              >
                {link.label}
              </Link>
            ))}
          </nav>

          {/* Right Controls */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <NotificationBell />

            <button
              onClick={toggleLanguage}
              className="hidden sm:inline-flex items-center gap-1.5 h-9 px-2.5 text-xs font-medium rounded-xl border border-border/80 bg-card text-muted-foreground hover:text-foreground hover:bg-secondary/70 transition-colors cursor-pointer"
              title="Toggle English / Kannada"
              aria-label="Toggle language between English and Kannada"
            >
              <Globe className="w-3.5 h-3.5" />
              <span>{lang === 'en' ? 'EN' : 'ಕನ್ನಡ'}</span>
            </button>

            <button
              onClick={toggleTheme}
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-border/80 bg-card text-muted-foreground hover:text-foreground hover:bg-secondary/70 transition-colors cursor-pointer"
              title={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
              aria-label="Toggle dark mode"
            >
              {isDark ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4" />}
            </button>

            {isSignedIn && (
              <Button variant="ghost" size="sm" onClick={() => void signOut()} className="hidden md:inline-flex">
                {demoMode ? 'Exit demo' : 'Sign out'}
              </Button>
            )}

            {isSignedIn ? (
              <Link to={role === 'admin' ? '/admin' : '/feed'} className="hidden sm:inline-block">
                <Button size="sm" variant="outline" className="gap-1.5">
                  <Shield className="w-3.5 h-3.5 text-primary" />
                  {role === 'admin' ? 'Operations' : 'My Feed'}
                </Button>
              </Link>
            ) : (
              <Link to="/sign-in" className="hidden sm:inline-block">
                <Button variant="ghost" size="sm">
                  Sign in
                </Button>
              </Link>
            )}

            <Link to="/report">
              <Button size="sm" className="gap-1.5">
                <span>{lang === 'kn' ? 'ದೂರು ಸಲ್ಲಿಸಿ' : 'Report Issue'}</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Button>
            </Link>

            <button
              onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
              className="lg:hidden flex h-9 w-9 items-center justify-center rounded-xl border border-border/80 bg-card text-muted-foreground hover:text-foreground transition-colors cursor-pointer"
              aria-label="Toggle navigation menu"
              aria-expanded={isMobileMenuOpen}
            >
              {isMobileMenuOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
            </button>
          </div>
        </div>

        {/* Mobile Drawer */}
        {isMobileMenuOpen && (
          <div className="lg:hidden border-t border-border/60 bg-background/95 backdrop-blur-xl px-4 py-4 space-y-2 shadow-lg animate-in slide-in-from-top-2 duration-150">
            <nav className="flex flex-col space-y-1" aria-label="Mobile Navigation">
              {navLinks.map((link) => {
                const Icon = link.icon;
                return (
                  <Link
                    key={link.to}
                    to={link.to}
                    onClick={() => setIsMobileMenuOpen(false)}
                    className={`flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-colors ${
                      link.active
                        ? 'bg-primary/10 text-primary font-semibold'
                        : 'text-muted-foreground hover:text-foreground hover:bg-secondary'
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                    <span>{link.label}</span>
                  </Link>
                );
              })}

              <div className="pt-3 mt-2 border-t border-border/60 flex items-center gap-2">
                <button
                  onClick={toggleLanguage}
                  className="flex-1 flex items-center justify-center gap-1.5 h-10 rounded-xl border border-border bg-card text-xs font-medium text-foreground"
                >
                  <Globe className="w-3.5 h-3.5" />
                  <span>{lang === 'en' ? 'English' : 'ಕನ್ನಡ'}</span>
                </button>
                {isSignedIn ? (
                  <Link
                    to={role === 'admin' ? '/admin' : '/feed'}
                    onClick={() => setIsMobileMenuOpen(false)}
                    className="flex-1"
                  >
                    <Button variant="outline" className="w-full justify-center gap-1.5">
                      <Shield className="w-4 h-4 text-primary" />
                      {role === 'admin' ? 'Operations' : 'My Feed'}
                    </Button>
                  </Link>
                ) : (
                  <Link
                    to="/sign-in"
                    onClick={() => setIsMobileMenuOpen(false)}
                    className="flex-1"
                  >
                    <Button variant="outline" className="w-full justify-center">
                      Sign in
                    </Button>
                  </Link>
                )}
              </div>
              {isSignedIn && (
                <Button variant="ghost" className="w-full" onClick={() => void signOut()}>
                  {demoMode ? 'Exit demo' : 'Sign out'}
                </Button>
              )}
            </nav>
          </div>
        )}
      </header>
    </>
  );
};
