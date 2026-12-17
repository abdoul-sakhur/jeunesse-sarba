import Dexie, { type Table } from 'dexie';
import type { LocalMember, OutboxItem } from './types';

export interface DismissedPair {
  key: string;
  at: string;
}

export interface MetaEntry {
  key: string;
  value: unknown;
}

/**
 * Base IndexedDB locale :
 *  - members   : cache local des fiches (source de vérité de l'UI, y compris hors-ligne)
 *  - outbox    : file d'attente FIFO des opérations à synchroniser avec Supabase
 *  - dismissed : paires marquées « pas un doublon »
 *  - meta      : paramètres divers (seed démo, etc.)
 */
class SarbaDB extends Dexie {
  members!: Table<LocalMember, string>;
  outbox!: Table<OutboxItem, number>;
  dismissed!: Table<DismissedPair, string>;
  meta!: Table<MetaEntry, string>;

  constructor() {
    super('jeune-sarba');
    this.version(1).stores({
      members: 'id, member_code, quartier, role_association, sync_status, created_at',
      outbox: '++seq, member_id, op, created_at',
      dismissed: 'key',
      meta: 'key',
    });
  }
}

export const db = new SarbaDB();
