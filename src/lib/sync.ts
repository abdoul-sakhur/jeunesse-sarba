import { db } from './db';
import { supabase, PHOTO_BUCKET } from './supabase';
import { dataUrlToBlob } from './image';
import type { LocalMember, OutboxItem } from './types';

const MAX_ATTEMPTS = 5;

const INSERTABLE = [
  'id', 'nom', 'prenoms', 'telephone', 'quartier', 'profession', 'photo_url', 'date_adhesion',
  'cotisation_status', 'artci_consent', 'artci_consent_date', 'enrolled_by', 'enrollment_source', 'created_at',
] as const;

const UPDATABLE = [
  'nom', 'prenoms', 'telephone', 'quartier', 'profession', 'photo_url', 'date_adhesion',
  'role_association', 'cotisation_status',
] as const;

type Row = Record<string, unknown>;

function pick(obj: Row, keys: readonly string[]): Row {
  const out: Row = {};
  for (const k of keys) if (obj[k] !== undefined) out[k] = obj[k];
  return out;
}

export function errorMessage(err: unknown): string {
  if (err instanceof Error) return err.message;
  if (err && typeof err === 'object' && 'message' in err) return String((err as { message: unknown }).message);
  return String(err);
}

export function isNetworkError(err: unknown): boolean {
  if (typeof navigator !== 'undefined' && !navigator.onLine) return true;
  return /failed to fetch|networkerror|network request failed|load failed|fetch failed|timeout/i.test(errorMessage(err));
}

function isPkConflict(err: { code?: string; message?: string }): boolean {
  return err.code === '23505' && /members_pkey/.test(err.message ?? '');
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/* -------------------------------------------------------------------------- */
/*  PUSH : traitement FIFO de la file d'attente                                */
/* -------------------------------------------------------------------------- */

export interface PushResult {
  pushed: number;
  errors: string[];
  networkError: boolean;
}

export async function pushOutbox({ isBureau }: { isBureau: boolean }): Promise<PushResult> {
  const items = (await db.outbox.orderBy('seq').toArray()).filter((i) => i.failed !== 1);
  const errors: string[] = [];
  let pushed = 0;
  if (!items.length) return { pushed, errors, networkError: false };

  // En démo, petite latence pour visualiser l'état « Synchronisation… »
  if (!supabase) await sleep(600);

  for (const item of items) {
    try {
      if (supabase) await pushRemote(item, isBureau);
      else await pushDemo(item);

      await db.outbox.delete(item.seq!);
      const remaining = await db.outbox.where('member_id').equals(item.member_id).count();
      if (remaining === 0) await db.members.update(item.member_id, { sync_status: 'synced' });
      pushed++;
    } catch (err) {
      if (isNetworkError(err)) return { pushed, errors, networkError: true };
      const attempts = item.attempts + 1;
      const message = errorMessage(err);
      await db.outbox.update(item.seq!, {
        attempts,
        last_error: message,
        failed: attempts >= MAX_ATTEMPTS ? 1 : 0,
      });
      errors.push(message);
      break; // on préserve l'ordre (ex. révocation avant nouvelle assignation de poste)
    }
  }
  return { pushed, errors, networkError: false };
}

/** Mode démo : on simule le serveur (la photo locale devient la photo « en ligne »). */
async function pushDemo(item: OutboxItem): Promise<void> {
  if (item.op === 'delete') return;
  const m = await db.members.get(item.member_id);
  if (m?.photo_data) await db.members.update(m.id, { photo_url: m.photo_data, photo_data: null });
}

async function uploadPhoto(memberId: string, dataUrl: string): Promise<string> {
  const client = supabase!;
  const blob = dataUrlToBlob(dataUrl);
  const path = `members/${memberId}-${Date.now()}.jpg`;
  const { error } = await client.storage
    .from(PHOTO_BUCKET)
    .upload(path, blob, { contentType: blob.type || 'image/jpeg', upsert: false, cacheControl: '31536000' });
  if (error) throw error;
  return client.storage.from(PHOTO_BUCKET).getPublicUrl(path).data.publicUrl;
}

async function pushRemote(item: OutboxItem, isBureau: boolean): Promise<void> {
  const client = supabase!;

  if (item.op === 'insert') {
    const m = await db.members.get(item.member_id);
    if (!m) return; // supprimée localement entre-temps
    let photo_url = m.photo_url;
    if (m.photo_data) {
      photo_url = await uploadPhoto(m.id, m.photo_data);
      await db.members.update(m.id, { photo_url, photo_data: null });
    }
    const row = pick({ ...m, photo_url } as unknown as Row, INSERTABLE);
    // Le poste éventuel est appliqué par une opération 'update' ultérieure (ordre garanti)
    row.role_association = 'Membre';

    if (isBureau) {
      const { data, error } = await client.from('members').insert(row).select('member_code').single();
      if (error) {
        if (isPkConflict(error)) return; // déjà synchronisée (retry après coupure)
        throw error;
      }
      if (data?.member_code) await db.members.update(m.id, { member_code: data.member_code as string });
    } else {
      // Auto-inscription : aucune lecture autorisée par RLS => insert sans RETURNING
      const { error } = await client.from('members').insert(row);
      if (error && !isPkConflict(error)) throw error;
    }
    return;
  }

  if (item.op === 'update') {
    const changes: Row = { ...(item.payload ?? {}) };
    if (typeof changes.photo_data === 'string') {
      const url = await uploadPhoto(item.member_id, changes.photo_data);
      changes.photo_url = url;
      await db.members.update(item.member_id, { photo_url: url, photo_data: null });
    }
    const allowed = pick(changes, UPDATABLE);
    if (!Object.keys(allowed).length) return;
    const { error } = await client.from('members').update(allowed).eq('id', item.member_id);
    if (error) throw error;
    return;
  }

  if (item.op === 'delete') {
    const { error } = await client.from('members').delete().eq('id', item.member_id);
    if (error) throw error;
  }
}

/* -------------------------------------------------------------------------- */
/*  PULL : rafraîchissement du cache local                                     */
/* -------------------------------------------------------------------------- */

async function fetchAll(table: string): Promise<Row[]> {
  const pageSize = 1000;
  const out: Row[] = [];
  for (let from = 0; ; from += pageSize) {
    const { data, error } = await supabase!
      .from(table)
      .select('*')
      .order('created_at', { ascending: false })
      .range(from, from + pageSize - 1);
    if (error) throw error;
    out.push(...((data ?? []) as Row[]));
    if (!data || data.length < pageSize) break;
  }
  return out;
}

function fromServerRow(r: Row): LocalMember {
  const { phone_key: _pk, updated_at: _ua, ...rest } = r;
  return { ...(rest as unknown as LocalMember), sync_status: 'synced', masked: false, photo_data: null };
}

function fromDirectoryRow(r: Row): LocalMember {
  return {
    id: r.id as string,
    member_code: r.member_code as string,
    nom: r.nom as string,
    prenoms: r.prenoms as string,
    telephone: '',
    quartier: r.quartier as string,
    profession: '',
    photo_url: (r.photo_url as string | null) ?? null,
    date_adhesion: r.date_adhesion as string,
    role_association: r.role_association as LocalMember['role_association'],
    is_bureau: Boolean(r.is_bureau),
    cotisation_status: 'non_active',
    artci_consent: Boolean(r.artci_consent),
    artci_consent_date: null,
    enrolled_by: null,
    enrollment_source: r.enrollment_source as LocalMember['enrollment_source'],
    sync_status: 'synced',
    created_at: r.created_at as string,
    masked: true,
    has_photo: Boolean(r.has_photo),
  };
}

/**
 * Bureau : table `members` complète (RLS).
 * Public : vue masquée `members_directory` (aucune donnée de contact).
 * Les fiches ayant des opérations en attente ne sont jamais écrasées.
 */
export async function pullRemote({ isBureau }: { isBureau: boolean }): Promise<void> {
  if (!supabase) return;
  const rows = isBureau
    ? (await fetchAll('members')).map(fromServerRow)
    : (await fetchAll('members_directory')).map(fromDirectoryRow);

  await db.transaction('rw', db.members, db.outbox, async () => {
    const pendingIds = new Set((await db.outbox.toArray()).map((i) => i.member_id));
    await db.members.filter((m) => !pendingIds.has(m.id)).delete();
    await db.members.bulkPut(rows.filter((r) => !pendingIds.has(r.id)));
  });
}

/** À la déconnexion : purge des données personnelles en cache (appareils partagés). */
export async function clearLocalPersonalData(): Promise<void> {
  await db.transaction('rw', db.members, db.outbox, async () => {
    const pendingIds = new Set((await db.outbox.toArray()).map((i) => i.member_id));
    await db.members.filter((m) => !pendingIds.has(m.id)).delete();
  });
}
