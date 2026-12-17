import type { DuplicatePair, DuplicateReason, LocalMember } from './types';
import { phoneKey, stripAccents } from './normalize';

/** Distance de Levenshtein (2 lignes, O(n*m) temps, O(m) mémoire). */
export function levenshtein(a: string, b: string): number {
  if (a === b) return 0;
  if (!a.length) return b.length;
  if (!b.length) return a.length;
  let prev = new Array<number>(b.length + 1);
  let curr = new Array<number>(b.length + 1);
  for (let j = 0; j <= b.length; j++) prev[j] = j;
  for (let i = 1; i <= a.length; i++) {
    curr[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const cost = a.charCodeAt(i - 1) === b.charCodeAt(j - 1) ? 0 : 1;
      curr[j] = Math.min(prev[j] + 1, curr[j - 1] + 1, prev[j - 1] + cost);
    }
    [prev, curr] = [curr, prev];
  }
  return prev[b.length];
}

export function similarity(a: string, b: string): number {
  if (!a || !b) return 0;
  return 1 - levenshtein(a, b) / Math.max(a.length, b.length);
}

/** Nom + prénoms normalisés : minuscules, sans accents, tokens triés (ordre indifférent). */
export function nameKey(m: { nom: string; prenoms: string }): string {
  return stripAccents(`${m.nom} ${m.prenoms}`.toLowerCase())
    .replace(/[^a-z\s]/g, ' ')
    .split(/\s+/)
    .filter(Boolean)
    .sort()
    .join(' ');
}

/** Clé phonétique simplifiée adaptée aux noms ivoiriens francophones. */
export function phoneticKey(key: string): string {
  return key
    .split(' ')
    .map((t) =>
      t
        .replace(/ph/g, 'f')
        .replace(/qu/g, 'k')
        .replace(/c(?=[eiy])/g, 's')
        .replace(/c/g, 'k')
        .replace(/y/g, 'i')
        .replace(/ou/g, 'u')
        .replace(/z/g, 's')
        .replace(/h/g, '')
        .replace(/(.)\1+/g, '$1')
        .replace(/e$/, ''),
    )
    .join(' ');
}

export function pairKey(idA: string, idB: string): string {
  return idA < idB ? `${idA}|${idB}` : `${idB}|${idA}`;
}

const NAME_THRESHOLD = 0.85;

/**
 * Détection des doublons :
 *  1. Téléphones identiques (après suppression des espaces et de +225) — via index Map O(n)
 *  2. Similitude orthographique (Levenshtein) ou phonétique sur Nom + Prénoms
 */
export function detectDuplicates(members: LocalMember[], dismissed: Set<string> = new Set()): DuplicatePair[] {
  const prepared = members
    .filter((m) => !m.masked)
    .map((m) => {
      const name = nameKey(m);
      return { m, phone: phoneKey(m.telephone), name, phon: phoneticKey(name) };
    });

  const pairs = new Map<string, DuplicatePair>();
  const add = (a: LocalMember, b: LocalMember, reason: DuplicateReason, score: number) => {
    const key = pairKey(a.id, b.id);
    if (dismissed.has(key)) return;
    const existing = pairs.get(key);
    if (existing) {
      if (!existing.reasons.includes(reason)) existing.reasons.push(reason);
      existing.score = Math.max(existing.score, score);
    } else {
      const [first, second] = a.created_at <= b.created_at ? [a, b] : [b, a];
      pairs.set(key, { key, a: first, b: second, reasons: [reason], score });
    }
  };

  // 1. Téléphones identiques
  const byPhone = new Map<string, typeof prepared>();
  for (const p of prepared) {
    if (p.phone.length < 8) continue;
    const list = byPhone.get(p.phone) ?? [];
    list.push(p);
    byPhone.set(p.phone, list);
  }
  byPhone.forEach((list) => {
    for (let i = 0; i < list.length; i++)
      for (let j = i + 1; j < list.length; j++)
        add(list[i].m, list[j].m, 'telephone', Math.max(similarity(list[i].name, list[j].name), similarity(list[i].phon, list[j].phon)));
  });

  // 2. Noms similaires (pré-filtre sur la longueur pour limiter le coût O(n²))
  for (let i = 0; i < prepared.length; i++) {
    const A = prepared[i];
    if (A.name.length < 4) continue;
    for (let j = i + 1; j < prepared.length; j++) {
      const B = prepared[j];
      const maxLen = Math.max(A.name.length, B.name.length);
      if (Math.abs(A.name.length - B.name.length) > maxLen * (1 - NAME_THRESHOLD) + 1) continue;
      const score = A.phon === B.phon ? 1 : Math.max(similarity(A.name, B.name), similarity(A.phon, B.phon));
      if (score >= NAME_THRESHOLD) add(A.m, B.m, 'nom', score);
    }
  }

  return Array.from(pairs.values()).sort((x, y) => {
    const wx = x.reasons.length * 10 + (x.reasons.includes('telephone') ? 5 : 0) + x.score;
    const wy = y.reasons.length * 10 + (y.reasons.includes('telephone') ? 5 : 0) + y.score;
    return wy - wx;
  });
}

/** Score de complétude d'une fiche (utilisé pour choisir la fiche conservée lors d'une fusion). */
export function completenessScore(m: LocalMember): number {
  let s = 0;
  if (m.photo_url || m.photo_data) s += 3;
  if (m.artci_consent) s += 2;
  if (m.profession) s += 1;
  if (m.quartier) s += 1;
  if (m.telephone) s += 1;
  if (m.role_association !== 'Membre') s += 2;
  if (m.sync_status === 'synced') s += 1;
  if (m.enrollment_source === 'bureau') s += 0.5;
  return s;
}

export function pickKeeper(a: LocalMember, b: LocalMember): LocalMember {
  const sa = completenessScore(a);
  const sb = completenessScore(b);
  if (sa !== sb) return sa > sb ? a : b;
  return a.created_at <= b.created_at ? a : b;
}
