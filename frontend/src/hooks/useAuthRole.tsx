import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { UserRole } from '../lib/constants';
import { api, setCurrentAuthRole } from '../lib/api';

// Seeded database actor UUIDs for dev role simulation when not signed into Clerk
export const SEEDED_ACTORS: Record<UserRole, { id: string; name: string; wardId: string }> = {
  citizen: {
    id: '13a798f0-a7c0-4298-9774-c1b2fd1ec89a',
    name: 'Dev Citizen Priya',
    wardId: 'af3f21c1-da81-46c1-9eb4-0634ef660b3c',
  },
  driver: {
    id: '0ebceab7-63da-40d1-a3ee-d72e3b7c07d3',
    name: 'Dev Driver Ravi (Ward 101)',
    wardId: 'af3f21c1-da81-46c1-9eb4-0634ef660b3c',
  },
  supervisor: {
    id: '8d39b3ee-39f7-4de9-8ae6-b5728c914532',
    name: 'Dev Supervisor Ward 101',
    wardId: 'af3f21c1-da81-46c1-9eb4-0634ef660b3c',
  },
  admin: {
    id: '26a9dfdc-bc63-4ade-af4f-763efdfaf8d9',
    name: 'Srujan Hariwal (Administrator)',
    wardId: 'af3f21c1-da81-46c1-9eb4-0634ef660b3c',
  },
};

interface AuthRoleContextType {
  role: UserRole;
  setRole: (role: UserRole) => void;
  activeWardId: string;
  setActiveWardId: (wardId: string) => void;
  userName: string;
  userEmail?: string;
  isAuthenticated: boolean;
  isClerkAuthenticated: boolean;
  loginAs: (role: UserRole, wardId?: string) => void;
  logout: () => void;
  syncClerkSession: (clerkTokenGetter: () => Promise<string | null>, clerkUser: any) => Promise<void>;
}

const AuthRoleContext = createContext<AuthRoleContextType | undefined>(undefined);

const ROLE_STORAGE_KEY = 'pwm_user_role';
const WARD_STORAGE_KEY = 'pwm_user_ward';

export function AuthRoleProvider({ children }: { children: React.ReactNode }) {
  const [role, setRoleState] = useState<UserRole>(() => {
    const saved = localStorage.getItem(ROLE_STORAGE_KEY) as UserRole | null;
    return saved === 'driver' || saved === 'supervisor' || saved === 'admin' ? saved : 'citizen';
  });

  const [activeWardId, setActiveWardIdState] = useState<string>(() => {
    return localStorage.getItem(WARD_STORAGE_KEY) || 'af3f21c1-da81-46c1-9eb4-0634ef660b3c';
  });

  const [userName, setUserName] = useState<string>(() => SEEDED_ACTORS[role]?.name || 'Citizen Reporter');
  const [userEmail, setUserEmail] = useState<string | undefined>(undefined);
  const [isClerkAuthenticated, setIsClerkAuthenticated] = useState<boolean>(false);

  // Initialize API headers with default actor
  useEffect(() => {
    const defaultActor = SEEDED_ACTORS[role];
    setCurrentAuthRole(role, defaultActor?.id);
  }, [role]);

  useEffect(() => {
    localStorage.setItem(ROLE_STORAGE_KEY, role);
  }, [role]);

  useEffect(() => {
    localStorage.setItem(WARD_STORAGE_KEY, activeWardId);
  }, [activeWardId]);

  const setRole = useCallback((newRole: UserRole) => {
    setRoleState(newRole);
    const actor = SEEDED_ACTORS[newRole];
    if (actor) {
      setCurrentAuthRole(newRole, actor.id);
      setUserName(actor.name);
      if (actor.wardId) setActiveWardIdState(actor.wardId);
    }
  }, []);

  const setActiveWardId = useCallback((wardId: string) => {
    setActiveWardIdState(wardId);
  }, []);

  const loginAs = useCallback((newRole: UserRole, wardId?: string) => {
    setRoleState(newRole);
    const actor = SEEDED_ACTORS[newRole];
    const targetWard = wardId || actor?.wardId || 'af3f21c1-da81-46c1-9eb4-0634ef660b3c';
    setActiveWardIdState(targetWard);
    setCurrentAuthRole(newRole, actor?.id);
    setUserName(actor?.name || 'Municipal Staff');
  }, []);

  const logout = useCallback(() => {
    setRoleState('citizen');
    setIsClerkAuthenticated(false);
    setUserEmail(undefined);
    const defaultActor = SEEDED_ACTORS['citizen'];
    setCurrentAuthRole('citizen', defaultActor.id);
    setUserName(defaultActor.name);
  }, []);

  // Synchronize Clerk authentication session with PostgreSQL authoritative profiles
  const syncClerkSession = useCallback(async (clerkTokenGetter: () => Promise<string | null>, clerkUser: any) => {
    if (!clerkUser) return;

    api.setAuthTokenGetter(clerkTokenGetter);
    setIsClerkAuthenticated(true);

    const email = clerkUser.primaryEmailAddress?.emailAddress || clerkUser.emailAddresses?.[0]?.emailAddress;
    const fullName = clerkUser.fullName || [clerkUser.firstName, clerkUser.lastName].filter(Boolean).join(' ') || 'Civic User';

    setUserEmail(email);

    // Call PostgreSQL sync endpoint to establish authoritative role
    try {
      const profile = await api.syncProfile({ email, fullName });
      if (profile) {
        setRoleState(profile.role);
        setCurrentAuthRole(profile.role, profile.id);
        setUserName(profile.full_name || fullName);
        if (profile.ward_id) {
          setActiveWardIdState(profile.ward_id);
        }
      }
    } catch (e) {
      console.warn('Profile synchronization notice', e);
    }
  }, []);

  return (
    <AuthRoleContext.Provider
      value={{
        role,
        setRole,
        activeWardId,
        setActiveWardId,
        userName,
        userEmail,
        isAuthenticated: true,
        isClerkAuthenticated,
        loginAs,
        logout,
        syncClerkSession,
      }}
    >
      {children}
    </AuthRoleContext.Provider>
  );
}

export function useAuthRole() {
  const context = useContext(AuthRoleContext);
  if (!context) throw new Error('useAuthRole must be used within an AuthRoleProvider');
  return context;
}
