export type Role = 'Président' | 'Secrétaire' | 'Trésorier' | 'Porte-parole' | 'Membre';
export type BureauRole = Exclude<Role, 'Membre'>;
export type CotisationStatus = 'paye' | 'en_retard' | 'non_active';
export type EnrollmentSource = 'bureau' | 'qr_link';
export type SyncStatus = 'synced' | 'pending';

/** Ligne de la table `members` (miroir du schéma PostgreSQL). */
export interface Member {
  id: string;
  member_code: string;
  nom: string;
  prenoms: string;
  telephone: string;
  quartier: string;
  profession: string;
  photo_url: string | null;
  date_adhesion: string; // YYYY-MM-DD
  role_association: Role;
  is_bureau: boolean;
  cotisation_status: CotisationStatus;
  artci_consent: boolean;
  artci_consent_date: string | null;
  enrolled_by: string | null;
  enrollment_source: EnrollmentSource;
  sync_status: SyncStatus;
  created_at: string;
}

/** Enregistrement IndexedDB (cache local + données hors-ligne). */
export interface LocalMember extends Member {
  /** Photo compressée (data URL) en attente d'upload vers Supabase Storage. */
  photo_data?: string | null;
  /** true si la fiche provient de l'annuaire public masqué. */
  masked?: boolean;
  /** Pour les fiches masquées : la fiche possède-t-elle une photo ? */
  has_photo?: boolean;
}

export type OutboxOp = 'insert' | 'update' | 'delete';

/** File d'attente de synchronisation (traitée en FIFO). */
export interface OutboxItem {
  seq?: number;
  op: OutboxOp;
  member_id: string;
  payload?: Partial<LocalMember>;
  created_at: string;
  attempts: number;
  last_error?: string | null;
  failed?: 0 | 1;
}

/** Données saisies dans le formulaire d'inscription. */
export interface MemberInput {
  nom: string;
  prenoms: string;
  telephone: string;
  quartier: string;
  profession?: string;
  date_adhesion: string;
  role_association: Role;
  photo_data?: string | null;
  artci_consent?: boolean;
}

export type DuplicateReason = 'telephone' | 'nom';

export interface DuplicatePair {
  key: string;
  a: LocalMember;
  b: LocalMember;
  reasons: DuplicateReason[];
  /** Similarité des noms (0..1). */
  score: number;
}
