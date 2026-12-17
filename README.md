# Association jeune-sarba — PWA offline-first

Application de recensement, de gestion des membres et d'administration du bureau exécutif,
conçue pour le terrain en Côte d'Ivoire (réseau intermittent, data mobile limitée).

**Stack :** Next.js 14 (App Router) · TypeScript · Tailwind CSS · Lucide · Supabase (Postgres, Auth, Storage, RLS)
· Dexie.js (IndexedDB) · Workbox (`@ducanh2912/next-pwa`) · qrcode.react · jsPDF + jspdf-autotable.

---

## 1. Démarrage rapide (mode démonstration, sans Supabase)

```bash
npm install
npm run dev          # http://localhost:3000
```

Sans `.env.local`, l'application démarre en **mode démo** :

- 32 membres réalistes (Abidjan / Bingerville) chargés dans IndexedDB ;
- **doublon intentionnel** : `KOUASSI Aya Marie` / `KOUASI Aya-Marie` (même téléphone `+225 07 07 12 34 56`) ;
- doublon orthographique : `DIABATÉ Ibrahim` / `DIABATE Ibrahima` ;
- connexion bureau simulée : `/connexion` → « Entrer en tant que membre du bureau (démo) » ;
- synchronisation simulée : en-tête → indicateur réseau → **« Simuler le mode hors-ligne »** pour tester la file d'attente ;
- « Réinitialiser la démo » dans le menu de session.

> Le Service Worker n'est actif qu'en production : `npm run build && npm start` pour tester l'installation PWA et le hors-ligne réel.

## 2. Brancher Supabase

1. Créez un projet Supabase, puis dans **SQL Editor** exécutez :
   1. [`supabase/schema.sql`](supabase/schema.sql) : tables, index, triggers, RLS, vue publique masquée, RPC, bucket Storage ;
   2. [`supabase/seed.sql`](supabase/seed.sql) : jeu de démonstration (facultatif).
2. Créez le premier compte bureau dans **Authentication → Users**, puis :
   ```sql
   insert into public.bureau_users (user_id, member_id)
   select '<UUID_UTILISATEUR>', id from public.members where role_association = 'Président';
   ```
3. Copiez `.env.local.example` en `.env.local` et renseignez `NEXT_PUBLIC_SUPABASE_URL`,
   `NEXT_PUBLIC_SUPABASE_ANON_KEY` et `NEXT_PUBLIC_APP_URL` (URL encodée dans le QR code).

## 3. Architecture

```
src/
├─ app/
│  ├─ (app)/dashboard     Vue 1 : KPIs, donuts interactifs, derniers inscrits, alertes doublons, jauge
│  ├─ (app)/annuaire      Vue 2 : filtres, détection/fusion des doublons, fiche + carte membre QR
│  ├─ (app)/bureau        Vue 3 : organigramme des 4 postes, matrice RBAC/RLS
│  ├─ (app)/inscription   Vue 4 : kit terrain (QR, affiche A4, WhatsApp) + formulaire
│  ├─ (app)/export        Vue 5 : aperçu en direct + PDF d'émargement A4
│  ├─ inscrire/           Page publique cible du QR code (mobile-first)
│  ├─ connexion/          Authentification bureau
│  ├─ ~offline/           Repli du Service Worker
│  ├─ icons/[size]/       Icônes PNG de la PWA générées au build
│  └─ manifest.ts         Manifeste PWA
├─ hooks/useOfflineSync.ts  Gestionnaire réseau + synchronisation automatique
├─ hooks/useMembers.ts      Requêtes réactives IndexedDB (useLiveQuery) + doublons
├─ lib/db.ts                Schéma Dexie (members, outbox, dismissed, meta)
├─ lib/repository.ts        Créer / modifier / supprimer / fusionner / assigner un poste (local d'abord)
├─ lib/sync.ts              Push FIFO de la file d'attente → Supabase, pull du cache, upload photos
├─ lib/duplicates.ts        Levenshtein + clé phonétique + index téléphone
├─ lib/pdf.ts               Feuille d'émargement (jsPDF + autotable), chargé à la demande
└─ supabase/                schema.sql · seed.sql
```

### Flux hors-ligne

```
Formulaire → IndexedDB.members (sync_status = 'pending') + IndexedDB.outbox (FIFO)
          ↘ UI mise à jour instantanément (useLiveQuery)
Retour réseau (évènement online / 30 s / nouvel élément) → pushOutbox() → pullRemote()
```

- Les UUID sont générés côté client : une insertion rejouée après une coupure est idempotente (conflit de clé primaire ignoré).
- Le matricule `ASSO-AAAA-NNNN` est **toujours attribué par le serveur** (trigger + séquence) ; hors-ligne, la fiche affiche « Matricule en attente ».
- Les changements de poste passent par des opérations `update` ordonnées (révocation de l'ancien titulaire, puis assignation), ce qui respecte l'index unique « un titulaire par poste ».
- Une opération qui échoue 5 fois passe « en erreur » (visible dans l'indicateur réseau, bouton « Réessayer ») sans bloquer la suite.

### Sécurité & conformité ARTCI (loi n°2013-450)

| Mesure | Implémentation |
|---|---|
| Consentement obligatoire | `CHECK (artci_consent = true)` + horodatage `artci_consent_date` |
| Lecture réservée au bureau | RLS `members_bureau_select` via `is_bureau_user()` (table `bureau_users`) |
| Auto-inscription sans privilège | Politique INSERT `anon` + trigger forçant rôle `Membre`, source `qr_link` |
| Annuaire public masqué | Vue `members_directory` : ni téléphone, ni profession ; noms réduits à des initiales (sauf postes du bureau) |
| Vérification de doublon publique | RPC `phone_exists()` qui renvoie seulement un booléen |
| Journalisation minimale | `audit_log` : action, auteur, **noms des champs modifiés** uniquement (aucune copie de données) |
| Appareils partagés | Cache personnel IndexedDB purgé à la déconnexion |
| Photos | < 300 Ko, bucket `member-photos`, chemins UUID |

> **Photos :** le bucket est public en lecture (URL non devinables) pour garder un affichage hors-ligne simple.
> Pour un niveau de confidentialité supérieur, passez-le en `public = false` et servez les images via `createSignedUrl()`.

## 4. Scripts

| Commande | Rôle |
|---|---|
| `npm run dev` | Développement (SW désactivé) |
| `npm run build && npm start` | Production + Service Worker |
| `npm run typecheck` | Vérification TypeScript |
| `npm run lint` | ESLint |

## 5. Feuille de route V2

- Module cotisations (`cotisation_status` déjà présent en base, masqué dans l'UI V1).
- Scanner de QR intégré pour pointer les présences en réunion.
- Photos privées avec URL signées et mise en cache locale chiffrée.
