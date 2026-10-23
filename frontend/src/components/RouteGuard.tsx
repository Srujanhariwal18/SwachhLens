import React from 'react';
import { Navigate } from 'react-router-dom';
import { useAuthRole } from '../hooks/useAuthRole';
import { UserRole } from '../lib/constants';

interface RouteGuardProps {
  allowedRoles: UserRole[];
  children: React.ReactNode;
}

export function RouteGuard({ allowedRoles, children }: RouteGuardProps) {
  const { role, loginAs } = useAuthRole();

  if (!allowedRoles.includes(role) && role !== 'admin') {
    // If not authorized, provide clear prompt explaining role isolation and allow switching in demo
    return (
      <div className="min-h-[calc(100vh-4rem)] flex items-center justify-center p-6 relative z-10">
        <div className="max-w-md w-full p-8 rounded-panel border border-line glass-panel space-y-4">
          <div className="w-10 h-10 rounded-full bg-accent/15 flex items-center justify-center text-accent mb-2">
            <span className="font-headline font-bold text-lg">!</span>
          </div>
          <h2 className="font-headline font-bold text-xl text-ink">
            Ward role boundary restricted
          </h2>
          <p className="text-sm text-muted leading-relaxed">
            This operational route is strictly restricted to <strong className="text-ink">{allowedRoles.join(' or ')}</strong> personnel.
            Your current active session is assigned as <strong className="text-ink">{role}</strong>.
          </p>
          <div className="flex flex-col gap-2 pt-2">
            <button
              onClick={() => loginAs(allowedRoles[0])}
              className="w-full py-2.5 px-5 rounded-full btn-accent font-semibold text-xs hover:opacity-90 transition-opacity shadow-sm"
            >
              Switch session to {allowedRoles[0]}
            </button>
            <a
              href="/"
              className="w-full py-2 px-5 rounded-full border border-line bg-glass text-center text-xs text-muted hover:text-ink hover:border-accent transition-colors"
            >
              Return to overview
            </a>
          </div>
        </div>
      </div>
    );
  }

  return <>{children}</>;
}
