import { useAuthRole } from '../hooks/useAuthRole';
import { useNavigate } from 'react-router-dom';
import { UserRole } from '../lib/constants';
import { KeyRound, Shield, Truck, User } from 'lucide-react';

interface AuthPageProps {
  mode: 'sign-in' | 'sign-up';
}

export function AuthPage({ mode }: AuthPageProps) {
  const { loginAs } = useAuthRole();
  const navigate = useNavigate();

  const handleRoleSelect = (role: UserRole) => {
    loginAs(role);
    if (role === 'citizen') navigate('/report');
    else if (role === 'driver') navigate('/driver');
    else if (role === 'supervisor') navigate('/supervisor');
  };

  return (
    <div className="relative z-10 min-h-[calc(100vh-4rem)] flex items-center justify-center p-6">
      <div className="max-w-md w-full p-8 rounded-panel glass-panel space-y-6">
        <div className="space-y-1.5">
          <div className="w-10 h-10 rounded-full bg-accent/15 text-accent flex items-center justify-center mb-3">
            <KeyRound className="w-5 h-5" />
          </div>
          <h1 className="font-headline font-bold text-2xl text-ink">
            {mode === 'sign-in' ? 'Municipal portal sign in' : 'Create municipal account'}
          </h1>
          <p className="text-xs text-muted leading-relaxed">
            Authenticated by Clerk JWT with PostgreSQL role-based authorization.
          </p>
        </div>

        <div className="space-y-3">
          <span className="block text-xs font-semibold text-muted">
            Select operational session
          </span>

          <button
            onClick={() => handleRoleSelect('citizen')}
            className="w-full p-3.5 rounded-card glass-card hover:border-accent transition-colors flex items-center justify-between text-left group"
          >
            <div className="flex items-center gap-3">
              <User className="w-4 h-4 text-accent" />
              <div>
                <span className="block text-sm font-semibold text-ink">Citizen reporter</span>
                <span className="text-[11px] text-muted">Submit & track personal waste reports</span>
              </div>
            </div>
          </button>

          <button
            onClick={() => handleRoleSelect('driver')}
            className="w-full p-3.5 rounded-card glass-card hover:border-state-assigned transition-colors flex items-center justify-between text-left group"
          >
            <div className="flex items-center gap-3">
              <Truck className="w-4 h-4 text-state-assigned" />
              <div>
                <span className="block text-sm font-semibold text-ink">Ward driver</span>
                <span className="text-[11px] text-muted">Assigned collection stops & proof uploads</span>
              </div>
            </div>
          </button>

          <button
            onClick={() => handleRoleSelect('supervisor')}
            className="w-full p-3.5 rounded-card glass-card hover:border-state-verified transition-colors flex items-center justify-between text-left group"
          >
            <div className="flex items-center gap-3">
              <Shield className="w-4 h-4 text-state-verified" />
              <div>
                <span className="block text-sm font-semibold text-ink">Ward supervisor</span>
                <span className="text-[11px] text-muted">Audit queue, driver assignments & sign-offs</span>
              </div>
            </div>
          </button>
        </div>

        <div className="p-3 rounded-xl border border-line bg-glass text-[11px] text-muted">
          Clerk Publishable Key is dynamically loaded from <code>VITE_CLERK_PUBLISHABLE_KEY</code>.
        </div>
      </div>
    </div>
  );
}
