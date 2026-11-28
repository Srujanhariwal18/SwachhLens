import { SignIn, SignUp, useAuth as useClerkAuth } from '@clerk/react';
import { Link, Navigate } from 'react-router-dom';
import { Button } from '@/shared/ui/Button';
import { useAuth } from './AuthProvider';

const sessionPath = '/citizen/session';
const signInPath = '/citizen/sign-in';

export function CitizenAuthPage({ mode }: { mode: 'sign-in' | 'sign-up' | 'session' }) {
  const { role, authError, signOut } = useAuth();
  const { isLoaded, isSignedIn } = useClerkAuth();

  if (role) return <Navigate to={role === 'admin' ? '/admin' : '/feed'} replace />;
  if (mode !== 'session' && isSignedIn) return <Navigate to={sessionPath} replace />;
  if (mode === 'session' && isLoaded && !isSignedIn) return <Navigate to={signInPath} replace />;

  return (
    <div className="mx-auto flex min-h-[60vh] w-full flex-col items-center justify-center gap-4 px-4 py-8">
      {mode === 'sign-in' && (
        <SignIn routing="hash" signUpUrl="/sign-up" forceRedirectUrl={sessionPath}
          signUpForceRedirectUrl={sessionPath} />
      )}
      {mode === 'sign-up' && (
        <SignUp routing="hash" signInUrl={signInPath} forceRedirectUrl={sessionPath}
          signInForceRedirectUrl={sessionPath} />
      )}
      {mode === 'session' && (authError ? (
        <div className="max-w-sm space-y-4 rounded-xl border border-border bg-card p-5">
          <p role="alert">{authError}</p>
          <div className="flex gap-3">
            <Button onClick={() => window.location.reload()}>Try again</Button>
            <Button variant="outline" onClick={() => void signOut()}>Sign out</Button>
          </div>
        </div>
      ) : <p role="status" className="text-muted-foreground">Opening your citizen account…</p>)}
      {mode !== 'session' && (
        <Link to="/sign-in" className="text-sm font-semibold text-primary hover:underline">Admin sign-in</Link>
      )}
    </div>
  );
}
