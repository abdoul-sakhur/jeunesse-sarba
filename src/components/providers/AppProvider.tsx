'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { isDemoMode, supabase } from '@/lib/supabase';
import { ensureDemoSeed, resetDemoData } from '@/lib/seed';
import { clearLocalPersonalData } from '@/lib/sync';
import { useOfflineSync, type OfflineSyncState } from '@/hooks/useOfflineSync';

export interface Session {
  isBureau: boolean;
  email: string | null;
  userId: string | null;
  connectedAt: string | null;
}

interface AppContextValue {
  mode: 'demo' | 'supabase';
  session: Session;
  ready: boolean;
  signIn: (email: string, password: string) => Promise<string | null>;
  signInDemo: () => void;
  signOut: () => Promise<void>;
  resetDemo: () => Promise<void>;
  sync: OfflineSyncState;
}

const AppContext = createContext<AppContextValue | null>(null);

const DEMO_KEY = 'jeune-sarba:demo-bureau';
const BUREAU_CACHE_KEY = 'jeune-sarba:bureau-cache';
const SESSION_START_KEY = 'jeune-sarba:session-start';
const ANON: Session = { isBureau: false, email: null, userId: null, connectedAt: null };

export function AppProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session>(ANON);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let cancelled = false;

    if (isDemoMode) {
      ensureDemoSeed()
        .catch((e) => console.error('Seed démo', e))
        .finally(() => {
          if (cancelled) return;
          const on = localStorage.getItem(DEMO_KEY) === '1';
          const started = localStorage.getItem(SESSION_START_KEY);
          setSession(on ? { isBureau: true, email: 'bureau@jeune-sarba.ci', userId: 'demo-bureau', connectedAt: started } : ANON);
          setReady(true);
        });
      return () => {
        cancelled = true;
      };
    }

    const client = supabase!;
    const resolve = (user: { id: string; email?: string } | null) => {
      if (cancelled) return;
      if (user) {
        localStorage.setItem(BUREAU_CACHE_KEY, user.id);
        let started = localStorage.getItem(SESSION_START_KEY);
        if (!started) {
          started = new Date().toISOString();
          localStorage.setItem(SESSION_START_KEY, started);
        }
        setSession({ isBureau: true, email: user.email ?? null, userId: user.id, connectedAt: started });
      } else {
        localStorage.removeItem(BUREAU_CACHE_KEY);
        localStorage.removeItem(SESSION_START_KEY);
        setSession(ANON);
      }
      setReady(true);
    };

    void client.auth.getSession().then(({ data }) => resolve(data.session?.user ?? null));

    const { data: sub } = client.auth.onAuthStateChange((_event, s) => {
      resolve(s?.user ?? null);
    });
    return () => {
      cancelled = true;
      sub.subscription.unsubscribe();
    };
  }, []);

  const sync = useOfflineSync({ isBureau: session.isBureau, enabled: ready });

  const signIn = useCallback(async (email: string, password: string) => {
    if (!supabase) return 'Supabase non configuré (mode démo).';
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) return error.message === 'Invalid login credentials' ? 'Identifiants incorrects.' : error.message;
    return null;
  }, []);

  const signInDemo = useCallback(() => {
    const started = new Date().toISOString();
    localStorage.setItem(DEMO_KEY, '1');
    localStorage.setItem(SESSION_START_KEY, started);
    setSession({ isBureau: true, email: 'bureau@jeune-sarba.ci', userId: 'demo-bureau', connectedAt: started });
  }, []);

  const signOut = useCallback(async () => {
    localStorage.removeItem(SESSION_START_KEY);
    if (isDemoMode) {
      localStorage.removeItem(DEMO_KEY);
      setSession(ANON);
      return;
    }
    await clearLocalPersonalData();
    localStorage.removeItem(BUREAU_CACHE_KEY);
    await supabase!.auth.signOut({ scope: 'local' });
    setSession(ANON);
  }, []);

  const resetDemo = useCallback(async () => {
    if (isDemoMode) await resetDemoData();
  }, []);

  const value = useMemo<AppContextValue>(
    () => ({ mode: isDemoMode ? 'demo' : 'supabase', session, ready, signIn, signInDemo, signOut, resetDemo, sync }),
    [session, ready, signIn, signInDemo, signOut, resetDemo, sync],
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp doit être utilisé dans <AppProvider>');
  return ctx;
}
