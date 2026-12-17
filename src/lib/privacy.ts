import type { LocalMember } from './types';

/**
 * Masquage des données personnelles pour la Vue Publique (ARTCI).
 * Défense en profondeur : en mode Supabase, la vue `members_directory` masque déjà
 * les données côté serveur ; ce masquage s'applique aussi en mode démo.
 */
export function presentMember(m: LocalMember, isBureau: boolean): LocalMember {
  if (isBureau || m.masked) return m;
  const has_photo = Boolean(m.photo_url || m.photo_data);
  if (m.is_bureau) {
    // Titulaires des postes statutaires : identité publique, contacts masqués
    return { ...m, telephone: '', profession: '', masked: true, has_photo };
  }
  return {
    ...m,
    nom: `${m.nom.charAt(0)}•••`,
    prenoms: `${m.prenoms.charAt(0)}.`,
    telephone: '',
    profession: '',
    photo_url: null,
    photo_data: null,
    masked: true,
    has_photo,
  };
}
