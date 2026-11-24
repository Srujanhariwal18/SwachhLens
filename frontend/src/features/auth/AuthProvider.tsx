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

  // Priority: if Clerk returns a token, use Clerk; otherwise fallback to stored token
  const getApiToken = useCallback(async (): Promise<string | null> => {
    try {
      const clerkToken = await getToken();
      if (clerkToken) return clerkToken;
    } catch {}
    return token || localStorage.getItem(TOKEN_STORAGE_KEY);
  }, [getToken, token]);

  useEffect(() => {
    registerAuthTokenGetter(getApiToken);
  }, [getApiToken]);

  // Load profile on initial mount if token exists in localStorage or Clerk
  useEffect(() => {
    async function initSession() {
      // 1. Check if Clerk session is active
      const activeClerkToken = await (async () => {
        try {
          return await getToken();
        } catch {
          return null;
        }
      })();

      if (activeClerkToken && clerkUser) {
        try {
          // Create/sync the internal profile from the verified Clerk identity
          await fetch('/api/v1/reports/sync-profile', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${activeClerkToken}`,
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
          console.warn('Clerk session profile sync warning', err);
        }
      } else {
        // 2. Check if local/demo stored token exists
        const storedToken = localStorage.getItem(TOKEN_STORAGE_KEY);
        if (storedToken) {
          try {
            const profile = await getMeApi();
            setUser(profile);
            setToken(storedToken);
            setActiveWardIdState(profile.ward_id || profile.assigned_ward_ids?.[0] || null);
          } catch (err) {
            console.warn('Stored session invalid or expired, clearing', err);
            localStorage.removeItem(TOKEN_STORAGE_KEY);
            setToken(null);
            setUser(null);
          }
        }
      }
      setIsLoaded(true);
    }

    initSession();
  }, [clerkUser, getToken, isClerkLoaded, isClerkSignedIn]);

  const signIn = useCallback(async (email: string, password: string): Promise<UserProfile> => {
    const authRes = await signInApi({ email, password });
    const userProfile = authRes.user;
    const authToken = authRes.token || authRes.user.id;
    localStorage.setItem(TOKEN_STORAGE_KEY, authToken);
    setToken(authToken);
    setUser(userProfile);
    setActiveWardIdState(userProfile.ward_id || userProfile.assigned_ward_ids?.[0] || null);
    return userProfile;
  }, []);

  const signUp = useCallback(async (data: {
    name: string;
    email: string;
    password: string;
    ward_id?: string | null;
  }): Promise<UserProfile> => {
    const authRes = await signUpApi(data);
    const userProfile = authRes.user;
    const authToken = authRes.token || authRes.user.id;
    localStorage.setItem(TOKEN_STORAGE_KEY, authToken);
    setToken(authToken);
    setUser(userProfile);
    setActiveWardIdState(userProfile.ward_id || userProfile.assigned_ward_ids?.[0] || null);
    return userProfile;
  }, []);

  const signOut = useCallback(() => {
    try {
      void clerkSignOut();
    } catch {}
    localStorage.removeItem(TOKEN_STORAGE_KEY);
    setToken(null);
    setUser(null);
    setActiveWardIdState(null);
  }, [clerkSignOut]);

  const refreshProfile = useCallback(async () => {
    if (isClerkSignedIn || token) {
      try {
        const profile = await getMeApi();
        setUser(profile);
        setActiveWardIdState(profile.ward_id || profile.assigned_ward_ids?.[0] || null);
      } catch (err) {
        console.error('Failed refreshing profile', err);
      }
    }
  }, [isClerkSignedIn, token]);

  const setActiveWardId = useCallback((wardId: string) => {
    setActiveWardIdState(wardId);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        role: user?.role || null,
        isLoaded: isLoaded || isClerkLoaded,
        isSignedIn: Boolean((isClerkSignedIn && user) || (token && user)),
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
