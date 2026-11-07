import React from 'react';
import { NavLink } from 'react-router-dom';
import { useAuth } from '@/features/auth/AuthProvider';
import { 
  Home, 
  PlusCircle, 
  FileText, 
  Truck, 
  ShieldAlert, 
  CheckCircle, 
  BarChart3, 
  Users, 
  Map, 
  Layers
} from 'lucide-react';
import { cn } from '@/lib/utils';

export const DesktopSidebar: React.FC = () => {
  const { role, user } = useAuth();

  // Role-specific desktop navigation items
  const navConfigs: Record<
    string,
    Array<{ to: string; label: string; icon: React.ReactNode; end?: boolean }>
  > = {
    citizen: [
      { to: '/citizen', label: 'Overview', icon: <Home className="w-4 h-4" />, end: true },
      { to: '/citizen/report', label: 'Report Waste', icon: <PlusCircle className="w-4 h-4" /> },
      { to: '/citizen/reports', label: 'My Reports', icon: <FileText className="w-4 h-4" /> },
      { to: '/citizen/profile', label: 'My Profile', icon: <Users className="w-4 h-4" /> },
    ],
    driver: [
      { to: '/driver', label: 'Route Dashboard', icon: <Truck className="w-4 h-4" />, end: true },
    ],
    supervisor: [
      { to: '/admin', label: 'Operations Center', icon: <BarChart3 className="w-4 h-4" />, end: true },
      { to: '/admin/triage', label: 'Triage & Dispatch', icon: <ShieldAlert className="w-4 h-4" /> },
      { to: '/admin/verification', label: 'Driver Proof Audit', icon: <CheckCircle className="w-4 h-4" /> },
    ],
    admin: [
      { to: '/admin', label: 'Operations Command', icon: <BarChart3 className="w-4 h-4" />, end: true },
      { to: '/admin/triage', label: 'Triage & Dispatch', icon: <ShieldAlert className="w-4 h-4" /> },
      { to: '/admin/verification', label: 'Driver Proof Audit', icon: <CheckCircle className="w-4 h-4" /> },
      { to: '/admin/workers', label: 'Workforce & Fleet', icon: <Users className="w-4 h-4" /> },
      { to: '/admin/reports', label: 'Reports Explorer', icon: <Layers className="w-4 h-4" /> },
    ],
  };

  const currentNav = role ? navConfigs[role] || [] : [];

  return (
    <aside className="hidden lg:flex fixed left-0 top-16 bottom-0 w-64 flex-col border-r border-border bg-card/60 backdrop-blur-xs p-4 overflow-y-auto z-30">
      <div className="mb-6 px-3 py-2 rounded-xl bg-secondary/50 border border-border/50">
        <div className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
          Portal Scoping
        </div>
        <div className="mt-1 text-sm font-bold text-foreground capitalize flex items-center justify-between">
          <span>{role} Portal</span>
          <span className="text-[10px] px-2 py-0.5 rounded-full bg-primary/10 text-primary font-mono">
            v2.0
          </span>
        </div>
        {user?.ward_name && (
          <div className="mt-1 text-xs text-muted-foreground truncate" title={user.ward_name}>
            📍 {user.ward_name}
          </div>
        )}
      </div>

      <nav className="space-y-1.5 flex-1">
        {currentNav.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.end}
            className={({ isActive }) =>
              cn(
                'flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-colors',
                isActive
                  ? 'bg-primary text-primary-foreground font-semibold shadow-xs'
                  : 'text-muted-foreground hover:bg-secondary hover:text-foreground'
              )
            }
          >
            {item.icon}
            <span>{item.label}</span>
          </NavLink>
        ))}
      </nav>

      {/* Municipal SLA Badge at bottom */}
      <div className="mt-auto pt-4 border-t border-border/60 text-center">
        <p className="text-[11px] text-muted-foreground">
          BBMP Civic Service Assurance
        </p>
        <p className="text-[10px] font-mono text-emerald-600 dark:text-emerald-400 font-medium">
          Target: 24h Clean Clearance
        </p>
      </div>
    </aside>
  );
};

