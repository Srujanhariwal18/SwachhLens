import { useAuthRole } from '../hooks/useAuthRole';
import { useNavigate } from 'react-router-dom';
import { UserRole } from '../lib/constants';
import { KeyRound, Shield, Truck, User } from 'lucide-react';
import { SignIn, SignUp } from '@clerk/clerk-react';

interface AuthPageProps {
  mode: 'sign-in' | 'sign-up';
}

const clerkPubKey = import.meta.env.VITE_CLERK_PUBLISHABLE_KEY;
const isClerkLive = Boolean(clerkPubKey && clerkPubKey.startsWith('pk_') && !clerkPubKey.includes('sample'));

export function AuthPage({ mode }: AuthPageProps) {
  const { loginAs, role, userName, isClerkAuthenticated } = useAuthRole();
  const navigate = useNavigate();

  const handleRoleSelect = (selectedRole: UserRole) => {
    loginAs(selectedRole);
    if (selectedRole === 'citizen') navigate('/report');
    else if (selectedRole === 'driver') navigate('/driver');
    else if (selectedRole === 'supervisor') navigate('/supervisor');
    else if (selectedRole === 'admin') navigate('/admin');
  };

  return (
    <div className="relative z-10 min-h-[calc(100vh-4rem)] flex items-center justify-center p-6 pointer-events-auto">
      <div className="max-w-md w-full p-8 rounded-panel glass-panel space-y-6">
        <div className="space-y-1.5">
          <div className="w-10 h-10 rounded-full bg-accent/15 text-accent flex items-center justify-center mb-3">
            <KeyRound className="w-5 h-5" />
          </div>
          <h1 className="font-headline font-bold text-2xl text-ink">
            {mode === 'sign-in' ? 'Municipal portal sign in' : 'Create municipal account'}
          </h1>
          <p className="text-xs text-muted leading-relaxed">
            Authenticated by Clerk JWT with PostgreSQL authoritative role-based authorization.
          </p>
        </div>

        {/* Live Clerk Auth UI when configured */}
        {isClerkLive ? (
          <div className="space-y-4">
            <div className="clerk-container overflow-hidden rounded-card">
              {mode === 'sign-in' ? (
                <SignIn
                  routing="hash"
                  afterSignInUrl="/"
                  appearance={{
                    elements: {
                      rootBox: 'w-full',
                      card: 'bg-transparent shadow-none border-0 p-0',
                      headerTitle: 'text-ink font-headline',
                      headerSubtitle: 'text-muted',
                      formButtonPrimary: 'btn-accent',
                      formFieldInput: 'bg-glass border-line text-ink rounded-lg',
                      footerActionLink: 'text-accent hover:underline',
                    },
                  }}
                />
              ) : (
                <SignUp
                  routing="hash"
                  afterSignUpUrl="/"
                  appearance={{
                    elements: {
                      rootBox: 'w-full',
                      card: 'bg-transparent shadow-none border-0 p-0',
                      headerTitle: 'text-ink font-headline',
                      headerSubtitle: 'text-muted',
                      formButtonPrimary: 'btn-accent',
                      formFieldInput: 'bg-glass border-line text-ink rounded-lg',
                      footerActionLink: 'text-accent hover:underline',
                    },
                  }}
                />
              )}
            </div>

            <div className="relative flex py-2 items-center">
              <div className="flex-grow border-t border-line"></div>
              <span className="flex-shrink mx-3 text-[11px] text-muted">or test simulated role</span>
              <div className="flex-grow border-t border-line"></div>
            </div>
          </div>
        ) : null}

        {/* Operational role selector (works in development & simulation) */}
        <div className="space-y-3">
          <span className="block text-xs font-semibold text-muted">
            {isClerkLive ? 'Quick role simulator (dev mode)' : 'Select operational session'}
          </span>

          <button
            type="button"
            onClick={() => handleRoleSelect('citizen')}
            className={`w-full p-3.5 rounded-card glass-card hover:border-accent transition-colors flex items-center justify-between text-left group ${
              role === 'citizen' ? 'border-accent ring-1 ring-accent/30' : ''
            }`}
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
            type="button"
            onClick={() => handleRoleSelect('driver')}
            className={`w-full p-3.5 rounded-card glass-card hover:border-state-assigned transition-colors flex items-center justify-between text-left group ${
              role === 'driver' ? 'border-state-assigned ring-1 ring-state-assigned/30' : ''
            }`}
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
            type="button"
            onClick={() => handleRoleSelect('supervisor')}
            className={`w-full p-3.5 rounded-card glass-card hover:border-state-verified transition-colors flex items-center justify-between text-left group ${
              role === 'supervisor' ? 'border-state-verified ring-1 ring-state-verified/30' : ''
            }`}
          >
            <div className="flex items-center gap-3">
              <Shield className="w-4 h-4 text-state-verified" />
              <div>
                <span className="block text-sm font-semibold text-ink">Ward supervisor</span>
                <span className="text-[11px] text-muted">Audit queue, driver assignments & sign-offs</span>
              </div>
            </div>
          </button>

          <button
            type="button"
            onClick={() => handleRoleSelect('admin')}
            className={`w-full p-3.5 rounded-card glass-card hover:border-state-reported transition-colors flex items-center justify-between text-left group ${
              role === 'admin' ? 'border-state-reported ring-1 ring-state-reported/30' : ''
            }`}
          >
            <div className="flex items-center gap-3">
              <KeyRound className="w-4 h-4 text-state-reported" />
              <div>
                <span className="block text-sm font-semibold text-ink">System administrator</span>
                <span className="text-[11px] text-muted">Global RBAC, municipal wards & categories</span>
              </div>
            </div>
          </button>
        </div>

        {/* Status notice */}
        <div className="p-3 rounded-xl border border-line bg-glass text-[11px] text-muted space-y-1">
          <div>
            Active session: <strong className="text-ink">{userName}</strong> ({role})
          </div>
          <div>
            Clerk integration: {isClerkAuthenticated ? (
              <span className="text-accent font-semibold">Active (verified by Clerk)</span>
            ) : isClerkLive ? (
              <span className="text-muted">Live key configured</span>
            ) : (
              <span>Simulated dev mode (configure <code>VITE_CLERK_PUBLISHABLE_KEY</code> for live Clerk)</span>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
