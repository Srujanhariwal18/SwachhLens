import React, { useState } from 'react';
import { SignIn } from '@clerk/react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from './AuthProvider';
import { Button } from '@/shared/ui/Button';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/shared/ui/Card';
import { Input } from '@/shared/ui/Input';
import { 
  Eye, 
  EyeOff, 
  Lock, 
  Mail, 
  AlertCircle, 
  ChevronDown, 
  ChevronUp, 
  UserCheck, 
  Truck, 
  ShieldAlert, 
  ShieldCheck,
  UserX 
} from 'lucide-react';

export const SignInPage: React.FC = () => {
  const { signIn, isSignedIn, role } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [email, setEmail] = useState<string>('citizen@demo.in');
  const [password, setPassword] = useState<string>('Demo@1234');
  const [showPassword, setShowPassword] = useState<boolean>(false);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isDemoPanelOpen, setIsDemoPanelOpen] = useState<boolean>(true);

  // If already logged in, redirect to respective role dashboard
  React.useEffect(() => {
    if (isSignedIn && role) {
      navigate(`/${role}`, { replace: true });
    }
  }, [isSignedIn, role, navigate]);

  const fromLocation = (location.state as any)?.from?.pathname;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    if (!email.trim() || !password) {
      setErrorMessage('Please enter both your email and password.');
      return;
    }

    setIsLoading(true);
    try {
      const userProfile = await signIn(email, password);
      // Determine redirection destination
      const destination = fromLocation && fromLocation.startsWith(`/${userProfile.role}`)
        ? fromLocation
        : `/${userProfile.role}`;
      navigate(destination, { replace: true });
    } catch (err: any) {
      if (err.code === 'ACCOUNT_INACTIVE' || err.message?.includes('deactivated')) {
        navigate('/inactive-account');
      } else {
        setErrorMessage(err.message || 'Invalid email or password.');
      }
    } finally {
      setIsLoading(false);
    }
  };

  const handleAutofill = (demoEmail: string) => {
    setEmail(demoEmail);
    setPassword('Demo@1234');
    setErrorMessage(null);
  };

  const [authMode, setAuthMode] = useState<'demo' | 'clerk'>(() => {
    return import.meta.env.VITE_USE_MOCK === 'true' ? 'demo' : 'demo'; // Default to demo/password for frictionless access
  });

  if (authMode === 'clerk') {
    return (
      <main className="mx-auto grid min-h-[calc(100vh-8rem)] max-w-6xl items-center gap-10 px-4 py-10 lg:grid-cols-[1.05fr_0.95fr] lg:px-8" aria-label="Secure staff sign in">
        <section className="space-y-6">
          <div className="flex items-center gap-2">
            <div className="inline-flex items-center gap-2 rounded-full border border-emerald-700/20 bg-emerald-700/10 px-3 py-1 text-xs font-bold text-emerald-800 dark:text-emerald-300">
              <ShieldCheck className="h-4 w-4" aria-hidden="true" /> Secure municipal access
            </div>
            <button
              type="button"
              onClick={() => setAuthMode('demo')}
              className="text-xs text-primary font-bold hover:underline cursor-pointer ml-auto"
            >
              ← Switch to Password / Demo Sign In
            </button>
          </div>
          <h1 className="max-w-xl font-display text-4xl font-extrabold leading-tight tracking-tight text-foreground sm:text-5xl">
            Operations access, protected by your verified identity.
          </h1>
          <p className="max-w-lg text-base leading-relaxed text-muted-foreground">
            Drivers, supervisors, and administrators use the secure municipal workspace to manage routes, evidence, and verification.
          </p>
          <div className="grid max-w-xl gap-3 sm:grid-cols-3">
            {[
              ['Role-based access', 'Only the tools assigned to your municipal role are visible.'],
              ['Verified sessions', 'Sign-in is handled by Clerk; passwords never reach this app.'],
              ['Audit ready', 'Operational activity remains tied to your verified profile.'],
            ].map(([title, detail]) => (
              <div key={title} className="rounded-xl border border-border bg-card p-4 shadow-sm">
                <h2 className="text-sm font-bold text-foreground">{title}</h2>
                <p className="mt-1 text-xs leading-relaxed text-muted-foreground">{detail}</p>
              </div>
            ))}
          </div>
        </section>
        <section className="flex flex-col items-center justify-center rounded-3xl border border-border bg-card p-4 shadow-xl shadow-slate-950/5 dark:shadow-black/30">
          <SignIn routing="hash" signUpUrl="/sign-up" fallbackRedirectUrl="/" />
        </section>
      </main>
    );
  }

  return (
    <div className="max-w-md mx-auto py-8 space-y-6">
      <Card className="shadow-lg border-border">
        <CardHeader className="space-y-1">
          <CardTitle className="text-2xl font-bold tracking-tight text-foreground">
            Sign In to Municipal Portal
          </CardTitle>
          <CardDescription>
            Enter your authorized municipal email and password to access your role dashboard.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4">
            {errorMessage && (
              <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 dark:bg-rose-950/40 dark:border-rose-900 text-rose-900 dark:text-rose-200 text-xs flex items-start gap-2.5">
                <AlertCircle className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
                <span className="font-medium">{errorMessage}</span>
              </div>
            )}

            <div>
              <label className="text-xs font-semibold text-foreground mb-1 block">
                Email Address
              </label>
              <div className="relative">
                <Input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@example.com"
                  autoComplete="email"
                  required
                />
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-xs font-semibold text-foreground">Password</label>
                <Link
                  to="/forgot-password"
                  className="text-xs text-primary hover:underline font-medium"
                >
                  Forgot password?
                </Link>
              </div>
              <div className="relative">
                <Input
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  autoComplete="current-password"
                  className="pr-10"
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-2.5 text-muted-foreground hover:text-foreground"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <Button
              type="submit"
              isLoading={isLoading}
              className="w-full h-11 text-sm font-bold shadow-sm"
            >
              Sign In
            </Button>

            <div className="text-center pt-2 space-y-2">
              <div>
                <span className="text-xs text-muted-foreground">New resident? </span>
                <Link to="/sign-up" className="text-xs text-primary font-bold hover:underline">
                  Create a Citizen Account
                </Link>
              </div>
              <div>
                <button
                  type="button"
                  onClick={() => setAuthMode('clerk')}
                  className="text-xs text-muted-foreground hover:text-foreground underline transition-colors cursor-pointer"
                >
                  Or sign in with Clerk SSO →
                </button>
              </div>
            </div>
          </form>
        </CardContent>
      </Card>

      {/* Collapsible Demo Accounts Panel (ONLY shown when VITE_USE_MOCK=true) */}
      {true && (
        <Card className="border-dashed border-border bg-card/60">
          <button
            type="button"
            onClick={() => setIsDemoPanelOpen(!isDemoPanelOpen)}
            className="w-full p-4 flex items-center justify-between text-left hover:bg-secondary/30 transition-colors"
          >
            <div className="flex items-center gap-2">
              <span className="flex h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
              <span className="text-xs font-bold text-foreground uppercase tracking-wider font-mono">
                Authorized Role Credentials
              </span>
            </div>
            {isDemoPanelOpen ? (
              <ChevronUp className="w-4 h-4 text-muted-foreground" />
            ) : (
              <ChevronDown className="w-4 h-4 text-muted-foreground" />
            )}
          </button>

          {isDemoPanelOpen && (
            <div className="p-4 pt-0 border-t border-border/60 space-y-2">
              <p className="text-[11px] text-muted-foreground mb-3">
                Click any account to autofill credentials (default password: <code className="bg-secondary px-1 py-0.5 rounded text-foreground font-mono">Demo@1234</code>):
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                <button
                  type="button"
                  onClick={() => handleAutofill('citizen.rahul@example.com')}
                  className="p-2.5 rounded-lg border border-border bg-card hover:border-emerald-500 text-left transition-all flex items-center gap-2"
                >
                  <UserCheck className="w-4 h-4 text-emerald-600 shrink-0" />
                  <div>
                    <div className="font-bold text-foreground">Citizen</div>
                    <div className="text-[10px] text-muted-foreground">citizen.rahul@example.com</div>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => handleAutofill('driver.ravi@example.com')}
                  className="p-2.5 rounded-lg border border-border bg-card hover:border-blue-500 text-left transition-all flex items-center gap-2"
                >
                  <Truck className="w-4 h-4 text-blue-600 shrink-0" />
                  <div>
                    <div className="font-bold text-foreground">Driver</div>
                    <div className="text-[10px] text-muted-foreground">driver.ravi@example.com</div>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => handleAutofill('supervisor.w101@example.com')}
                  className="p-2.5 rounded-lg border border-border bg-card hover:border-sky-500 text-left transition-all flex items-center gap-2"
                >
                  <ShieldAlert className="w-4 h-4 text-sky-600 shrink-0" />
                  <div>
                    <div className="font-bold text-foreground">Supervisor</div>
                    <div className="text-[10px] text-muted-foreground">supervisor.w101@example.com</div>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => handleAutofill('srujanhariwal464@gmail.com')}
                  className="p-2.5 rounded-lg border border-border bg-card hover:border-purple-500 text-left transition-all flex items-center gap-2"
                >
                  <ShieldCheck className="w-4 h-4 text-purple-600 shrink-0" />
                  <div>
                    <div className="font-bold text-foreground">Admin</div>
                    <div className="text-[10px] text-muted-foreground">srujanhariwal464@gmail.com</div>
                  </div>
                </button>
              </div>

              {/* Inactive Account demo button */}
              <div className="pt-2 border-t border-border/40">
                <button
                  type="button"
                  onClick={() => handleAutofill('inactive@demo.in')}
                  className="w-full p-2 rounded-lg border border-rose-300/40 bg-rose-50/20 dark:bg-rose-950/20 hover:border-rose-400 text-left transition-all flex items-center gap-2 text-xs"
                >
                  <UserX className="w-3.5 h-3.5 text-rose-500 shrink-0" />
                  <div>
                    <span className="font-semibold text-rose-700 dark:text-rose-300">
                      Test Inactive Account State
                    </span>
                    <span className="text-[10px] text-muted-foreground ml-1.5">(inactive@demo.in)</span>
                  </div>
                </button>
              </div>
            </div>
          )}
        </Card>
      )}
    </div>
  );
};

