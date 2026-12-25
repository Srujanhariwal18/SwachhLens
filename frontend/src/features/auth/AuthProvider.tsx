import { stopPush } from '@/lib/push';
import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { ClerkProvider, useAuth as useClerkAuth, useClerk } from '@clerk/react';
import type { UserProfile } from '@/types';
import { registerAuthTokenGetter } from '@/lib/api/client';
import { getMeApi } from '@/lib/api';
import { clerkEnabled, clerkPublishableKey } from './clerkConfig';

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
    return clerkSessionId && clerkGetToken ? clerkGetToken() : null;
  }, [clerkSessionId, clerkGetToken]);
  registerAuthTokenGetter(getToken);

  const retrySession = useCallback(() => {
    setError(null);
    setLoaded(false);
    setAttempt((n) => n + 1);
  }, []);

  useEffect(() => {
    let cancelled = false;
    async function restoreSession() {
      if (!clerkLoaded) return;
      try {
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

  const signOut = async () => {
    await stopPush().catch(() => {});
    setUser(null);
    setError(null);
    if (clerkSessionId) await clerk?.signOut();
  };

  return (
    <Context.Provider value={{ user, role: user?.role, isLoaded, isSignedIn: !!user, authError, retrySession, signOut }}>
      {children}
    </Context.Provider>
  );
}

function ClerkSessionProvider({ children }: React.PropsWithChildren) {
  const { isLoaded, sessionId, getToken } = useClerkAuth();
  const { signOut } = useClerk();
  return (
    <SessionProvider clerk={{ isLoaded, sessionId, getToken, signOut: () => signOut() }}>
      {children}
    </SessionProvider>
  );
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
