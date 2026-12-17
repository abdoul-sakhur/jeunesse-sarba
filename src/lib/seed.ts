import { db } from './db';
import { formatPhone, normalizeNom, normalizePrenoms } from './normalize';
import { todayISO } from './format';
import type { EnrollmentSource, LocalMember, Role } from './types';

type SeedRow = [nom: string, prenoms: string, tel: string, quartier: string, profession: string, role: Role, daysAgo: number, source: EnrollmentSource, photo: boolean];

/**
 * Jeu de données de démonstration — quartiers d'Abidjan / Bingerville.
 * Contient un doublon INTENTIONNEL (KOUASSI Aya Marie / KOUASI Aya-Marie, même téléphone)
 * et un doublon orthographique (DIABATÉ Ibrahim / DIABATE Ibrahima).
 * Les dates sont relatives à aujourd'hui pour que les KPIs « ce mois » restent pertinents.
 */
const ROWS: SeedRow[] = [
  ['KONAN', 'Yao Emmanuel', '0707451289', 'Bingerville - Santé', 'Enseignant', 'Président', 340, 'bureau', true],
  ['TRAORÉ', 'Mariam', '0505236741', 'Cocody', 'Juriste', 'Secrétaire', 338, 'bureau', true],
  ['KOUAMÉ', 'Adjoua Bernadette', '0102334455', 'Riviéra', 'Comptable', 'Trésorier', 335, 'bureau', true],
  ['BAMBA', 'Seydou', '0758901234', 'Yopougon', 'Journaliste', 'Porte-parole', 330, 'bureau', true],
  ['YAO', 'Kouadio Jean-Baptiste', '0748115522', 'Bingerville - Santé', 'Agriculteur', 'Membre', 300, 'bureau', true],
  ['COULIBALY', 'Fatoumata', '0566778899', 'Treichville', 'Commerçante', 'Membre', 280, 'bureau', false],
  ['DIABATÉ', 'Ibrahim', '0544210987', 'Abobo', 'Mécanicien', 'Membre', 260, 'bureau', true],
  ["N'GUESSAN", 'Ange Désiré', '0709876543', 'Yopougon', 'Électricien', 'Membre', 240, 'qr_link', false],
  ['OUATTARA', 'Aminata', '0153627180', 'Koumassi', 'Couturière', 'Membre', 220, 'bureau', true],
  ['KONÉ', 'Moussa', '0778563412', 'Abobo', 'Chauffeur VTC', 'Membre', 200, 'qr_link', false],
  ['KOFFI', 'Amenan Rachelle', '0587654321', 'Bingerville - Santé', 'Sage-femme', 'Membre', 185, 'bureau', true],
  ['ADOU', 'Serge Patrick', '0103040506', 'Plateau', 'Banquier', 'Membre', 170, 'qr_link', true],
  ['AKA', 'Esther Grâce', '0767452301', 'Cocody', 'Étudiante', 'Membre', 150, 'qr_link', true],
  ['TOURÉ', 'Awa', '0546372819', 'Port-Bouët', 'Restauratrice', 'Membre', 135, 'bureau', false],
  ['DJÉDJÉ', 'Hervé', '0712983465', 'Yopougon', 'Informaticien', 'Membre', 120, 'qr_link', true],
  ['SANOGO', 'Abdoulaye', '0174829301', 'Koumassi', 'Menuisier', 'Membre', 105, 'bureau', false],
  ['BLÉ', 'Christelle', '0598127634', 'Riviéra', 'Pharmacienne', 'Membre', 90, 'qr_link', true],
  ['GNAHORÉ', 'Lucien', '0723456781', 'Bingerville - Santé', 'Maçon', 'Membre', 80, 'bureau', false],
  ['ASSI', 'Jean-Marc', '0145678923', 'Marcory', 'Plombier', 'Membre', 70, 'bureau', true],
  ['KOUASSI', 'Aya Marie', '0707123456', 'Marcory', 'Infirmière', 'Membre', 60, 'bureau', true],
  ['DOSSO', 'Karidja', '0563829174', 'Treichville', 'Coiffeuse', 'Membre', 52, 'qr_link', false],
  ['AHOUA', 'Prisca', '0789012345', 'Cocody', 'Développeuse web', 'Membre', 45, 'qr_link', true],
  ['SORO', 'Daouda', '0156473829', 'Abobo', 'Vendeur', 'Membre', 38, 'bureau', false],
  ['EHUI', 'Paul-Henri', '0734561298', 'Port-Bouët', 'Douanier', 'Membre', 32, 'bureau', true],
  ['KOUADIO', 'Affoué Sandrine', '0578439201', 'Yopougon', 'Assistante de direction', 'Membre', 25, 'qr_link', true],
  ['FOFANA', 'Lassina', '0718293746', 'Bingerville - Santé', 'Électronicien', 'Membre', 18, 'bureau', true],
  ['ZADI', 'Marc', '0509182736', 'Anyama', 'Tailleur', 'Membre', 12, 'qr_link', false],
  ['DIABATE', 'Ibrahima', '0102938475', 'Abobo', 'Mécanicien auto', 'Membre', 10, 'qr_link', false],
  ["N'DRI", 'Akissi Pélagie', '0790817263', 'Riviéra', 'Esthéticienne', 'Membre', 8, 'qr_link', true],
  ['YAPI', 'Arnaud', '0127364554', 'Plateau', 'Avocat', 'Membre', 5, 'bureau', true],
  // >>> DOUBLON INTENTIONNEL (même numéro que KOUASSI Aya Marie, saisi avec indicatif)
  ['KOUASI', 'Aya-Marie', '+2250707123456', 'Marcory', 'Infirmière', 'Membre', 3, 'qr_link', false],
  ['BOGUI', 'Rodrigue', '0745362718', 'Bingerville - Santé', 'Gendarme', 'Membre', 1, 'qr_link', false],
];

const AVATAR_BG = ['#0FAE66', '#0A7746', '#3DBE80', '#085C37', '#6FCF9F', '#52665C'];

/** Avatar illustratif (SVG) pour simuler des photos de profil en démo. */
function demoAvatar(seed: number): string {
  const bg = AVATAR_BG[seed % AVATAR_BG.length];
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96"><rect width="96" height="96" fill="${bg}"/><circle cx="48" cy="38" r="17" fill="#FEFAE0" opacity="0.95"/><path d="M14 96c4-20 18-30 34-30s30 10 34 30z" fill="#FEFAE0" opacity="0.95"/></svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

export function buildDemoMembers(now = new Date()): LocalMember[] {
  const sorted = [...ROWS].sort((a, b) => b[6] - a[6]); // plus anciens d'abord => matricules croissants
  return sorted.map(([nom, prenoms, tel, quartier, profession, role, daysAgo, source, photo], i) => {
    const created = new Date(now.getTime() - daysAgo * 86400000);
    created.setHours(9 + (i % 8), (i * 7) % 60, 0, 0);
    const n = i + 1;
    return {
      id: `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`,
      member_code: `ASSO-${created.getFullYear()}-${String(n).padStart(4, '0')}`,
      nom: normalizeNom(nom),
      prenoms: normalizePrenoms(prenoms),
      telephone: formatPhone(tel),
      quartier,
      profession,
      photo_url: photo ? demoAvatar(i) : null,
      photo_data: null,
      date_adhesion: todayISO(created),
      role_association: role,
      is_bureau: role !== 'Membre',
      cotisation_status: 'non_active',
      artci_consent: true,
      artci_consent_date: created.toISOString(),
      enrolled_by: source === 'bureau' ? 'demo-bureau' : null,
      enrollment_source: source,
      sync_status: 'synced',
      created_at: created.toISOString(),
      masked: false,
    } satisfies LocalMember;
  });
}

/** Pré-remplit IndexedDB au premier lancement en mode démo (idempotent, sûr en StrictMode). */
export async function ensureDemoSeed(): Promise<void> {
  await db.transaction('rw', db.members, db.meta, async () => {
    const seeded = await db.meta.get('demo_seeded');
    if (seeded) return;
    if ((await db.members.count()) === 0) await db.members.bulkPut(buildDemoMembers());
    await db.meta.put({ key: 'demo_seeded', value: new Date().toISOString() });
  });
}

export async function resetDemoData(): Promise<void> {
  await db.transaction('rw', [db.members, db.outbox, db.dismissed, db.meta], async () => {
    await db.members.clear();
    await db.outbox.clear();
    await db.dismissed.clear();
    await db.members.bulkPut(buildDemoMembers());
    await db.meta.put({ key: 'demo_seeded', value: new Date().toISOString() });
  });
}
