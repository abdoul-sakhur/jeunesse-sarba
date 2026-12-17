import { db } from './db';
import { isDemoMode } from './supabase';
import { formatPhone, normalizeNom, normalizePrenoms, collapseSpaces } from './normalize';
import { pairKey } from './duplicates';
import type { BureauRole, LocalMember, MemberInput, OutboxItem } from './types';

function nowIso(): string {
  return new Date().toISOString();
}

/** UUID v4 (crypto.randomUUID n'existe qu'en contexte sécurisé HTTPS/localhost). */
export function uuid(): string {
  const c: Crypto | undefined = typeof globalThis !== 'undefined' ? globalThis.crypto : undefined;
  if (c && typeof c.randomUUID === 'function') return c.randomUUID();
  const b = new Uint8Array(16);
  if (c && typeof c.getRandomValues === 'function') {
    c.getRandomValues(b);
  } else {
    for (let i = 0; i < 16; i++) b[i] = Math.floor(Math.random() * 256);
  }
  b[6] = (b[6] & 0x0f) | 0x40;
  b[8] = (b[8] & 0x3f) | 0x80;
  const h = Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('');
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}

async function nextLocalCode(): Promise<string> {
  const year = new Date().getFullYear();
  let max = 0;
  await db.members.each((m) => {
    const match = /^ASSO-\d{4}-(\d+)$/.exec(m.member_code);
    if (match) max = Math.max(max, parseInt(match[1], 10));
  });
  return `ASSO-${year}-${String(max + 1).padStart(4, '0')}`;
}

function outboxEntry(op: OutboxItem['op'], member_id: string, payload?: Partial<LocalMember>): OutboxItem {
  return { op, member_id, payload, created_at: nowIso(), attempts: 0, last_error: null, failed: 0 };
}

/** Normalise les champs modifiables présents dans `changes`. */
function normalizeChanges(changes: Partial<LocalMember>): Partial<LocalMember> {
  const out: Partial<LocalMember> = { ...changes };
  if (changes.nom !== undefined) out.nom = normalizeNom(changes.nom);
  if (changes.prenoms !== undefined) out.prenoms = normalizePrenoms(changes.prenoms);
  if (changes.telephone !== undefined) out.telephone = formatPhone(changes.telephone);
  if (changes.quartier !== undefined) out.quartier = collapseSpaces(changes.quartier);
  if (changes.profession !== undefined) out.profession = collapseSpaces(changes.profession);
  if (changes.role_association !== undefined) out.is_bureau = changes.role_association !== 'Membre';
  return out;
}

export interface ActorContext {
  isBureau: boolean;
  userId: string | null;
}

/**
 * Création d'une fiche : écrite immédiatement dans IndexedDB (statut 'pending')
 * puis placée dans la file d'attente de synchronisation.
 */
export async function createMember(input: MemberInput, ctx: ActorContext): Promise<LocalMember> {
  const id = uuid();
  const ts = nowIso();
  const member: LocalMember = {
    id,
    member_code: isDemoMode ? await nextLocalCode() : `TMP-${id.slice(0, 8).toUpperCase()}`,
    nom: normalizeNom(input.nom),
    prenoms: normalizePrenoms(input.prenoms),
    telephone: formatPhone(input.telephone),
    quartier: collapseSpaces(input.quartier),
    profession: collapseSpaces(input.profession ?? '') || 'Non renseigné',
    photo_url: null,
    photo_data: input.photo_data ?? null,
    date_adhesion: input.date_adhesion,
    role_association: 'Membre',
    is_bureau: false,
    cotisation_status: 'non_active',
    artci_consent: true,
    artci_consent_date: ts,
    enrolled_by: ctx.isBureau ? ctx.userId : null,
    enrollment_source: ctx.isBureau ? 'bureau' : 'qr_link',
    sync_status: 'pending',
    created_at: ts,
    masked: false,
  };

  await db.transaction('rw', db.members, db.outbox, async () => {
    await db.members.add(member);
    await db.outbox.add(outboxEntry('insert', id));
  });

  if (ctx.isBureau && input.role_association !== 'Membre') {
    await assignRole(id, input.role_association);
    return { ...member, role_association: input.role_association, is_bureau: true };
  }
  return member;
}

export async function updateMember(id: string, changes: Partial<LocalMember>): Promise<void> {
  const normalized = normalizeChanges(changes);
  await db.transaction('rw', db.members, db.outbox, async () => {
    await db.members.update(id, { ...normalized, sync_status: 'pending' });
    const payload: Partial<LocalMember> = { ...normalized };
    delete payload.is_bureau;
    await db.outbox.add(outboxEntry('update', id, payload));
  });
}

export async function deleteMember(id: string): Promise<void> {
  await db.transaction('rw', db.members, db.outbox, async () => {
    const queued = await db.outbox.where('member_id').equals(id).toArray();
    const neverSynced = queued.some((q) => q.op === 'insert');
    await db.members.delete(id);
    await db.outbox.where('member_id').equals(id).delete();
    // Si la fiche n'a jamais atteint le serveur, inutile d'envoyer une suppression
    if (!neverSynced) await db.outbox.add(outboxEntry('delete', id));
  });
}

/**
 * Assigne un poste statutaire. L'ancien titulaire est d'abord rétrogradé « Membre »
 * (respect de l'index unique PostgreSQL : un seul titulaire par poste).
 */
export async function assignRole(memberId: string, role: BureauRole): Promise<void> {
  const holders = await db.members.where('role_association').equals(role).toArray();
  for (const h of holders) if (h.id !== memberId) await updateMember(h.id, { role_association: 'Membre' });
  await updateMember(memberId, { role_association: role });
}

export async function revokeRole(memberId: string): Promise<void> {
  await updateMember(memberId, { role_association: 'Membre' });
}

/**
 * Fusion de doublons : la fiche `keepId` est conservée et complétée avec les
 * informations manquantes de `dropId`, qui est ensuite supprimée.
 */
export async function mergeMembers(keepId: string, dropId: string): Promise<void> {
  const [keep, drop] = await Promise.all([db.members.get(keepId), db.members.get(dropId)]);
  if (!keep || !drop) throw new Error('Fiche introuvable.');

  const changes: Partial<LocalMember> = {};
  if (!keep.photo_url && !keep.photo_data) {
    if (drop.photo_data) changes.photo_data = drop.photo_data;
    else if (drop.photo_url) changes.photo_url = drop.photo_url;
  }
  if (!keep.profession && drop.profession) changes.profession = drop.profession;
  if (!keep.quartier && drop.quartier) changes.quartier = drop.quartier;
  if (drop.date_adhesion && drop.date_adhesion < keep.date_adhesion) changes.date_adhesion = drop.date_adhesion;
  const roleToTransfer =
    keep.role_association === 'Membre' && drop.role_association !== 'Membre' ? drop.role_association : null;

  await deleteMember(dropId); // libère d'abord un éventuel poste
  if (Object.keys(changes).length) await updateMember(keepId, changes);
  if (roleToTransfer) await updateMember(keepId, { role_association: roleToTransfer });
  await db.dismissed.delete(pairKey(keepId, dropId));
}

export async function dismissPair(key: string): Promise<void> {
  await db.dismissed.put({ key, at: nowIso() });
}

/** Réessaie les opérations bloquées (après correction côté serveur). */
export async function retryFailed(): Promise<void> {
  await db.outbox.toCollection().modify({ failed: 0, attempts: 0 });
}
