import React, { useState } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from './AuthProvider';
import { clerkEnabled } from './clerkConfig';
import { Button } from '@/shared/ui/Button';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/shared/ui/Card';
import { Input } from '@/shared/ui/Input';
import { Eye, EyeOff, AlertCircle, Leaf } from 'lucide-react';

export const SignInPage: React.FC = () => {
  const { signIn, isSignedIn, role } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [email, setEmail] = useState(import.meta.env.VITE_ADMIN_EMAIL?.trim() ?? '');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState<boolean>(false);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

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
                <label htmlFor="sign-in-email" className="text-xs font-semibold text-foreground mb-1.5 block">
                  Email Address
                </label>
                <Input
                  id="sign-in-email"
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
                  <label htmlFor="sign-in-password" className="text-xs font-semibold text-foreground">Password</label>
                  <span className="text-[11px] text-muted-foreground">
                    Managed by municipal admin
                  </span>
                </div>
                <div className="relative">
                  <Input
                    id="sign-in-password"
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

      </div>
    </div>
  );
};
