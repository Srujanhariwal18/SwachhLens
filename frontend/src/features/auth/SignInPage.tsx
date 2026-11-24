import React,{ useState } from 'react';
import { Link,useNavigate,useLocation } from 'react-router-dom';
import { useAuth } from './AuthProvider';
import { DEMO_ACCOUNTS } from './demoAccounts';
import { demoMode,requestedDemo } from './demoMode';
import { Button } from '@/shared/ui/Button';
import { Card,CardHeader,CardTitle,CardDescription,CardContent } from '@/shared/ui/Card';
import { Input } from '@/shared/ui/Input';
import {
Eye,
EyeOff,AlertCircle,
ChevronDown,
ChevronUp
} from 'lucide-react';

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

    const demo = DEMO_ACCOUNTS.find((account) =>
      account.email === email.trim().toLowerCase() && account.password === password
    );
    if (demo && !demoMode) {
      window.location.replace(`/sign-in?demo=${demo.role}`);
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

  const handleAutofill = (demoEmail: string, demoPassword: string) => {
    setEmail(demoEmail);
    setPassword(demoPassword);
    setErrorMessage(null);
  };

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
                
              </div>
            </div>
          </form>
        </CardContent>
      </Card>

      {/* Demo accounts use a separate browser session. */}
      {(!requestedDemo || isLoaded) && (
        <Card className="border-dashed border-border bg-card/60">
          <button
            type="button"
            onClick={() => setIsDemoPanelOpen(!isDemoPanelOpen)}
            className="w-full p-4 flex items-center justify-between text-left hover:bg-secondary/30 transition-colors"
          >
            <div className="flex items-center gap-2">
              <span className="flex h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
              <span className="text-xs font-bold text-foreground uppercase tracking-wider font-mono">
                Demo accounts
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
              <p className="text-xs text-muted-foreground">Choose a demo account to fill in its email and password.</p>
              <div className="grid grid-cols-1 gap-2 text-xs sm:grid-cols-2">
                {DEMO_ACCOUNTS.map((account) => (
                  <button
                    key={account.email}
                    type="button"
                    onClick={() => handleAutofill(account.email, account.password)}
                    className="rounded-lg border border-border bg-card p-2.5 text-left hover:border-primary"
                  >
                    <span className="block font-bold text-foreground">{account.label}</span>
                    <span className="block text-muted-foreground">{account.email}</span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </Card>
      )}
    </div>
  );
};
