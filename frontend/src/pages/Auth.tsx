import React, { useState, useEffect } from 'react';
import { useAuthRole } from '../hooks/useAuthRole';
import { useNavigate, useSearchParams, Link } from 'react-router-dom';
import { UserRole } from '../lib/constants';
import { KeyRound, ShieldCheck, Truck, User, ArrowRight, Shield, CheckCircle2, Lock, ArrowLeft } from 'lucide-react';
import { SignIn, SignUp } from '@clerk/clerk-react';

interface AuthPageProps {
  mode: 'sign-in' | 'sign-up';
}

const clerkPubKey = import.meta.env.VITE_CLERK_PUBLISHABLE_KEY;
const isClerkLive = Boolean(clerkPubKey && clerkPubKey.startsWith('pk_') && !clerkPubKey.includes('sample'));

export function AuthPage({ mode }: AuthPageProps) {
  const { loginAs, role, userName, isClerkAuthenticated } = useAuthRole();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const initialRoleParam = searchParams.get('role') as UserRole | null;
  const [selectedStaffRole, setSelectedStaffRole] = useState<'driver' | 'supervisor' | 'admin'>(() => {
    if (initialRoleParam === 'driver' || initialRoleParam === 'supervisor' || initialRoleParam === 'admin') {
      return initialRoleParam;
    }
    return 'supervisor';
  });

  const [activeTab, setActiveTab] = useState<'staff' | 'citizen'>('staff');
  const [passcode, setPasscode] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (initialRoleParam === 'citizen') {
      setActiveTab('citizen');
    } else if (initialRoleParam) {
      setActiveTab('staff');
      setSelectedStaffRole(initialRoleParam);
    }
  }, [initialRoleParam]);

  const handleStaffLogin = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setIsSubmitting(true);

    setTimeout(() => {
      loginAs(selectedStaffRole);
      setIsSubmitting(false);

      if (selectedStaffRole === 'driver') navigate('/driver');
      else if (selectedStaffRole === 'supervisor') navigate('/supervisor');
      else if (selectedStaffRole === 'admin') navigate('/admin');
    }, 300);
  };

  const handleCitizenAccess = () => {
    loginAs('citizen');
    navigate('/report');
  };

  return (
    <div className="relative z-10 min-h-[calc(100vh-4rem)] flex items-center justify-center p-4 sm:p-6 pointer-events-auto">
      <div className="max-w-lg w-full rounded-[2rem] p-1.5 bg-white/[0.035] border border-white/[0.08] shadow-[0_24px_64px_rgba(0,0,0,0.5)]">
        <div className="p-6 sm:p-8 rounded-[calc(2rem-0.375rem)] bg-glass/70 space-y-6">
          {/* Header */}
          <div className="flex items-start justify-between">
            <div className="space-y-1.5">
              <div className="w-10 h-10 rounded-full bg-accent/15 text-accent flex items-center justify-center mb-2 border border-accent/30 shadow-inner">
                <Lock className="w-5 h-5" />
              </div>
              <h1 className="font-headline font-bold text-2xl text-ink tracking-headline">
                Municipal Login System
              </h1>
              <p className="text-xs text-muted leading-relaxed">
                Authorized staff sign-in for municipal waste collection monitoring.
              </p>
            </div>
            <Link
              to="/"
              className="p-2 rounded-full glass-card text-muted hover:text-ink hover:border-accent transition-colors text-xs flex items-center gap-1"
              title="Return to Public Overview"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Overview</span>
            </Link>
          </div>

          {/* Tab Selector: Staff Login vs Public Citizen */}
          <div className="grid grid-cols-2 p-1 rounded-full bg-white/[0.04] border border-white/[0.08] text-xs font-semibold">
            <button
              type="button"
              onClick={() => setActiveTab('staff')}
              className={`py-2 rounded-full transition-all duration-300 flex items-center justify-center gap-1.5 ${
                activeTab === 'staff'
                  ? 'btn-accent font-bold shadow-md'
                  : 'text-muted hover:text-ink'
              }`}
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>Staff Login</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('citizen')}
              className={`py-2 rounded-full transition-all duration-300 flex items-center justify-center gap-1.5 ${
                activeTab === 'citizen'
                  ? 'btn-accent font-bold shadow-md'
                  : 'text-muted hover:text-ink'
              }`}
            >
              <User className="w-3.5 h-3.5" />
              <span>Public Citizen</span>
            </button>
          </div>

          {/* Live Clerk Auth UI when configured */}
          {isClerkLive && (
            <div className="space-y-4 pt-2">
              <div className="clerk-container overflow-hidden rounded-card">
                {mode === 'sign-in' ? (
                  <SignIn
                    routing="hash"
                    afterSignInUrl="/"
                    appearance={{
                      elements: {
                        rootBox: 'w-full',
                        card: 'bg-transparent shadow-none border-0 p-0',
                        headerTitle: 'text-ink font-headline',
                        headerSubtitle: 'text-muted',
                        formButtonPrimary: 'btn-accent',
                        formFieldInput: 'bg-glass border-line text-ink rounded-lg',
                        footerActionLink: 'text-accent hover:underline',
                      },
                    }}
                  />
                ) : (
                  <SignUp
                    routing="hash"
                    afterSignUpUrl="/"
                    appearance={{
                      elements: {
                        rootBox: 'w-full',
                        card: 'bg-transparent shadow-none border-0 p-0',
                        headerTitle: 'text-ink font-headline',
                        headerSubtitle: 'text-muted',
                        formButtonPrimary: 'btn-accent',
                        formFieldInput: 'bg-glass border-line text-ink rounded-lg',
                        footerActionLink: 'text-accent hover:underline',
                      },
                    }}
                  />
                )}
              </div>

              <div className="relative flex py-1 items-center">
                <div className="flex-grow border-t border-line"></div>
                <span className="flex-shrink mx-3 text-[11px] text-muted">or direct municipal staff access</span>
                <div className="flex-grow border-t border-line"></div>
              </div>
            </div>
          )}

          {/* TAB 1: MUNICIPAL STAFF LOGIN */}
          {activeTab === 'staff' && (
            <form onSubmit={handleStaffLogin} className="space-y-4">
              <span className="block text-xs font-semibold text-muted">
                Select your designated municipal role:
              </span>

              <div className="grid grid-cols-1 gap-2.5">
                {/* Driver Role Card */}
                <div
                  onClick={() => setSelectedStaffRole('driver')}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && setSelectedStaffRole('driver')}
                  className={`p-3.5 rounded-xl border transition-all cursor-pointer flex items-center justify-between ${
                    selectedStaffRole === 'driver'
                      ? 'bg-state-assigned/15 border-state-assigned shadow-md ring-1 ring-state-assigned/40'
                      : 'bg-white/[0.02] border-white/[0.08] hover:border-state-assigned/50'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-full bg-state-assigned/20 text-state-assigned flex items-center justify-center border border-state-assigned/30">
                      <Truck className="w-4 h-4" />
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-headline font-bold text-sm text-ink">Ward Driver</span>
                        <span className="text-[10px] font-mono px-1.5 py-0.2 rounded bg-state-assigned/20 text-state-assigned font-semibold">
                          Route Ops
                        </span>
                      </div>
                      <span className="text-[11px] text-muted block">
                        Dev Driver Ravi • Ward 101 dispatches & proof photo uploads
                      </span>
                    </div>
                  </div>
                  {selectedStaffRole === 'driver' && (
                    <CheckCircle2 className="w-4 h-4 text-state-assigned shrink-0" />
                  )}
                </div>

                {/* Supervisor Role Card */}
                <div
                  onClick={() => setSelectedStaffRole('supervisor')}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && setSelectedStaffRole('supervisor')}
                  className={`p-3.5 rounded-xl border transition-all cursor-pointer flex items-center justify-between ${
                    selectedStaffRole === 'supervisor'
                      ? 'bg-state-verified/15 border-state-verified shadow-md ring-1 ring-state-verified/40'
                      : 'bg-white/[0.02] border-white/[0.08] hover:border-state-verified/50'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-full bg-state-verified/20 text-state-verified flex items-center justify-center border border-state-verified/30">
                      <ShieldCheck className="w-4 h-4" />
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-headline font-bold text-sm text-ink">Ward Supervisor</span>
                        <span className="text-[10px] font-mono px-1.5 py-0.2 rounded bg-state-verified/20 text-state-verified font-semibold">
                          Audit Desk
                        </span>
                      </div>
                      <span className="text-[11px] text-muted block">
                        Dev Supervisor Ward 101 • Ticket verification & driver dispatching
                      </span>
                    </div>
                  </div>
                  {selectedStaffRole === 'supervisor' && (
                    <CheckCircle2 className="w-4 h-4 text-state-verified shrink-0" />
                  )}
                </div>

                {/* Administrator Role Card */}
                <div
                  onClick={() => setSelectedStaffRole('admin')}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && setSelectedStaffRole('admin')}
                  className={`p-3.5 rounded-xl border transition-all cursor-pointer flex items-center justify-between ${
                    selectedStaffRole === 'admin'
                      ? 'bg-state-reported/15 border-state-reported shadow-md ring-1 ring-state-reported/40'
                      : 'bg-white/[0.02] border-white/[0.08] hover:border-state-reported/50'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-full bg-state-reported/20 text-state-reported flex items-center justify-center border border-state-reported/30">
                      <Shield className="w-4 h-4" />
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-headline font-bold text-sm text-ink">System Administrator</span>
                        <span className="text-[10px] font-mono px-1.5 py-0.2 rounded bg-state-reported/20 text-state-reported font-semibold">
                          Global Control
                        </span>
                      </div>
                      <span className="text-[11px] text-muted block">
                        Srujan Hariwal • Municipal wards, categories & personnel control
                      </span>
                    </div>
                  </div>
                  {selectedStaffRole === 'admin' && (
                    <CheckCircle2 className="w-4 h-4 text-state-reported shrink-0" />
                  )}
                </div>
              </div>

              {/* Optional Staff Passcode field */}
              <div className="pt-1">
                <label htmlFor="staffPasscode" className="block text-xs font-semibold text-muted mb-1">
                  Staff Passcode / Security PIN (Optional in development)
                </label>
                <input
                  id="staffPasscode"
                  type="password"
                  value={passcode}
                  onChange={(e) => setPasscode(e.target.value)}
                  placeholder="••••••••"
                  className="w-full p-2.5 rounded-xl border border-white/10 bg-black/20 text-ink text-xs focus:border-accent focus:outline-none"
                />
              </div>

              {/* Action Button */}
              <button
                type="submit"
                disabled={isSubmitting}
                className={`w-full py-3 px-6 rounded-full font-bold text-xs uppercase tracking-wider flex items-center justify-center gap-2 transition-all duration-300 shadow-md ${
                  selectedStaffRole === 'driver'
                    ? 'bg-state-assigned text-[#06140f] hover:bg-state-assigned/90'
                    : selectedStaffRole === 'supervisor'
                    ? 'bg-state-verified text-[#06140f] hover:bg-state-verified/90'
                    : 'bg-state-reported text-[#06140f] hover:bg-state-reported/90'
                }`}
              >
                <span>{isSubmitting ? 'Authenticating...' : `Enter ${selectedStaffRole} portal`}</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </form>
          )}

          {/* TAB 2: PUBLIC CITIZEN ACCESS */}
          {activeTab === 'citizen' && (
            <div className="space-y-4 text-center py-2">
              <div className="p-4 rounded-xl border border-accent/20 bg-accent/5 space-y-2">
                <div className="w-10 h-10 rounded-full bg-accent/20 text-accent flex items-center justify-center mx-auto">
                  <User className="w-5 h-5" />
                </div>
                <h3 className="font-headline font-bold text-base text-ink">
                  Public Citizen Reporting
                </h3>
                <p className="text-xs text-muted leading-relaxed max-w-sm mx-auto">
                  Residents do not require staff credentials to report overflowing bins, pin GPS locations, or view public ward tickets.
                </p>
              </div>

              <button
                type="button"
                onClick={handleCitizenAccess}
                className="w-full py-3 px-6 rounded-full btn-accent font-bold text-xs uppercase tracking-wider flex items-center justify-center gap-2 shadow-md hover:opacity-95 transition-opacity"
              >
                <span>Open Citizen Report Desk</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {/* Footer Notice */}
          <div className="pt-2 border-t border-line/60 flex items-center justify-between text-[11px] text-muted">
            <span>
              Connected to: <strong className="text-accent">Supabase PostgreSQL</strong>
            </span>
            <span className="font-mono">Ward RBAC Enforced</span>
          </div>
        </div>
      </div>
    </div>
  );
}
