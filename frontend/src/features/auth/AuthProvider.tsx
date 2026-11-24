import React, { createContext, useContext, useEffect, useState } from 'react';
import { UserProfile } from '@/types';
import { registerAuthTokenGetter, apiClient } from '@/lib/api/client';
import { getMeApi, signInApi, signUpApi } from '@/lib/api';
const key='pwm_v2_auth_token';
const Context=createContext<any>(null);
export const AuthProvider: React.FC<{children:React.ReactNode}>=({children})=>{
  const [user,setUser]=useState<UserProfile|null>(null), [isLoaded,setLoaded]=useState(false), [activeWardId,setActiveWardId]=useState<string|null>(null);
  const getToken=async()=>localStorage.getItem(key);
  registerAuthTokenGetter(getToken);
  const refreshProfile=async()=>{const profile=await getMeApi();setUser(profile);setActiveWardId(profile.ward_id||null);};
  useEffect(()=>{(async()=>{try{if(await getToken())await refreshProfile();}catch{localStorage.removeItem(key);}finally{setLoaded(true);}})();},[]);
  const accept=(result:{user:UserProfile;token?:string})=>{if(!result.token)throw new Error('Missing session token');localStorage.setItem(key,result.token);setUser(result.user);return result.user;};
  const signIn=async(email:string,password:string)=>accept(await signInApi({email,password}));
  const signUp=async(data:{name:string;email:string;password:string})=>accept(await signUpApi(data));
  const signOut=async()=>{try{await apiClient('/auth/sign-out',{method:'POST'});}finally{localStorage.removeItem(key);setUser(null);}};
  return <Context.Provider value={{user,role:user?.role,isLoaded,isSignedIn:!!user,signIn,signUp,signOut,getToken,refreshProfile,activeWardId,setActiveWardId}}>{children}</Context.Provider>;
};
export const useAuth=()=>useContext(Context);
