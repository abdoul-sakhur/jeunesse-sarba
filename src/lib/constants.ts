import type { BureauRole, Role } from './types';

export const ASSOCIATION_NAME = 'UNION DES JEUNES SARBA';
export const ASSOCIATION_SHORT = 'UNION DES JEUNES SARBA';

export const QUARTIERS = [
  'Bingerville - Santé',
  'Riviéra',
  'Cocody',
  'Yopougon',
  'Marcory',
  'Plateau',
  'Koumassi',
  'Treichville',
  'Abobo',
  'Port-Bouët',
] as const;

export const ROLES: Role[] = ['Président', 'Secrétaire', 'Trésorier', 'Porte-parole', 'Membre'];
export const BUREAU_ROLES: BureauRole[] = ['Président', 'Secrétaire', 'Trésorier', 'Porte-parole'];

export const ROLE_TITLES: Record<Role, string> = {
  Président: 'Président(e)',
  Secrétaire: 'Secrétaire Général(e)',
  Trésorier: 'Trésorier(ère)',
  'Porte-parole': 'Porte-parole',
  Membre: 'Membre',
};

/** Nuances de vert forêt & vert feuille (charte du logo) pour les graphiques. */
export const CHART_GREENS = [
  '#165B29',
  '#5BA829',
  '#2E7D32',
  '#78C262',
  '#0D3B1A',
  '#A9DA9D',
  '#3F8F29',
  '#D4ECCE',
];

export const PHOTO_MAX_BYTES = 300 * 1024;
