/** Supprime les accents (é -> e). */
export function stripAccents(s: string): string {
  return s.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
}

export function collapseSpaces(s: string): string {
  return (s ?? '').trim().replace(/\s+/g, ' ');
}

/** NOM en MAJUSCULES. */
export function normalizeNom(s: string): string {
  return collapseSpaces(s).toLocaleUpperCase('fr-FR');
}

/** Prénoms en Capitalized (gère tirets et apostrophes : Jean-Baptiste, N'Dri). */
export function normalizePrenoms(s: string): string {
  return collapseSpaces(s)
    .toLocaleLowerCase('fr-FR')
    .replace(/(^|[\s\-'’])(\p{L})/gu, (_m, sep: string, c: string) => sep + c.toLocaleUpperCase('fr-FR'));
}

/** Chiffres du numéro sans indicatif +225 / 00225. */
export function phoneDigits(input: string): string {
  let d = (input ?? '').replace(/\D/g, '');
  if (d.startsWith('00225')) d = d.slice(5);
  else if (d.startsWith('225') && d.length > 10) d = d.slice(3);
  return d;
}

/** Clé de comparaison pour la détection des doublons (10 derniers chiffres). */
export function phoneKey(input: string): string {
  return phoneDigits(input).slice(-10);
}

/** Format normalisé : +225 XX XX XX XX XX */
export function formatPhone(input: string): string {
  const d = phoneDigits(input).slice(0, 10);
  const groups = d.match(/.{1,2}/g) ?? [];
  return groups.length ? `+225 ${groups.join(' ')}` : '';
}

/** Valeur affichée dans le champ de saisie (sans le préfixe +225 affiché à côté). */
export function formatPhoneInput(input: string): string {
  const d = phoneDigits(input).slice(0, 10);
  return (d.match(/.{1,2}/g) ?? []).join(' ');
}

/** Numéros ivoiriens à 10 chiffres : mobiles 01/05/07, fixes 21/25/27. */
export function isValidPhone(input: string): boolean {
  return /^(01|05|07|21|25|27)\d{8}$/.test(phoneDigits(input));
}

export const MASKED_PHONE = '+225 •• •• •• •• ••';

/** Normalisation pour la recherche plein texte locale. */
export function searchable(s: string): string {
  return stripAccents((s ?? '').toLowerCase()).replace(/[^a-z0-9\s]/g, ' ').replace(/\s+/g, ' ').trim();
}
