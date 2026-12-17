'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '@/lib/db';
import { pullRemote, pushOutbox } from '@/lib/sync';

const FORCE_OFFLINE_KEY = 'jeune-sarba:force-offline';

export interface OfflineSyncState {
  /** Réseau disponible ET mode hors-ligne forcé désactivé. */
  online: boolean;
  browserOnline: boolean;
  forcedOffline: boolean;
  setForcedOffline: (v: boolean) => void;
  syncing: boolean;
  pendingCount: number;
  failedCount: number;
  lastSync: string | null;
  lastError: string | null;
  syncNow: () => Promise<void>;
}

/**
 * Gestionnaire de synchronisation hors-ligne :
 *  - écoute les évènements online/offline du navigateur
 *  - pousse la file d'attente IndexedDB (FIFO) vers Supabase dès le retour du réseau
 *  - rafraîchit ensuite le cache local (pull)
 *  - réessaie automatiquement toutes les 30 s tant qu'il reste des éléments en attente
 */
export function useOfflineSync({ isBureau, enabled }: { isBureau: boolean; enabled: boolean }): OfflineSyncState {
  const [browserOnline, setBrowserOnline] = useState(true);
  const [forcedOffline, setForcedOfflineState] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [lastSync, setLastSync] = useState<string | null>(null);
  const [lastError, setLastError] = useState<string | null>(null);
  const running = useRef(false);

  const online = browserOnline && !forcedOffline;
  const onlineRef = useRef(online);
  onlineRef.current = online;

  const counts = useLiveQuery(
    async () => {
      const items = await db.outbox.toArray();
      const failed = items.filter((i) => i.failed === 1).length;
      return { pending: items.length - failed, failed };
    },
    [],
    { pending: 0, failed: 0 },
  );

  useEffect(() => {
    setBrowserOnline(navigator.onLine);
    setForcedOfflineState(localStorage.getItem(FORCE_OFFLINE_KEY) === '1');
    const on = () => setBrowserOnline(true);
    const off = () => setBrowserOnline(false);
    window.addEventListener('online', on);
    window.addEventListener('offline', off);
    return () => {
      window.removeEventListener('online', on);
      window.removeEventListener('offline', off);
    };
  }, []);

  const setForcedOffline = useCallback((v: boolean) => {
    setForcedOfflineState(v);
    if (v) localStorage.setItem(FORCE_OFFLINE_KEY, '1');
    else localStorage.removeItem(FORCE_OFFLINE_KEY);
  }, []);

  const syncNow = useCallback(async () => {
    if (!enabled || running.current || !onlineRef.current) return;
    running.current = true;
    setSyncing(true);
    setLastError(null);
    try {
      const res = await pushOutbox({ isBureau });
      if (res.networkError) {
        setLastError('Réseau instable : nouvelle tentative automatique.');
        return;
      }
      await pullRemote({ isBureau });
      setLastSync(new Date().toISOString());
      if (res.errors.length) setLastError(res.errors[0]);
    } catch (e) {
      setLastError(e instanceof Error ? e.message : String((e as { message?: string })?.message ?? e));
    } finally {
      running.current = false;
      setSyncing(false);
    }
  }, [enabled, isBureau]);

  // Synchronisation initiale, au retour du réseau et au changement de session
  useEffect(() => {
    if (enabled && online) void syncNow();
  }, [enabled, online, syncNow]);

  // Synchronisation automatique dès qu'un élément entre dans la file d'attente
  useEffect(() => {
    if (!enabled || !online || counts.pending === 0) return;
    const t = setTimeout(() => void syncNow(), 1200);
    const iv = setInterval(() => void syncNow(), 30000);
    return () => {
      clearTimeout(t);
      clearInterval(iv);
    };
  }, [enabled, online, counts.pending, syncNow]);

  return {
    online,
    browserOnline,
    forcedOffline,
    setForcedOffline,
    syncing,
    pendingCount: counts.pending,
    failedCount: counts.failed,
    lastSync,
    lastError,
    syncNow,
  };
}
