import React, { createContext, useContext, useEffect, useState } from 'react';
import { UserProfile } from '@/types';
import { registerAuthTokenGetter, apiClient } from '@/lib/api/client';
import { getMeApi, signInApi, signUpApi } from '@/lib/api';
import { demoMode, enterDemoMode, leaveDemoMode, requestedDemo } from './demoMode';
const key='pwm_v2_auth_token';
const sessionStore = demoMode ? sessionStorage : localStorage;
const tokenKey = demoMode ? 'pwm_v2_demo_token' : key;
const Context=createContext<any>(null);
export const AuthProvider: React.FC<{children:React.ReactNode}>=({children})=>{
  const [user,setUser]=useState<UserProfile|null>(null), [isLoaded,setLoaded]=useState(false), [activeWardId,setActiveWardId]=useState<string|null>(null);
  const getToken=async()=>sessionStore.getItem(tokenKey);
  registerAuthTokenGetter(getToken);
  const refreshProfile=async()=>{const profile=await getMeApi();setUser(profile);setActiveWardId(profile.ward_id||null);};
  const accept = (result: { user: UserProfile; token?: string }) => {
    if (!result.token) throw new Error('Missing session token');
    if (demoMode) enterDemoMode();
    sessionStore.setItem(tokenKey, result.token);
    setUser(result.user);
    return result.user;
  };
  useEffect(() => {
    let cancelled = false;
    async function restoreSession() {
      try {
        if (requestedDemo) {
          const result = await signInApi({ email: requestedDemo.email, password: requestedDemo.password });
          if (!cancelled) accept(result);
        } else if (await getToken()) {
          const profile = await getMeApi();
          if (!cancelled) {
            setUser(profile);
            setActiveWardId(profile.ward_id || null);
          }
        }
      } catch {
        if (!cancelled) sessionStore.removeItem(tokenKey);
      } finally {
        if (!cancelled) setLoaded(true);
      }
    }
    void restoreSession();
    return () => { cancelled = true; };
  }, []);
  const signIn=async(email:string,password:string)=>accept(await signInApi({email,password}));
  const signUp=async(data:{name:string;email:string;password:string})=>accept(await signUpApi(data));
  const signOut = async () => {
    try { await apiClient('/auth/sign-out', { method: 'POST' }); }
    finally {
      sessionStore.removeItem(tokenKey);
      setUser(null);
      if (demoMode) {
        leaveDemoMode();
        window.location.replace('/sign-in');
      }
    }
  };
  return <Context.Provider value={{user,role:user?.role,isLoaded,isSignedIn:!!user,signIn,signUp,signOut,getToken,refreshProfile,activeWardId,setActiveWardId}}>{children}</Context.Provider>;
};
export const useAuth=()=>useContext(Context);
