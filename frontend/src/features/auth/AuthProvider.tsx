import { stopPush } from '@/lib/push';
import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { ClerkProvider, useAuth as useClerkAuth, useClerk } from '@clerk/react';
import type { AuthResponse, UserProfile } from '@/types';
import { registerAuthTokenGetter, apiClient } from '@/lib/api/client';
import { getMeApi, signInApi, signUpApi } from '@/lib/api';
import { mockMode } from '@/lib/mocks/mockMode';
import { clerkEnabled, clerkPublishableKey } from './clerkConfig';

const sessionStore = mockMode ? sessionStorage : localStorage;
const tokenKey = mockMode ? 'pwm_v2_mock_token' : 'pwm_v2_auth_token';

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
  retrySession: () => void;
  signIn: (email: string, password: string) => Promise<UserProfile>;
  signUp: (data: { name: string; email: string; password: string }) => Promise<UserProfile>;
  signOut: () => Promise<void>;
}

const Context = createContext<AuthContext | null>(null);

function SessionProvider({ children, clerk }: React.PropsWithChildren<{ clerk?: SessionBridge }>) {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [isLoaded, setLoaded] = useState(false);
  const [authError, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const clerkGetToken = clerk?.getToken;
  const clerkSessionId = clerk?.sessionId;
  const clerkLoaded = clerk?.isLoaded ?? true;
  const getToken = useCallback(async () => {
    if (!clerkEnabled) return sessionStore.getItem(tokenKey);
    return clerkSessionId && clerkGetToken ? clerkGetToken() : null;
  }, [clerkSessionId, clerkGetToken]);
  registerAuthTokenGetter(getToken);

  const retrySession = useCallback(() => {
    setError(null);
    setLoaded(false);
    setAttempt((n) => n + 1);
  }, []);

  const acceptLocalSession = useCallback((result: AuthResponse) => {
    if (!result.token) throw new Error('Missing session token.');
    sessionStore.setItem(tokenKey, result.token);
    setError(null);
    setUser(result.user);
    setLoaded(true);
    return result.user;
  }, []);

  useEffect(() => {
    let cancelled = false;
    async function restoreSession() {
      if (!clerkLoaded) return;
      try {
        if (!clerkEnabled && sessionStore.getItem(tokenKey)) {
          try {
            const profile = await getMeApi();
            if (!cancelled) setUser(profile);
            return;
          } catch {
            if (cancelled) return;
            sessionStore.removeItem(tokenKey);
          }
        }
        let profile: UserProfile | null = null;
        if (clerkSessionId) {
          let token = await getToken();
          if (!token && !cancelled) {
            await new Promise((resolve) => setTimeout(resolve, 250));
            token = await getToken();
          }
          if (!token) {
            throw new Error('Could not obtain a Clerk session token. Please try signing in again.');
          }
          profile = await getMeApi();
        }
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
        if (!cancelled) setLoaded(true);
      }
    }
    void restoreSession();
    return () => { cancelled = true; };
  }, [clerkLoaded, clerkSessionId, getToken, attempt]);

  const signIn: AuthContext['signIn'] = async (email, password) =>
    acceptLocalSession(await signInApi({ email, password }));
  const signUp: AuthContext['signUp'] = async data => acceptLocalSession(await signUpApi(data));

  const signOut = async () => {
    await stopPush().catch(() => {});
    try {
      if (!clerkEnabled && sessionStore.getItem(tokenKey)) await apiClient('/auth/sign-out', { method: 'POST' });
    } catch {
      // The existing token may already have expired.
    } finally {
      sessionStore.removeItem(tokenKey);
      setUser(null);
      setError(null);
    }
    if (clerkSessionId) await clerk?.signOut();
  };

  return (
    <Context.Provider value={{ user, role: user?.role, isLoaded, isSignedIn: !!user, authError, retrySession, signIn, signUp, signOut }}>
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
    <ClerkProvider publishableKey={clerkPublishableKey} signInUrl="/sign-in" signUpUrl="/sign-up">
      <ClerkSessionProvider>{children}</ClerkSessionProvider>
    </ClerkProvider>
  );
}

export function useAuth() {
  const auth = useContext(Context);
  if (!auth) throw new Error('useAuth must be used within AuthProvider.');
  return auth;
}
