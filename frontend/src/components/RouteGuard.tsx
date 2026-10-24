import React from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuthRole } from '../hooks/useAuthRole';
import { UserRole } from '../lib/constants';

interface RouteGuardProps {
  allowedRoles: UserRole[];
  children: React.ReactNode;
}

export function RouteGuard({ allowedRoles, children }: RouteGuardProps) {
  const { role } = useAuthRole();
  const navigate = useNavigate();

  if (!allowedRoles.includes(role) && role !== 'admin') {
    return (
      <div className="min-h-[calc(100vh-4rem)] flex items-center justify-center p-6 relative z-10">
        <div className="max-w-md w-full p-8 rounded-panel border border-line glass-panel space-y-4">
          <div className="w-10 h-10 rounded-full bg-accent/15 flex items-center justify-center text-accent mb-2">
            <span className="font-headline font-bold text-lg">🔒</span>
          </div>
          <h2 className="font-headline font-bold text-xl text-ink">
            Staff Authentication Required
          </h2>
          <p className="text-sm text-muted leading-relaxed">
            This operational portal is restricted to authorized <strong className="text-ink">{allowedRoles.join(' / ')}</strong> personnel.
            {role === 'citizen' ? (
              <span> You are currently in the public citizen view. Please sign in with your municipal staff credentials.</span>
            ) : (
              <span> Your current active staff session is assigned as <strong className="text-ink">{role}</strong>.</span>
            )}
          </p>
          <div className="flex flex-col gap-2 pt-2">
            <button
              onClick={() => navigate(`/sign-in?role=${allowedRoles[0]}`)}
              className="w-full py-2.5 px-5 rounded-full btn-accent font-semibold text-xs hover:opacity-90 transition-opacity shadow-sm"
            >
              Sign in with Staff Credentials
            </button>
            <button
              onClick={() => navigate('/')}
              className="w-full py-2 px-5 rounded-full border border-line bg-glass text-center text-xs text-muted hover:text-ink hover:border-accent transition-colors"
            >
              Return to Public Portal
            </button>
          </div>
        </div>
      </div>
    );
  }

  return <>{children}</>;
}
