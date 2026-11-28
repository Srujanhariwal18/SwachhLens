import React, { useState } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from './AuthProvider';
import { DEMO_ACCOUNTS } from './demoAccounts';
import { demoMode, requestedDemo } from './demoMode';
import { clerkEnabled } from './clerkConfig';
import { Button } from '@/shared/ui/Button';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/shared/ui/Card';
import { Input } from '@/shared/ui/Input';
import { Eye, EyeOff, AlertCircle, ChevronDown, ChevronUp, Leaf } from 'lucide-react';

export const SignInPage: React.FC = () => {
  const { signIn, isSignedIn, isLoaded, role } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [email, setEmail] = useState(requestedDemo?.email ?? '');
  const [password, setPassword] = useState(requestedDemo?.password ?? '');
  const [showPassword, setShowPassword] = useState<boolean>(false);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isDemoPanelOpen, setIsDemoPanelOpen] = useState<boolean>(true);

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

    const demo = DEMO_ACCOUNTS.find(
      (account) =>
        account.email === email.trim().toLowerCase() && account.password === password
    );
    if (demo && !demoMode) {
      window.location.replace(`/sign-in?demo=${demo.role}`);
      return;
    }

    setIsLoading(true);
    try {
      const userProfile = await signIn(email, password);
      const destination =
        fromLocation && fromLocation.startsWith(`/${userProfile.role}`)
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

  const handleAutofill = (demoEmail: string, demoPassword: string) => {
    setEmail(demoEmail);
    setPassword(demoPassword);
    setErrorMessage(null);
  };

  return (
    <div className="relative min-h-[calc(100vh-8rem)] flex items-center justify-center py-10 px-4">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute top-10 left-1/2 -translate-x-1/2 h-72 w-[480px] rounded-full bg-emerald-500/8 blur-3xl"
      />

      <div className="relative w-full max-w-md space-y-5">
        <Card className="shadow-md">
          <CardHeader className="mb-5 rounded-t-2xl bg-[#eaf0df] text-[#173e30]">
            <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-2xl bg-primary/10 text-primary">
              <Leaf className="h-5 w-5" />
            </div>
            <CardTitle className="text-3xl text-[#173e30]">
              {clerkEnabled ? 'Admin sign-in' : 'Welcome back'}
            </CardTitle>
            <CardDescription className="text-[#3d5549]">
              {clerkEnabled ? 'Sign in with your municipal administrator account.' : 'Sign in to access your CleanCity portal.'}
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
                <label className="text-xs font-semibold text-foreground mb-1.5 block">
                  Email Address
                </label>
                <Input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@example.com"
                  autoComplete="email"
                  required
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-xs font-semibold text-foreground">Password</label>
                  <span className="text-[11px] text-muted-foreground">
                    Managed by municipal admin
                  </span>
                </div>
                <div className="relative">
                  <Input
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter your password"
                    autoComplete="current-password"
                    className="pr-10"
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3 top-2.5 text-muted-foreground hover:text-foreground cursor-pointer"
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <Button type="submit" isLoading={isLoading} size="lg" className="w-full">
                Sign In
              </Button>

              {clerkEnabled && (
                <Link to="/citizen/sign-in" className="block text-center text-sm font-semibold text-primary hover:underline">
                  Citizen sign-in
                </Link>
              )}
              <p className="text-center text-xs text-muted-foreground pt-1">
                New resident?{' '}
                <Link to="/sign-up" className="text-primary font-semibold hover:underline">
                  Create a Citizen Account
                </Link>
              </p>
            </form>
          </CardContent>
        </Card>

        {(!requestedDemo || isLoaded) && (
          <Card className="border-dashed bg-card/70">
            <button
              type="button"
              onClick={() => setIsDemoPanelOpen(!isDemoPanelOpen)}
              className="w-full px-5 py-3.5 flex items-center justify-between text-left hover:bg-secondary/40 transition-colors rounded-2xl cursor-pointer"
            >
              <div className="flex items-center gap-2">
                <span className="h-2 w-2 rounded-full bg-emerald-500" />
                <span className="text-xs font-semibold text-foreground">
                  Quick Demo Accounts
                </span>
              </div>
              {isDemoPanelOpen ? (
                <ChevronUp className="w-4 h-4 text-muted-foreground" />
              ) : (
                <ChevronDown className="w-4 h-4 text-muted-foreground" />
              )}
            </button>

            {isDemoPanelOpen && (
              <div className="px-5 pb-4 pt-1 border-t border-border/50 space-y-2.5">
                <p className="text-xs text-muted-foreground">
                  Click an account below to autofill credentials:
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                  {DEMO_ACCOUNTS.map((account) => (
                    <button
                      key={account.email}
                      type="button"
                      onClick={() => handleAutofill(account.email, account.password)}
                      className="rounded-xl border border-border bg-background/70 p-2.5 text-left hover:border-primary/60 hover:bg-secondary/50 transition-colors cursor-pointer"
                    >
                      <span className="block font-semibold text-foreground">{account.label}</span>
                      <span className="block text-[11px] text-muted-foreground truncate">
                        {account.email}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </Card>
        )}
      </div>
    </div>
  );
};
