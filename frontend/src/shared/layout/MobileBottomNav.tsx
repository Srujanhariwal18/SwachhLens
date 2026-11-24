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

export const MobileBottomNav: React.FC = () => {
  const { role } = useAuth();

  const navConfigs: Record<
    string,
    Array<{ to: string; label: string; icon: React.ReactNode; end?: boolean }>
  > = {
    citizen: [
      { to: '/feed', label: 'Feed', icon: <Layers className="w-5 h-5" />, end: true },
      { to: '/report', label: 'Report', icon: <PlusCircle className="w-5 h-5" /> },
      { to: '/bins', label: 'Smart Bins', icon: <Home className="w-5 h-5" /> },
    ],
    driver: [
      { to: '/driver', label: 'Route', icon: <Truck className="w-5 h-5" />, end: true },
    ],
    supervisor: [
      { to: '/admin', label: 'Command', icon: <BarChart3 className="w-5 h-5" />, end: true },
      { to: '/admin/triage', label: 'Triage', icon: <ShieldAlert className="w-5 h-5" /> },
      { to: '/admin/verification', label: 'Verify', icon: <CheckCircle className="w-5 h-5" /> },
      { to: '/admin/workers', label: 'Fleet', icon: <Users className="w-5 h-5" /> },
      { to: '/admin/reports', label: 'Reports', icon: <Layers className="w-5 h-5" /> },
    ],
    admin: [
      { to: '/admin', label: 'Command', icon: <BarChart3 className="w-5 h-5" />, end: true },
      { to: '/admin/triage', label: 'Triage', icon: <ShieldAlert className="w-5 h-5" /> },
      { to: '/admin/verification', label: 'Audit', icon: <CheckCircle className="w-5 h-5" /> },
      { to: '/admin/workers', label: 'Fleet', icon: <Users className="w-5 h-5" /> },
      { to: '/admin/reports', label: 'Reports', icon: <Layers className="w-5 h-5" /> },
    ],
  };

  const currentNav = role ? navConfigs[role] || [] : [];

  return (
    <nav className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-card/95 backdrop-blur-md border-t border-border px-2 py-1 shadow-lg">
      <div className="flex items-center justify-around h-14">
        {currentNav.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.end}
            className={({ isActive }) =>
              cn(
                'flex flex-col items-center justify-center flex-1 h-full min-h-[48px] px-2 py-1 rounded-xl text-[11px] font-medium transition-colors',
                isActive
                  ? 'text-primary font-bold'
                  : 'text-muted-foreground hover:text-foreground'
              )
            }
          >
            {item.icon}
            <span className="mt-1">{item.label}</span>
          </NavLink>
        ))}
      </div>
    </nav>
  );
};

