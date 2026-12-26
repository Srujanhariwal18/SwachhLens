import { ClerkFailed, ClerkLoaded, ClerkLoading, SignIn, SignUp, useAuth as useClerkAuth } from '@clerk/react';
import { AlertCircle, Loader2 } from 'lucide-react';
import { Link, Navigate } from 'react-router-dom';
import { Button } from '@/shared/ui/Button';
import { useAuth } from './AuthProvider';
import { clerkConfigError } from './clerkConfig';

const adminPath = '/sign-in';
const citizenPath = '/citizen/sign-in';
const sessionPath = '/auth/session';
const primaryAdminEmail = 'srujanhariwal464@gmail.com';

function ConfigErrorCard({ message }: { message: string }) {
  return (
    <div className="mx-auto flex min-h-[60vh] w-full items-center justify-center px-4 py-8">
      <div
        role="alert"
        className="max-w-md w-full space-y-4 rounded-2xl border border-rose-200 bg-card p-6 shadow-sm dark:border-rose-900"
      >
        <div className="flex items-start gap-3">
          <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-rose-600 dark:text-rose-400" />
          <div className="space-y-1.5">
            <h1 className="text-lg font-bold text-foreground">Clerk configuration error</h1>
            <p className="text-sm text-muted-foreground leading-relaxed">{message}</p>
          </div>
        </div>
        <div className="flex gap-3">
          <Link to="/" className="w-full">
            <Button variant="outline" className="w-full">Return home</Button>
          </Link>
        </div>
      </div>
    </div>
  );
}

function ClerkAuthContent({ mode }: { mode: 'admin' | 'citizen' | 'sign-up' | 'session' }) {
  const { role, authError, retrySession, signOut } = useAuth();
  const { isLoaded, isSignedIn } = useClerkAuth();

  if (role) return <Navigate to={role === 'admin' ? '/admin' : '/feed'} replace />;
  if (mode !== 'session' && isSignedIn) return <Navigate to={sessionPath} replace />;
  if (mode === 'session' && isLoaded && !isSignedIn) return <Navigate to={adminPath} replace />;

  return (
    <div className="mx-auto flex min-h-[65vh] w-full flex-col items-center justify-center gap-5 px-4 py-10">
      {(mode === 'admin' || mode === 'citizen' || mode === 'sign-up') && (
        <>
          <div className="space-y-1 text-center">
            <h1 className="text-2xl font-bold tracking-tight text-foreground">
              {mode === 'admin'
                ? 'Admin sign-in'
                : mode === 'citizen'
                  ? 'Citizen sign-in'
                  : 'Create citizen account'}
            </h1>
            <p className="text-sm text-muted-foreground">
              {mode === 'admin'
                ? 'Sign in with your verified municipal administrator account.'
                : 'Track complaints, support nearby issues, and receive updates.'}
            </p>
          </div>

          <ClerkLoading>
            <div className="flex items-center gap-2.5 rounded-xl border border-border bg-card px-5 py-4 text-sm text-muted-foreground">
              <Loader2 className="h-4 w-4 animate-spin text-primary" />
              <span>Loading secure sign-in…</span>
            </div>
          </ClerkLoading>

          <ClerkFailed>
            <div
              role="alert"
              className="max-w-md space-y-3 rounded-2xl border border-rose-200 bg-card p-5 text-sm shadow-sm dark:border-rose-900"
            >
              <div className="flex items-start gap-2.5">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600 dark:text-rose-400" />
                <div className="space-y-1">
                  <p className="font-semibold text-foreground">Could not load Clerk sign-in</p>
                  <p className="text-muted-foreground leading-relaxed">
                    Check that <code className="rounded bg-secondary px-1 py-0.5 text-xs">VITE_CLERK_PUBLISHABLE_KEY</code> is
                    valid, matches this domain (use a <code className="rounded bg-secondary px-1 py-0.5 text-xs">pk_test_...</code> key
                    on <code className="rounded bg-secondary px-1 py-0.5 text-xs">*.vercel.app</code> unless your live domain is verified in Clerk),
                    and is not blocked by a browser extension.
                  </p>
                </div>
              </div>
              <Button variant="outline" onClick={() => window.location.reload()} className="w-full">
                Retry
              </Button>
            </div>
          </ClerkFailed>

          <ClerkLoaded>
            {(mode === 'admin' || mode === 'citizen') && (
              <SignIn
                routing="hash"
                signUpUrl="/sign-up"
                forceRedirectUrl={sessionPath}
                signUpForceRedirectUrl={sessionPath}
                transferable={mode !== 'admin'}
                initialValues={mode === 'admin' ? { emailAddress: primaryAdminEmail } : undefined}
              />
            )}
            {mode === 'sign-up' && (
              <SignUp
                routing="hash"
                signInUrl={citizenPath}
                forceRedirectUrl={sessionPath}
                signInForceRedirectUrl={sessionPath}
              />
            )}
          </ClerkLoaded>
        </>
      )}

      {mode === 'session' && (authError ? (
        <div
          role="alert"
          className="max-w-md w-full space-y-4 rounded-2xl border border-rose-200 bg-card p-6 shadow-sm dark:border-rose-900"
        >
          <div className="flex items-start gap-2.5">
            <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-rose-600 dark:text-rose-400" />
            <div className="space-y-1">
              <p className="font-semibold text-foreground">Account verification failed</p>
              <p className="text-sm text-muted-foreground leading-relaxed">{authError}</p>
            </div>
          </div>
          <div className="flex gap-3">
            <Button onClick={retrySession}>Try again</Button>
            <Button variant="outline" onClick={() => void signOut()}>Sign out</Button>
          </div>
        </div>
      ) : (
        <div role="status" className="flex items-center gap-2.5 rounded-xl border border-border bg-card px-5 py-4 text-sm text-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin text-primary" />
          <span>Opening your account…</span>
        </div>
      ))}

      {mode !== 'session' && (
        <div className="flex items-center gap-4 text-sm">
          <Link to={mode === 'admin' ? citizenPath : adminPath} className="font-semibold text-primary hover:underline">
            {mode === 'admin' ? 'Citizen sign-in' : 'Admin sign-in'}
          </Link>
          {mode !== 'sign-up' && (
            <>
              <span className="text-border">|</span>
              <Link to="/sign-up" className="font-medium text-muted-foreground hover:text-foreground hover:underline">
                Create citizen account
              </Link>
            </>
          )}
        </div>
      )}
    </div>
  );
}

export function ClerkAuthPage({ mode }: { mode: 'admin' | 'citizen' | 'sign-up' | 'session' }) {
  if (clerkConfigError) {
    return <ConfigErrorCard message={clerkConfigError} />;
  }
  return <ClerkAuthContent mode={mode} />;
}
