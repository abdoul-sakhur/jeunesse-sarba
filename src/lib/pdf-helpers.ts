import { slugify } from './format';
import type { LocalMember } from './types';

/** Helpers légers (sans jsPDF) utilisables dans l'aperçu sans alourdir le bundle. */
export const ALL_QUARTIERS = '__all__';

export function quartierLabel(q: string): string {
  return q === ALL_QUARTIERS ? 'Tous les quartiers' : q;
}

export function pdfFileName(quartier: string, date = new Date()): string {
  return `emargement-${slugify(quartierLabel(quartier))}-${date.toISOString().slice(0, 10)}.pdf`;
}

/** Tri : quartier puis nom/prénoms. */
export function sortForExport(members: LocalMember[]): LocalMember[] {
  return [...members].sort(
    (a, b) =>
      a.quartier.localeCompare(b.quartier, 'fr') ||
      a.nom.localeCompare(b.nom, 'fr') ||
      a.prenoms.localeCompare(b.prenoms, 'fr'),
  );
}
