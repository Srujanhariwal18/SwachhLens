import React from 'react';
import { Navigate, useLocation, Link } from 'react-router-dom';
import { useAuth } from './AuthProvider';
import { UserRole } from '@/types';
import { ShieldAlert, ArrowRight, Loader2 } from 'lucide-react';
import { Button } from '@/shared/ui/Button';

interface RouteGuardProps {
  children: React.ReactNode;
  allowedRoles: UserRole[];
}

export const RouteGuard: React.FC<RouteGuardProps> = ({ children, allowedRoles }) => {
  const { role, isSignedIn, isLoaded, user } = useAuth();
  const location = useLocation();

  if (!isLoaded) {
    return (
      <div className="flex h-[70vh] w-full items-center justify-center">
        <div className="flex flex-col items-center gap-3">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
          <p className="text-xs text-muted-foreground font-mono">Verifying authorization...</p>
        </div>
      </div>
    );
  }

  // If not signed in, redirect to /sign-in and record location so they return after login
  if (!isSignedIn || !role) {
    return <Navigate to="/sign-in" state={{ from: location }} replace />;
  }

  // Check if account was marked inactive
  if (user && !user.is_active) {
    return <Navigate to="/inactive-account" replace />;
  }

  // Authoritative role check: if role not in allowedRoles, show 403 Forbidden screen
  if (!allowedRoles.includes(role)) {
    return (
      <div className="max-w-md mx-auto py-12 text-center space-y-4">
        <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-rose-100 text-rose-600 dark:bg-rose-950 dark:text-rose-400 mx-auto">
          <ShieldAlert className="h-8 w-8" />
        </div>
        <span className="text-xs font-mono font-bold uppercase tracking-wider text-rose-600">
          Access Restricted (403 Forbidden)
        </span>
        <h2 className="text-2xl font-bold tracking-tight text-foreground">
          Unauthorized Municipal Portal
        </h2>
        <p className="text-xs text-muted-foreground leading-relaxed max-w-sm mx-auto">
          Your account (<strong>{user?.name}</strong>, assigned role: <code className="bg-secondary px-1 py-0.5 rounded text-foreground font-mono">{role}</code>) 
          is not authorized to view or execute operations in this section.
        </p>

        <div className="pt-2">
          <Link to={`/${role}`}>
            <Button className="w-full gap-2 font-bold shadow-sm">
              <span>Go to My {role.toUpperCase()} Dashboard</span>
              <ArrowRight className="w-4 h-4" />
            </Button>
          </Link>
        </div>
      </div>
    );
  }

  return <>{children}</>;
};
