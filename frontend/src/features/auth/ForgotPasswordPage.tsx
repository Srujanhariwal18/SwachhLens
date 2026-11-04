import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { forgotPasswordApi } from '@/lib/api';
import { Button } from '@/shared/ui/Button';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/shared/ui/Card';
import { Input } from '@/shared/ui/Input';
import { ArrowLeft, CheckCircle2, Mail } from 'lucide-react';

export const ForgotPasswordPage: React.FC = () => {
  const [email, setEmail] = useState<string>('');
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [submittedMessage, setSubmittedMessage] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim()) return;

    setIsLoading(true);
    try {
      const res = await forgotPasswordApi(email.trim());
      setSubmittedMessage(res.message);
    } catch {
      setSubmittedMessage('If an account matches that email, reset instructions have been dispatched.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="max-w-md mx-auto py-8">
      <Card className="shadow-lg border-border">
        <CardHeader className="space-y-1">
          <CardTitle className="text-2xl font-bold tracking-tight text-foreground">
            Password Recovery
          </CardTitle>
          <CardDescription>
            Enter your registered email address to receive password reset instructions.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {submittedMessage ? (
            <div className="space-y-4 text-center py-4">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-100 text-emerald-600 dark:bg-emerald-950 dark:text-emerald-400 mx-auto">
                <CheckCircle2 className="w-6 h-6" />
              </div>
              <h3 className="text-base font-bold text-foreground">Reset Request Dispatched</h3>
              <p className="text-xs text-muted-foreground leading-relaxed">
                {submittedMessage}
              </p>
              <div className="pt-2">
                <Link to="/sign-in">
                  <Button variant="outline" className="w-full">
                    Return to Sign In
                  </Button>
                </Link>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="text-xs font-semibold text-foreground mb-1 block">
                  Registered Email Address
                </label>
                <Input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@example.com"
                  required
                />
              </div>

              <Button
                type="submit"
                isLoading={isLoading}
                className="w-full h-11 text-sm font-bold shadow-sm"
              >
                Send Reset Instructions
              </Button>

              <div className="text-center pt-2">
                <Link
                  to="/sign-in"
                  className="inline-flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground font-medium"
                >
                  <ArrowLeft className="w-3.5 h-3.5" /> Back to Sign In
                </Link>
              </div>
            </form>
          )}
        </CardContent>
      </Card>
    </div>
  );
};

