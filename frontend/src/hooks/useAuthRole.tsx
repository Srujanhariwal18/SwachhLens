import React, { createContext, useContext, useState, useEffect } from 'react';
import { UserRole } from '../lib/constants';

interface AuthRoleContextType {
  role: UserRole;
  setRole: (role: UserRole) => void;
  activeWardId: string;
  setActiveWardId: (wardId: string) => void;
  userName: string;
  isAuthenticated: boolean;
  loginAs: (role: UserRole, wardId?: string) => void;
  logout: () => void;
}

const AuthRoleContext = createContext<AuthRoleContextType | undefined>(undefined);

const ROLE_STORAGE_KEY = 'pwm_user_role';
const WARD_STORAGE_KEY = 'pwm_user_ward';

export function AuthRoleProvider({ children }: { children: React.ReactNode }) {
  const [role, setRoleState] = useState<UserRole>(() => {
    const saved = localStorage.getItem(ROLE_STORAGE_KEY) as UserRole | null;
    return saved === 'driver' || saved === 'supervisor' ? saved : 'citizen';
  });

  const [activeWardId, setActiveWardIdState] = useState<string>(() => {
    return localStorage.getItem(WARD_STORAGE_KEY) || 'ward-01';
  });

  useEffect(() => {
    localStorage.setItem(ROLE_STORAGE_KEY, role);
  }, [role]);

  useEffect(() => {
    localStorage.setItem(WARD_STORAGE_KEY, activeWardId);
  }, [activeWardId]);

  const setRole = (newRole: UserRole) => {
    setRoleState(newRole);
  };

  const setActiveWardId = (wardId: string) => {
    setActiveWardIdState(wardId);
  };

  const loginAs = (newRole: UserRole, wardId: string = 'ward-01') => {
    setRoleState(newRole);
    setActiveWardIdState(wardId);
  };

  const logout = () => {
    setRoleState('citizen');
  };

  const getUserName = () => {
    switch (role) {
      case 'driver':
        return 'Driver Rajesh M. (Ward 1)';
      case 'supervisor':
        return 'Supervisor Sunita (Ward 1)';
      default:
        return 'Citizen Reporter';
    }
  };

  return (
    <AuthRoleContext.Provider
      value={{
        role,
        setRole,
        activeWardId,
        setActiveWardId,
        userName: getUserName(),
        isAuthenticated: true,
        loginAs,
        logout,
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
