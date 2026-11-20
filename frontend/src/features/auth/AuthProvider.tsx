import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { useAuth as useClerkAuth, useClerk, useUser } from '@clerk/react';
import { UserProfile, UserRole } from '@/types';
import { registerAuthTokenGetter } from '@/lib/api/client';
import { signInApi, signUpApi, getMeApi } from '@/lib/api';

const TOKEN_STORAGE_KEY = 'pwm_v2_auth_token';

interface AuthContextType {
  user: UserProfile | null;
  role: UserRole | null;
  isLoaded: boolean;
  isSignedIn: boolean;
  signIn: (email: string, password: string) => Promise<UserProfile>;
  signUp: (data: { name: string; email: string; password: string; ward_id?: string | null }) => Promise<UserProfile>;
  signOut: () => void;
  // BACKEND-SWAP: In production with Clerk, getToken calls window.Clerk.session.getToken()
  getToken: () => Promise<string | null>;
  refreshProfile: () => Promise<void>;
  activeWardId: string | null;
  setActiveWardId: (wardId: string) => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { getToken, isLoaded: isClerkLoaded, isSignedIn: isClerkSignedIn } = useClerkAuth();
  const { user: clerkUser } = useUser();
  const { signOut: clerkSignOut } = useClerk();
  const [token, setToken] = useState<string | null>(() => {
    return localStorage.getItem(TOKEN_STORAGE_KEY);
  });
  const [user, setUser] = useState<UserProfile | null>(null);
  const [isLoaded, setIsLoaded] = useState<boolean>(false);
  const [activeWardId, setActiveWardIdState] = useState<string | null>(null);

  // Clerk owns session credentials. The API client obtains a fresh JWT for each
  // request instead of persisting an internal profile ID as a bearer token.
  const getApiToken = useCallback(async (): Promise<string | null> => {
    return getToken();
  }, [getToken]);

  useEffect(() => {
    registerAuthTokenGetter(getApiToken);
  }, [getApiToken]);

  // Load profile on initial mount if token exists in localStorage
  useEffect(() => {
    async function initSession() {
      const activeToken = await getApiToken();
      if (activeToken && clerkUser) {
        try {
          // Create the internal profile from the verified Clerk identity when a
          // webhook has not already created it.
          await fetch('/api/v1/reports/sync-profile', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${activeToken}`,
            },
            body: JSON.stringify({
              fullName: clerkUser.fullName || clerkUser.username || 'Civic User',
              phoneNumber: clerkUser.primaryPhoneNumber?.phoneNumber || null,
            }),
          });
          const profile = await getMeApi();
          setUser(profile);
          setActiveWardIdState(profile.ward_id || profile.assigned_ward_ids?.[0] || null);
        } catch (err: any) {
          console.warn('Session expired or invalid, clearing stored credentials', err);
          setUser(null);
        }
      }
      setIsLoaded(true);
    }

    initSession();
  }, [clerkUser, getApiToken, isClerkLoaded, isClerkSignedIn]);

  const signIn = useCallback(async (email: string, password: string): Promise<UserProfile> => {
    // Legacy callers are redirected to the Clerk-hosted sign-in component.
    // Passwords never transit the application API.
    throw new Error('Use the secure Clerk sign-in form.');
  }, []);

  const signUp = useCallback(async (data: {
    name: string;
    email: string;
    password: string;
    ward_id?: string | null;
  }): Promise<UserProfile> => {
    throw new Error('Use the secure Clerk registration form.');
  }, []);

  const signOut = useCallback(() => {
    void clerkSignOut();
    localStorage.removeItem(TOKEN_STORAGE_KEY);
    setToken(null);
    setUser(null);
    setActiveWardIdState(null);
  }, [clerkSignOut]);

  const refreshProfile = useCallback(async () => {
    if (isClerkSignedIn) {
      try {
        const profile = await getMeApi();
        setUser(profile);
        setActiveWardIdState(profile.ward_id || profile.assigned_ward_ids?.[0] || null);
      } catch (err) {
        console.error('Failed refreshing profile', err);
      }
    }
  }, [isClerkSignedIn]);

  const setActiveWardId = useCallback((wardId: string) => {
    setActiveWardIdState(wardId);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        role: user?.role || null,
        isLoaded: isLoaded && isClerkLoaded,
        isSignedIn: Boolean(isClerkSignedIn && user),
        signIn,
        signUp,
        signOut,
        getToken: getApiToken,
        refreshProfile,
        activeWardId,
        setActiveWardId,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
