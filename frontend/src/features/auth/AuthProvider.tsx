import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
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
  const [token, setToken] = useState<string | null>(() => {
    return localStorage.getItem(TOKEN_STORAGE_KEY);
  });
  const [user, setUser] = useState<UserProfile | null>(null);
  const [isLoaded, setIsLoaded] = useState<boolean>(false);
  const [activeWardId, setActiveWardIdState] = useState<string | null>(null);

  // Register token getter for the API client
  const getToken = useCallback(async (): Promise<string | null> => {
    return token;
  }, [token]);

  useEffect(() => {
    registerAuthTokenGetter(getToken);
  }, [getToken]);

  // Load profile on initial mount if token exists in localStorage
  useEffect(() => {
    async function initSession() {
      if (token) {
        try {
          const profile = await getMeApi();
          setUser(profile);
          setActiveWardIdState(profile.ward_id || profile.assigned_ward_ids?.[0] || null);
        } catch (err: any) {
          console.warn('Session expired or invalid, clearing stored credentials', err);
          localStorage.removeItem(TOKEN_STORAGE_KEY);
          setToken(null);
          setUser(null);
        }
      }
      setIsLoaded(true);
    }

    initSession();
  }, [token]);

  const signIn = useCallback(async (email: string, password: string): Promise<UserProfile> => {
    const res = await signInApi({ email, password });
    if (res.token) {
      localStorage.setItem(TOKEN_STORAGE_KEY, res.token);
      setToken(res.token);
    }
    setUser(res.user);
    setActiveWardIdState(res.user.ward_id || res.user.assigned_ward_ids?.[0] || null);
    return res.user;
  }, []);

  const signUp = useCallback(async (data: {
    name: string;
    email: string;
    password: string;
    ward_id?: string | null;
  }): Promise<UserProfile> => {
    const res = await signUpApi(data);
    if (res.token) {
      localStorage.setItem(TOKEN_STORAGE_KEY, res.token);
      setToken(res.token);
    }
    setUser(res.user);
    setActiveWardIdState(res.user.ward_id || null);
    return res.user;
  }, []);

  const signOut = useCallback(() => {
    localStorage.removeItem(TOKEN_STORAGE_KEY);
    setToken(null);
    setUser(null);
    setActiveWardIdState(null);
  }, []);

  const refreshProfile = useCallback(async () => {
    if (token) {
      try {
        const profile = await getMeApi();
        setUser(profile);
        setActiveWardIdState(profile.ward_id || profile.assigned_ward_ids?.[0] || null);
      } catch (err) {
        console.error('Failed refreshing profile', err);
      }
    }
  }, [token]);

  const setActiveWardId = useCallback((wardId: string) => {
    setActiveWardIdState(wardId);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        role: user?.role || null,
        isLoaded,
        isSignedIn: Boolean(token && user),
        signIn,
        signUp,
        signOut,
        getToken,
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
