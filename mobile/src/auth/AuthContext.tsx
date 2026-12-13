import * as SecureStore from 'expo-secure-store';
import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { ApiClient } from '../api/client';
import { API_URL } from '../config';

const KEY = 'ayaruta.token';

interface AuthState {
  token: string | null;
  ready: boolean;
  api: ApiClient;
  signIn: (email: string, password: string) => Promise<void>;
  signUp: (name: string, email: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
}

const Ctx = createContext<AuthState | null>(null);

export function AuthProvider({ children, client }: { children: React.ReactNode; client?: ApiClient }) {
  const [token, setToken] = useState<string | null>(null);
  const [ready, setReady] = useState(false);
  const tokenRef = useRef<string | null>(null);
  tokenRef.current = token;
  const api = useMemo(() => client ?? new ApiClient(API_URL, () => tokenRef.current), [client]);

  useEffect(() => {
    // el token se guarda cifrado en Keychain (iOS) / Keystore (Android)
    SecureStore.getItemAsync(KEY).then((t) => { setToken(t); setReady(true); }).catch(() => setReady(true));
  }, []);

  const signIn = useCallback(async (email: string, password: string) => {
    const { access_token } = await api.login(email.trim(), password);
    await SecureStore.setItemAsync(KEY, access_token);
    setToken(access_token);
  }, [api]);

  const signUp = useCallback(async (name: string, email: string, password: string) => {
    await api.register(email.trim(), name.trim(), password);
    await signIn(email, password);
  }, [api, signIn]);

  const signOut = useCallback(async () => {
    await SecureStore.deleteItemAsync(KEY);
    setToken(null);
  }, []);

  const value = useMemo(() => ({ token, ready, api, signIn, signUp, signOut }),
    [token, ready, api, signIn, signUp, signOut]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useAuth(): AuthState {
  const v = useContext(Ctx);
  if (!v) throw new Error('useAuth debe usarse dentro de AuthProvider');
  return v;
}

export const useApi = () => useAuth().api;
