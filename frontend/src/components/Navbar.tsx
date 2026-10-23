import { Link, useLocation } from 'react-router-dom';
import { useTheme } from '../hooks/useTheme';
import { useAuthRole } from '../hooks/useAuthRole';
import { useBoardInteraction } from '../hooks/useBoardInteraction';
import { Sun, Moon, User, ShieldCheck, Truck, RefreshCw, ListFilter } from 'lucide-react';
import { api } from '../lib/api';

export function Navbar() {
  const { theme, toggleTheme } = useTheme();
  const { role, loginAs } = useAuthRole();
  const { setIsKeyboardListOpen } = useBoardInteraction();
  const location = useLocation();

  const handleResetData = () => {
    api.resetDemoData();
  };

  return (
    <header className="sticky top-4 z-30 max-w-6xl mx-auto px-4 pointer-events-auto transition-all">
      <div className="w-full rounded-full p-1 bg-white/[0.035] border border-white/[0.08] shadow-[0_20px_50px_rgba(0,0,0,0.45)] ring-1 ring-white/[0.05]">
        <div className="w-full glass-panel rounded-full px-4 sm:px-6 h-13 flex items-center justify-between gap-4 border-0">
          {/* Left-aligned brand */}
          <div className="flex items-center gap-3">
            <Link
              to="/"
              className="flex items-center gap-2.5 group focus-visible:ring-2 focus-visible:ring-accent rounded-full"
            >
              <div className="w-8 h-8 rounded-full bg-accent/20 border border-accent/40 flex items-center justify-center text-accent group-hover:scale-105 transition-transform duration-300 ease-[cubic-bezier(0.32,0.72,0,1)] shadow-inner">
                <span className="w-2.5 h-2.5 rounded-sm bg-accent rotate-45" />
              </div>
              <div className="flex flex-col">
                <span className="font-headline font-bold text-xs tracking-headline text-ink leading-tight">
                  Public Waste Monitoring
                </span>
                <span className="text-[10px] text-muted tracking-tight hidden sm:inline">
                  Municipal Control Board
                </span>
              </div>
            </Link>
          </div>

          {/* Navigation Links with Floating Pill Styling */}
          <nav className="hidden md:flex items-center gap-1 text-xs font-semibold">
            <Link
              to="/"
              className={`px-3.5 py-1.5 rounded-full transition-all duration-300 ease-[cubic-bezier(0.32,0.72,0,1)] ${
                location.pathname === '/'
                  ? 'btn-accent font-bold shadow-md scale-[1.02]'
                  : 'text-muted hover:text-ink hover:bg-glass'
              }`}
            >
              Overview
            </Link>
            <Link
              to="/report"
              className={`px-3.5 py-1.5 rounded-full transition-all duration-300 ease-[cubic-bezier(0.32,0.72,0,1)] ${
                location.pathname === '/report'
                  ? 'btn-accent font-bold shadow-md scale-[1.02]'
                  : 'text-muted hover:text-ink hover:bg-glass'
              }`}
            >
              Report bin
            </Link>
            <Link
              to="/driver"
              className={`px-3.5 py-1.5 rounded-full transition-all duration-300 ease-[cubic-bezier(0.32,0.72,0,1)] ${
                location.pathname === '/driver'
                  ? 'bg-state-assigned text-[#06140f] font-bold shadow-md scale-[1.02]'
                  : 'text-muted hover:text-ink hover:bg-glass'
              }`}
            >
              Driver route
            </Link>
            <Link
              to="/supervisor"
              className={`px-3.5 py-1.5 rounded-full transition-all duration-300 ease-[cubic-bezier(0.32,0.72,0,1)] ${
                location.pathname === '/supervisor'
                  ? 'bg-state-verified text-[#06140f] font-bold shadow-md scale-[1.02]'
                  : 'text-muted hover:text-ink hover:bg-glass'
              }`}
            >
              Supervisor audit
            </Link>
          </nav>

        {/* Right side controls: Role Switcher, Theme Toggle, Board Objects List, Reset */}
        <div className="flex items-center gap-1.5">
          {/* Active Role Quick Switcher */}
          <div className="flex items-center p-0.5 rounded-full glass-panel text-xs">
            <button
              onClick={() => loginAs('citizen')}
              className={`flex items-center gap-1 px-2.5 py-1 rounded-full transition-colors ${
                role === 'citizen'
                  ? 'btn-accent font-bold shadow-sm'
                  : 'text-muted hover:text-ink'
              }`}
              title="Switch session to Citizen"
            >
              <User className="w-3 h-3" />
              <span className="hidden sm:inline">Citizen</span>
            </button>
            <button
              onClick={() => loginAs('driver')}
              className={`flex items-center gap-1 px-2.5 py-1 rounded-full transition-colors ${
                role === 'driver'
                  ? 'bg-state-assigned text-[#06140f] font-bold shadow-sm'
                  : 'text-muted hover:text-ink'
              }`}
              title="Switch session to Driver"
            >
              <Truck className="w-3 h-3" />
              <span className="hidden sm:inline">Driver</span>
            </button>
            <button
              onClick={() => loginAs('supervisor')}
              className={`flex items-center gap-1 px-2.5 py-1 rounded-full transition-colors ${
                role === 'supervisor'
                  ? 'bg-state-verified text-[#06140f] font-bold shadow-sm'
                  : 'text-muted hover:text-ink'
              }`}
              title="Switch session to Supervisor"
            >
              <ShieldCheck className="w-3 h-3" />
              <span className="hidden sm:inline">Supervisor</span>
            </button>
          </div>

          {/* Theme toggle */}
          <button
            onClick={toggleTheme}
            aria-label={`Switch to ${theme === 'light' ? 'dark' : 'light'} theme`}
            className="p-2 rounded-full glass-card text-muted hover:text-ink transition-colors"
          >
            {theme === 'light' ? <Moon className="w-3.5 h-3.5" /> : <Sun className="w-3.5 h-3.5 text-accent" />}
          </button>

          {/* Accessible 3D Board Objects Drawer Button */}
          <button
            onClick={() => setIsKeyboardListOpen(true)}
            aria-label="Accessible 3D board controls"
            title="Open accessible control list of bins, trucks and depot"
            className="p-2 rounded-full glass-card text-muted hover:text-ink transition-colors"
          >
            <ListFilter className="w-3.5 h-3.5" />
          </button>

          {/* Reset demo data */}
          <button
            onClick={handleResetData}
            aria-label="Reset test records"
            title="Reset test records"
            className="hidden lg:flex p-2 rounded-full glass-card text-muted hover:text-ink transition-colors"
          >
            <RefreshCw className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>
  </header>
  );
}
