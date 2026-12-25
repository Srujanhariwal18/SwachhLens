import React from 'react';
import { NavLink, Link } from 'react-router-dom';
import { useAuth } from '@/features/auth/AuthProvider';
import {
  Home,
  PlusCircle,
  ShieldAlert,
  BarChart3,
  Layers,
  ArrowUpRight,
  Compass,
  MapPin,
} from 'lucide-react';
import { cn } from '@/lib/utils';

export const DesktopSidebar: React.FC = () => {
  const { role } = useAuth();

  const navConfigs: Record<
    string,
    Array<{ to: string; label: string; icon: React.ReactNode; end?: boolean }>
  > = {
    citizen: [
      { to: '/feed', label: 'Live Feed', icon: <Layers className="w-4 h-4" />, end: true },
      { to: '/report', label: 'Report Issue', icon: <PlusCircle className="w-4 h-4" /> },
      { to: '/bins', label: 'Smart Bins', icon: <Home className="w-4 h-4" /> },
      { to: '/track', label: 'Track Ticket', icon: <MapPin className="w-4 h-4" /> },
    ],
    admin: [
      { to: '/admin', label: 'Overview', icon: <BarChart3 className="w-4 h-4" />, end: true },
      { to: '/admin/triage', label: 'Report Triage', icon: <ShieldAlert className="w-4 h-4" /> },
      { to: '/admin/reports', label: 'Reports Explorer', icon: <Layers className="w-4 h-4" /> },
      { to: '/admin/city', label: '3D City View', icon: <Compass className="w-4 h-4" /> },
    ],
  };

  const currentNav = role ? navConfigs[role] || [] : [];

  return (
    <aside className="hidden lg:flex fixed left-0 top-16 bottom-0 w-64 flex-col border-r border-border/70 bg-card p-4 overflow-y-auto z-30 no-print">
      <div className="mb-5 px-3.5 py-3 rounded-2xl bg-gradient-to-br from-[#064E3B] to-[#071A14] text-white border border-emerald-500/20">
        <div className="text-[10px] font-mono font-semibold uppercase tracking-wider text-emerald-300">
          Workspace
        </div>
        <div className="mt-0.5 text-sm font-bold capitalize font-display">
          {role} Command Console
        </div>
      </div>

      <nav className="space-y-1 flex-1" aria-label="Workspace Navigation">
        {currentNav.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.end}
            className={({ isActive }) =>
              cn(
                'flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-all duration-150',
                isActive
                  ? 'bg-primary text-primary-foreground font-semibold shadow-xs'
                  : 'text-muted-foreground hover:bg-secondary/80 hover:text-foreground'
              )
            }
          >
            {item.icon}
            <span>{item.label}</span>
          </NavLink>
        ))}
      </nav>

      <div className="mt-auto pt-4 border-t border-border/60 space-y-1">
        <Link
          to="/feed"
          className="flex items-center justify-between px-3 py-2 rounded-xl text-xs font-medium text-muted-foreground hover:bg-secondary/70 hover:text-foreground transition-colors"
        >
          <span>Public Feed</span>
          <ArrowUpRight className="w-3.5 h-3.5" />
        </Link>
        <Link
          to="/bins"
          className="flex items-center justify-between px-3 py-2 rounded-xl text-xs font-medium text-muted-foreground hover:bg-secondary/70 hover:text-foreground transition-colors"
        >
          <span>Smart Bins Map</span>
          <ArrowUpRight className="w-3.5 h-3.5" />
        </Link>
      </div>
    </aside>
  );
};
