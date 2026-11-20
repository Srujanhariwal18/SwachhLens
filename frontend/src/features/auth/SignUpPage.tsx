import React, { useState } from 'react';
import { SignUp } from '@clerk/react';
import { Link, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { getWards } from '@/lib/api';
import { useAuth } from './AuthProvider';
import { Button } from '@/shared/ui/Button';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/shared/ui/Card';
import { Input } from '@/shared/ui/Input';
import { Select } from '@/shared/ui/Select';
import { AlertCircle, Info, Eye, EyeOff, CheckCircle2 } from 'lucide-react';

export const SignUpPage: React.FC = () => {
  const { signUp, isSignedIn, role } = useAuth();
  const navigate = useNavigate();

  const [name, setName] = useState<string>('');
  const [email, setEmail] = useState<string>('');
  const [password, setPassword] = useState<string>('');
  const [wardId, setWardId] = useState<string>('');
  const [showPassword, setShowPassword] = useState<boolean>(false);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // If already logged in, redirect to respective role dashboard
  React.useEffect(() => {
    if (isSignedIn && role) {
      navigate(`/${role}`, { replace: true });
    }
  }, [isSignedIn, role, navigate]);

  const { data: wards = [] } = useQuery({ queryKey: ['wards'], queryFn: getWards });

  if (import.meta.env.VITE_USE_MOCK !== 'true') {
    return (
      <main className="mx-auto grid min-h-[calc(100vh-8rem)] max-w-6xl items-center gap-10 px-4 py-10 lg:grid-cols-[0.95fr_1.05fr] lg:px-8" aria-label="Resident account registration">
        <section className="order-2 rounded-3xl border border-border bg-secondary/35 p-7 sm:p-9 lg:order-1">
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-primary">Resident access</p>
          <h1 className="mt-3 font-display text-3xl font-extrabold tracking-tight text-foreground sm:text-4xl">Keep track of the reports that matter to your neighbourhood.</h1>
          <p className="mt-4 max-w-lg text-sm leading-relaxed text-muted-foreground">Public waste reporting is available without an account. Register only when you want a verified profile and a personal report history.</p>
          <ul className="mt-7 space-y-3 text-sm text-foreground">
            {['Submit and follow your own reports', 'Receive verified status updates', 'Use a password manager or your preferred sign-in method'].map((item) => (
              <li key={item} className="flex items-start gap-3"><CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" aria-hidden="true" />{item}</li>
            ))}
          </ul>
        </section>
        <section className="order-1 flex justify-center rounded-3xl border border-border bg-card p-3 shadow-xl shadow-slate-950/5 dark:shadow-black/30 lg:order-2">
          <SignUp routing="hash" signInUrl="/sign-in" fallbackRedirectUrl="/" />
        </section>
      </main>
    );
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    if (!name.trim() || !email.trim() || !password) {
      setErrorMessage('Please complete all required fields.');
      return;
    }

    if (password.length < 6) {
      setErrorMessage('Password must be at least 6 characters long.');
      return;
    }

    setIsLoading(true);
    try {
      await signUp({
        name: name.trim(),
        email: email.trim(),
        password,
        ward_id: wardId || null,
      });
      // Citizens always redirect to /citizen
      navigate('/citizen', { replace: true });
    } catch (err: any) {
      setErrorMessage(err.message || 'Registration failed. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="max-w-md mx-auto py-8 space-y-6">
      <Card className="shadow-lg border-border">
        <CardHeader className="space-y-1">
          <CardTitle className="text-2xl font-bold tracking-tight text-foreground">
            Citizen Resident Registration
          </CardTitle>
          <CardDescription>
            Register as a resident to submit geotagged waste reports and track clearance trucks in your area.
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
                Full Name *
              </label>
              <Input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Priya Sharma"
                required
              />
            </div>

            <div>
              <label className="text-xs font-semibold text-foreground mb-1 block">
                Email Address *
              </label>
              <Input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="priya.sharma@example.com"
                autoComplete="email"
                required
              />
            </div>

            <div>
              <label className="text-xs font-semibold text-foreground mb-1 block">
                Password *
              </label>
              <div className="relative">
                <Input
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="At least 6 characters"
                  autoComplete="new-password"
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
              Create Account
            </Button>

            <div className="text-center pt-2">
              <span className="text-xs text-muted-foreground">Already have an account? </span>
              <Link to="/sign-in" className="text-xs text-primary font-bold hover:underline">
                Sign In
              </Link>
            </div>
          </form>
        </CardContent>
      </Card>

      {/* Municipal Staff Notice Banner */}
      <div className="p-4 rounded-xl bg-secondary/60 border border-border flex items-start gap-3">
        <Info className="w-4 h-4 text-primary shrink-0 mt-0.5" />
        <p className="text-xs text-muted-foreground leading-relaxed">
          <strong className="text-foreground">Municipal Staff Notice:</strong> Field driver, supervisor, and municipal admin accounts are provisioned exclusively by your municipal zone office and cannot be registered publicly.
        </p>
      </div>
    </div>
  );
};

