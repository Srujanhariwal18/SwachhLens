import React, { useState, useEffect } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { useAuth } from '@/features/auth/AuthProvider';
import { Button } from '@/shared/ui/Button';
import { Trash2, Sun, Moon, ArrowRight, Shield, Globe } from 'lucide-react';
import { cn } from '@/lib/utils';

export const PublicNavbar: React.FC = () => {
  const { isSignedIn, role } = useAuth();
  const location = useLocation();
  const isLanding = location.pathname === '/';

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
    { to: isLanding ? '#how-it-works' : '/#how-it-works', label: lang === 'kn' ? 'ಇದು ಹೇಗೆ ಕಾರ್ಯನಿರ್ವಹಿಸುತ್ತದೆ' : 'How it works' },
    { to: isLanding ? '#categories' : '/#categories', label: lang === 'kn' ? 'ತ್ಯಾಜ್ಯ ವಿಭಾಗಗಳು' : 'Categories' },
    { to: '/feed', label: lang === 'kn' ? 'ಲೈವ್ ದೂರುಗಳು' : 'Live Feed' },
  ];

  return (
    <>
      {/* Skip to Content for Accessibility */}
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:px-4 focus:py-2 focus:bg-[#0F6B47] focus:text-white focus:font-bold focus:rounded-md focus:shadow-lg focus:outline-hidden"
      >
        Skip to main content
      </a>

      <header className="sticky top-0 z-40 w-full border-b border-border/80 bg-background/95 backdrop-blur-md transition-colors">
        <div className="max-w-7xl mx-auto flex h-16 items-center justify-between px-4 sm:px-6 lg:px-8">
          {/* Brand & Logo */}
          <Link 
            to="/" 
            className="flex items-center gap-2.5 focus:outline-hidden focus:ring-2 focus:ring-primary rounded-lg pr-2"
            aria-label="CleanCity Bengaluru Home"
          >
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#0F6B47] text-white shadow-xs">
              <Trash2 className="h-5 w-5" />
            </div>
            <div>
              <span className="text-base font-bold tracking-tight text-foreground flex items-center gap-1.5 font-display">
                CleanCity <span className="text-xs font-normal text-muted-foreground hidden sm:inline">• Bengaluru</span>
              </span>
              <p className="text-[10px] uppercase font-mono tracking-wider text-muted-foreground hidden sm:block">
                BBMP Municipal Operations
              </p>
            </div>
          </Link>

          {/* Center Nav Links */}
          <nav className="hidden md:flex items-center gap-1 text-sm font-medium" aria-label="Main Navigation">
            {navLinks.map((link) => (
              <a
                key={link.to}
                href={link.to}
                className="px-3 py-1.5 rounded-md text-muted-foreground hover:text-foreground hover:bg-secondary/60 transition-colors"
              >
                {link.label}
              </a>
            ))}
          </nav>

          {/* Right Controls */}
          <div className="flex items-center gap-2 sm:gap-3">
            {/* Language Switcher */}
            <button
              onClick={toggleLanguage}
              className="flex items-center gap-1 px-2.5 py-1 text-xs font-semibold rounded-md border border-border text-foreground hover:bg-secondary transition-colors"
              title="Toggle English / Kannada"
              aria-label="Toggle language between English and Kannada"
            >
              <Globe className="w-3.5 h-3.5 text-muted-foreground" />
              <span>{lang === 'en' ? 'ಕನ್ನಡ' : 'English'}</span>
            </button>

            {/* Dark / Light Toggle */}
            <button
              onClick={toggleTheme}
              className="flex h-8 w-8 items-center justify-center rounded-md border border-border text-muted-foreground hover:bg-secondary hover:text-foreground transition-colors"
              aria-label="Toggle dark mode"
            >
              {isDark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>

            {/* Sign in quiet link (only when logged out) */}
            {!isSignedIn && (
              <Link
                to="/sign-in"
                className="text-xs font-semibold text-muted-foreground hover:text-foreground px-2 py-1 transition-colors hidden sm:inline"
              >
                Sign in
              </Link>
            )}

            {/* ONE Primary Button: "Report a problem" (becomes "Go to dashboard" when logged in) */}
            {isSignedIn && role ? (
              <Link to={role === 'supervisor' ? '/admin' : `/${role}`}>
                <Button size="sm" className="bg-[#0F6B47] hover:bg-[#0B5236] text-white font-bold text-xs sm:text-sm px-3.5 h-9 rounded-md shadow-xs">
                  Go to dashboard
                </Button>
              </Link>
            ) : (
              <Link to="/report">
                <Button size="sm" className="bg-[#0F6B47] hover:bg-[#0B5236] text-white font-bold text-xs sm:text-sm px-3.5 h-9 rounded-md shadow-xs">
                  {lang === 'kn' ? 'ಸಮಸ್ಯೆ ವರದಿ ಮಾಡಿ' : 'Report a problem'}
                </Button>
              </Link>
            )}
          </div>
        </div>
      </header>
    </>
  );
};
