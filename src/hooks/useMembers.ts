'use client';

import { useMemo } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '@/lib/db';
import { detectDuplicates } from '@/lib/duplicates';
import type { DuplicatePair, LocalMember } from '@/lib/types';

const EMPTY: LocalMember[] = [];

/** Liste réactive des membres (IndexedDB = source de vérité de l'UI, y compris hors-ligne). */
export function useMembers(): { members: LocalMember[]; loading: boolean } {
  const members = useLiveQuery(() => db.members.toArray(), []);
  return { members: members ?? EMPTY, loading: members === undefined };
}

export function useMember(id: string | null): LocalMember | undefined {
  return useLiveQuery(() => (id ? db.members.get(id) : undefined), [id]);
}

/** Doublons potentiels (réservé au bureau : nécessite les données non masquées). */
export function useDuplicates(members: LocalMember[], enabled: boolean): DuplicatePair[] {
  const dismissed = useLiveQuery(() => db.dismissed.toArray(), [], []);
  return useMemo(() => {
    if (!enabled) return [];
    return detectDuplicates(members, new Set(dismissed.map((d) => d.key)));
  }, [members, dismissed, enabled]);
}
