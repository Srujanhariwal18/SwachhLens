import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { ClerkProvider, useAuth as useClerkAuth, useClerk } from '@clerk/react';
import type { AuthResponse, UserProfile } from '@/types';
import { registerAuthTokenGetter, apiClient } from '@/lib/api/client';
import { getMeApi, signInApi, signUpApi } from '@/lib/api';
import { demoMode, enterDemoMode, leaveDemoMode, requestedDemo } from './demoMode';
import { clerkEnabled, clerkPublishableKey } from './clerkConfig';

const sessionStore = demoMode ? sessionStorage : localStorage;
const tokenKey = demoMode ? 'pwm_v2_demo_token' : 'pwm_v2_auth_token';

interface SessionBridge {
  isLoaded: boolean;
  sessionId?: string | null;
  getToken: () => Promise<string | null>;
  signOut: () => Promise<void>;
}

interface AuthContext {
  user: UserProfile | null;
  role?: UserProfile['role'];
  isLoaded: boolean;
  isSignedIn: boolean;
  authError: string | null;
  signIn: (email: string, password: string) => Promise<UserProfile>;
  signUp: (data: { name: string; email: string; password: string }) => Promise<UserProfile>;
  signOut: () => Promise<void>;
}

const Context = createContext<AuthContext | null>(null);

function SessionProvider({ children, clerk }: React.PropsWithChildren<{ clerk?: SessionBridge }>) {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [isLoaded, setLoaded] = useState(false);
  const [authError, setError] = useState<string | null>(null);
  const clerkGetToken = clerk?.getToken;
  const clerkSessionId = clerk?.sessionId;
  const clerkLoaded = clerk?.isLoaded ?? true;
  const getToken = useCallback(async () =>
    sessionStore.getItem(tokenKey) ?? (clerkSessionId && clerkGetToken ? await clerkGetToken() : null),
  [clerkSessionId, clerkGetToken]);
  registerAuthTokenGetter(getToken);

  const acceptLocalSession = useCallback((result: AuthResponse) => {
    if (!result.token) throw new Error('Missing session token.');
    if (demoMode) enterDemoMode();
    sessionStore.setItem(tokenKey, result.token);
    setError(null);
    setUser(result.user);
    setLoaded(true);
    return result.user;
  }, []);

  useEffect(() => {
    let cancelled = false;
    async function restoreSession() {
      try {
        if (requestedDemo) {
          const result = await signInApi({ email: requestedDemo.email, password: requestedDemo.password });
          if (!cancelled) acceptLocalSession(result);
          return;
        }
        if (sessionStore.getItem(tokenKey)) {
          try {
            const profile = await getMeApi();
            if (!cancelled) setUser(profile);
            return;
          } catch {
            if (cancelled) return;
            sessionStore.removeItem(tokenKey);
          }
        }
        if (!clerkLoaded) return;

        const profile = clerkSessionId ? await getMeApi() : null;
        if (!cancelled) {
          setUser(profile);
          setError(null);
        }
      } catch (error) {
        if (!cancelled) {
          setUser(null);
          setError(error instanceof Error ? error.message : 'Sign-in could not be completed.');
        }
      } finally {
        if (!cancelled && (clerkLoaded || sessionStore.getItem(tokenKey) || requestedDemo)) setLoaded(true);
      }
    }
    void restoreSession();
    return () => { cancelled = true; };
  }, [acceptLocalSession, clerkLoaded, clerkSessionId, getToken]);

  const signIn: AuthContext['signIn'] = async (email, password) =>
    acceptLocalSession(await signInApi({ email, password }));
  const signUp: AuthContext['signUp'] = async data => acceptLocalSession(await signUpApi(data));

  const signOut = async () => {
    try {
      if (sessionStore.getItem(tokenKey)) await apiClient('/auth/sign-out', { method: 'POST' });
    } catch {
      // The existing token may already have expired.
    } finally {
      sessionStore.removeItem(tokenKey);
      setUser(null);
      setError(null);
      if (demoMode) {
        leaveDemoMode();
        window.location.replace('/sign-in');
      }
    }
    if (clerkSessionId) await clerk?.signOut();
  };

  return (
    <Context.Provider value={{ user, role: user?.role, isLoaded, isSignedIn: !!user, authError, signIn, signUp, signOut }}>
      {children}
    </Context.Provider>
  );
}

function ClerkSessionProvider({ children }: React.PropsWithChildren) {
  const { isLoaded, sessionId, getToken } = useClerkAuth();
  const { signOut } = useClerk();
  return <SessionProvider clerk={{ isLoaded, sessionId, getToken, signOut: () => signOut() }}>{children}</SessionProvider>;
}

export function AuthProvider({ children }: React.PropsWithChildren) {
  if (!clerkEnabled || !clerkPublishableKey) return <SessionProvider>{children}</SessionProvider>;
  return (
    <ClerkProvider publishableKey={clerkPublishableKey}>
      <ClerkSessionProvider>{children}</ClerkSessionProvider>
    </ClerkProvider>
  );
}

export function useAuth() {
  const auth = useContext(Context);
  if (!auth) throw new Error('useAuth must be used within AuthProvider.');
  return auth;
}
