-- =============================================================================
--  Association jeune-sarba — Schéma Supabase / PostgreSQL
--  Tables, index de recherche, normalisation, matricules, RLS (conformité ARTCI)
--  À exécuter dans : Supabase Dashboard > SQL Editor (script idempotent)
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 0. Extensions
-- -----------------------------------------------------------------------------
create extension if not exists pgcrypto with schema extensions;
create extension if not exists pg_trgm  with schema extensions;
create extension if not exists unaccent with schema extensions;

-- -----------------------------------------------------------------------------
-- 1. Types énumérés
-- -----------------------------------------------------------------------------
do $$ begin
  create type public.role_association as enum ('Président', 'Secrétaire', 'Trésorier', 'Porte-parole', 'Membre');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.cotisation_status as enum ('paye', 'en_retard', 'non_active');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.enrollment_source as enum ('bureau', 'qr_link');
exception when duplicate_object then null; end $$;

-- -----------------------------------------------------------------------------
-- 2. Fonctions utilitaires (immutables, utilisables dans les index)
-- -----------------------------------------------------------------------------

-- unaccent() n'est pas IMMUTABLE : wrapper pour l'indexation
create or replace function public.f_unaccent(text)
returns text
language sql immutable parallel safe strict
set search_path = ''
as $$ select extensions.unaccent('extensions.unaccent'::regdictionary, $1) $$;

-- Normalise un numéro ivoirien vers le format "+225 XX XX XX XX XX"
create or replace function public.normalize_ci_phone(p text)
returns text
language plpgsql immutable
set search_path = ''
as $$
declare d text;
begin
  d := regexp_replace(coalesce(p, ''), '\D', '', 'g');
  if left(d, 5) = '00225' then
    d := substr(d, 6);
  elsif left(d, 3) = '225' and length(d) > 10 then
    d := substr(d, 4);
  end if;
  if length(d) <> 10 then
    raise exception 'Numéro de téléphone invalide (10 chiffres attendus) : %', p using errcode = '22023';
  end if;
  return '+225 ' || substr(d, 1, 2) || ' ' || substr(d, 3, 2) || ' ' || substr(d, 5, 2)
              || ' ' || substr(d, 7, 2) || ' ' || substr(d, 9, 2);
end $$;

-- Séquence des matricules ASSO-AAAA-NNNN
create sequence if not exists public.member_code_seq start 1;

-- -----------------------------------------------------------------------------
-- 3. Table members
-- -----------------------------------------------------------------------------
create table if not exists public.members (
  id                  uuid primary key default gen_random_uuid(),
  member_code         text not null unique,                       -- attribué par trigger
  nom                 text not null check (length(trim(nom)) > 0),
  prenoms             text not null check (length(trim(prenoms)) > 0),
  telephone           text not null,
  phone_key           text generated always as (right(regexp_replace(telephone, '\D', '', 'g'), 10)) stored,
  quartier            text not null check (length(trim(quartier)) > 0),
  profession          text not null check (length(trim(profession)) > 0),
  photo_url           text,
  date_adhesion       date not null default current_date,
  role_association    public.role_association not null default 'Membre',
  is_bureau           boolean generated always as (role_association <> 'Membre') stored,
  cotisation_status   public.cotisation_status not null default 'non_active',  -- module V2 (masqué UI V1)
  artci_consent       boolean not null check (artci_consent = true),           -- consentement obligatoire
  artci_consent_date  timestamptz not null default now(),
  enrolled_by         uuid references auth.users(id) on delete set null,
  enrollment_source   public.enrollment_source not null default 'qr_link',
  sync_status         text not null default 'synced' check (sync_status in ('synced', 'pending')),
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now()
);

comment on table  public.members is 'Membres recensés — données personnelles protégées (loi n°2013-450, ARTCI)';
comment on column public.members.sync_status is 'Toujours "synced" côté serveur ; "pending" n''existe que dans IndexedDB';
comment on column public.members.cotisation_status is 'Module cotisations prévu en V2 (désactivé dans l''UI V1)';

-- Un seul titulaire par poste statutaire du bureau
create unique index if not exists members_unique_bureau_post
  on public.members (role_association) where role_association <> 'Membre';

-- Index de recherche / détection de doublons
create index if not exists members_phone_key_idx   on public.members (phone_key);
create index if not exists members_quartier_idx    on public.members (quartier);
create index if not exists members_role_idx        on public.members (role_association);
create index if not exists members_created_at_idx  on public.members (created_at desc);
create index if not exists members_search_trgm_idx on public.members
  using gin (public.f_unaccent(lower(nom || ' ' || prenoms || ' ' || profession)) extensions.gin_trgm_ops);
create index if not exists members_name_trgm_idx on public.members
  using gin (public.f_unaccent(lower(nom || ' ' || prenoms)) extensions.gin_trgm_ops);

-- -----------------------------------------------------------------------------
-- 4. Comptes du bureau exécutif (liaison auth.users <-> members)
-- -----------------------------------------------------------------------------
create table if not exists public.bureau_users (
  user_id    uuid primary key references auth.users(id) on delete cascade,
  member_id  uuid references public.members(id) on delete set null,
  created_at timestamptz not null default now()
);

-- L'utilisateur courant est-il un membre du bureau authentifié ?
-- Mode compte unique : tout utilisateur authentifié via Supabase Auth a les droits bureau.
-- Les visiteurs non connectés (anon) restent limités à l'auto-inscription (ARTCI).
create or replace function public.is_bureau_user()
returns boolean
language sql stable security definer
set search_path = public
as $$
  select auth.uid() is not null;
$$;

revoke all on function public.is_bureau_user() from public;
grant execute on function public.is_bureau_user() to anon, authenticated;

-- -----------------------------------------------------------------------------
-- 5. Trigger de normalisation + matricule + verrouillage des champs sensibles
-- -----------------------------------------------------------------------------
create or replace function public.members_before_write()
returns trigger
language plpgsql
set search_path = public
as $$
declare
  v_api_call boolean := current_user in ('anon', 'authenticated');
  v_bureau   boolean := public.is_bureau_user();
begin
  -- Normalisation
  new.nom        := upper(regexp_replace(trim(new.nom), '\s+', ' ', 'g'));
  new.prenoms    := initcap(lower(regexp_replace(trim(new.prenoms), '\s+', ' ', 'g')));
  new.telephone  := public.normalize_ci_phone(new.telephone);
  new.quartier   := regexp_replace(trim(new.quartier), '\s+', ' ', 'g');
  new.profession := regexp_replace(trim(new.profession), '\s+', ' ', 'g');
  new.sync_status := 'synced';

  if tg_op = 'INSERT' then
    -- Le matricule est TOUJOURS attribué par le serveur (les codes TMP-xxx du hors-ligne sont ignorés)
    new.member_code := 'ASSO-' || to_char(now(), 'YYYY') || '-' || lpad(nextval('public.member_code_seq')::text, 4, '0');
    if new.artci_consent_date is null then new.artci_consent_date := now(); end if;

    if v_api_call and not v_bureau then
      -- Auto-inscription (QR / lien) : aucun privilège possible
      new.role_association  := 'Membre';
      new.enrollment_source := 'qr_link';
      new.enrolled_by       := null;
      new.cotisation_status := 'non_active';
      new.artci_consent_date := now();
    elsif v_api_call and v_bureau then
      new.enrollment_source := 'bureau';
      new.enrolled_by       := coalesce(new.enrolled_by, auth.uid());
    end if;
  else
    new.member_code        := old.member_code;         -- matricule immuable
    new.artci_consent      := old.artci_consent;
    new.artci_consent_date := old.artci_consent_date;
    new.enrolled_by        := old.enrolled_by;
    new.enrollment_source  := old.enrollment_source;
    new.created_at         := old.created_at;
    new.updated_at         := now();
  end if;

  return new;
end $$;

drop trigger if exists members_before_write on public.members;
create trigger members_before_write
  before insert or update on public.members
  for each row execute function public.members_before_write();

-- -----------------------------------------------------------------------------
-- 6. Journal d'audit (minimisation ARTCI : aucune donnée personnelle copiée)
-- -----------------------------------------------------------------------------
create table if not exists public.audit_log (
  id             bigint generated always as identity primary key,
  member_id      uuid,
  member_code    text,
  action         text not null,
  changed_fields text[],
  actor          uuid,
  changed_at     timestamptz not null default now()
);

create or replace function public.members_audit()
returns trigger
language plpgsql security definer
set search_path = public
as $$
declare v_fields text[];
begin
  if tg_op = 'UPDATE' then
    select array_agg(n.key order by n.key) into v_fields
    from jsonb_each(to_jsonb(new)) n
    where n.key not in ('updated_at', 'phone_key', 'is_bureau', 'sync_status')
      and n.value is distinct from (to_jsonb(old) -> n.key);
  end if;

  insert into public.audit_log (member_id, member_code, action, changed_fields, actor)
  values (
    case when tg_op = 'DELETE' then old.id else new.id end,
    case when tg_op = 'DELETE' then old.member_code else new.member_code end,
    tg_op, v_fields, auth.uid()
  );
  return case when tg_op = 'DELETE' then old else new end;
end $$;

drop trigger if exists members_audit on public.members;
create trigger members_audit
  after insert or update or delete on public.members
  for each row execute function public.members_audit();

-- -----------------------------------------------------------------------------
-- 7. ROW LEVEL SECURITY
--    Bureau authentifié : lecture complète, ajout, modification, fusion, suppression
--    Visiteurs (anon) / membres simples : INSERT d'auto-inscription uniquement
-- -----------------------------------------------------------------------------
alter table public.members      enable row level security;
alter table public.bureau_users enable row level security;
alter table public.audit_log    enable row level security;

-- Privilèges de base (RLS filtre ensuite ligne par ligne)
revoke all on public.members from anon;
grant insert on public.members to anon;
grant select, insert, update, delete on public.members to authenticated;
revoke all on public.audit_log from anon;
revoke all on public.bureau_users from anon;

-- members : bureau
drop policy if exists members_bureau_select on public.members;
create policy members_bureau_select on public.members
  for select to authenticated using (public.is_bureau_user());

drop policy if exists members_bureau_insert on public.members;
create policy members_bureau_insert on public.members
  for insert to authenticated with check (public.is_bureau_user());

drop policy if exists members_bureau_update on public.members;
create policy members_bureau_update on public.members
  for update to authenticated using (public.is_bureau_user()) with check (public.is_bureau_user());

drop policy if exists members_bureau_delete on public.members;
create policy members_bureau_delete on public.members
  for delete to authenticated using (public.is_bureau_user());

-- members : auto-inscription publique (QR code / lien) — aucun accès en lecture
drop policy if exists members_self_register on public.members;
create policy members_self_register on public.members
  for insert to anon, authenticated
  with check (
    role_association  = 'Membre'
    and enrollment_source = 'qr_link'
    and enrolled_by is null
    and artci_consent = true
    and cotisation_status = 'non_active'
  );

-- bureau_users : chacun voit sa propre ligne ; le bureau voit tout. Gestion via SQL Editor.
drop policy if exists bureau_users_read on public.bureau_users;
create policy bureau_users_read on public.bureau_users
  for select to authenticated using (user_id = auth.uid() or public.is_bureau_user());

-- audit_log : lecture bureau uniquement
drop policy if exists audit_bureau_read on public.audit_log;
create policy audit_bureau_read on public.audit_log
  for select to authenticated using (public.is_bureau_user());

-- -----------------------------------------------------------------------------
-- 8. Annuaire public MASQUÉ (vue publique / visiteurs)
--    Aucun téléphone, aucune profession, noms masqués (sauf titulaires du bureau)
-- -----------------------------------------------------------------------------
create or replace view public.members_directory
with (security_invoker = false) as
select
  id,
  member_code,
  case when is_bureau then nom     else left(nom, 1) || '•••' end as nom,
  case when is_bureau then prenoms else left(prenoms, 1) || '.' end as prenoms,
  quartier,
  role_association,
  is_bureau,
  date_adhesion,
  enrollment_source,
  case when is_bureau then photo_url end as photo_url,
  (photo_url is not null) as has_photo,
  artci_consent,
  created_at
from public.members;

comment on view public.members_directory is 'Annuaire public masqué (ARTCI) — aucune donnée de contact exposée';

revoke all on public.members_directory from anon, authenticated;
grant select on public.members_directory to anon, authenticated;

-- -----------------------------------------------------------------------------
-- 9. RPC
-- -----------------------------------------------------------------------------

-- Vérification préventive de doublon téléphone (booléen uniquement, aucune donnée renvoyée)
create or replace function public.phone_exists(p_phone text)
returns boolean
language sql stable security definer
set search_path = public
as $$
  select length(regexp_replace(coalesce(p_phone, ''), '\D', '', 'g')) >= 10
     and exists (
       select 1 from public.members
       where phone_key = right(regexp_replace(p_phone, '\D', '', 'g'), 10)
     );
$$;
revoke all on function public.phone_exists(text) from public;
grant execute on function public.phone_exists(text) to anon, authenticated;

-- Recherche plein texte tolérante (accents/fautes) — RLS appliquée (bureau uniquement)
create or replace function public.search_members(q text)
returns setof public.members
language sql stable
set search_path = public, extensions
as $$
  select m.*
  from public.members m
  where public.f_unaccent(lower(m.nom || ' ' || m.prenoms || ' ' || m.profession))
          % public.f_unaccent(lower(q))
     or public.f_unaccent(lower(m.nom || ' ' || m.prenoms || ' ' || m.profession))
          like '%' || public.f_unaccent(lower(q)) || '%'
     or (length(regexp_replace(q, '\D', '', 'g')) >= 4
         and m.phone_key like '%' || regexp_replace(q, '\D', '', 'g') || '%')
  order by similarity(public.f_unaccent(lower(m.nom || ' ' || m.prenoms)), public.f_unaccent(lower(q))) desc
  limit 50;
$$;
grant execute on function public.search_members(text) to authenticated;

-- Doublons potentiels côté serveur (même téléphone ou noms très proches) — bureau uniquement
create or replace function public.find_duplicate_pairs(p_threshold real default 0.6)
returns table (member_a uuid, member_b uuid, reason text, score real)
language sql stable
set search_path = public, extensions
as $$
  select a.id, b.id,
         case when a.phone_key = b.phone_key then 'telephone' else 'nom' end,
         similarity(public.f_unaccent(lower(a.nom || ' ' || a.prenoms)),
                    public.f_unaccent(lower(b.nom || ' ' || b.prenoms)))
  from public.members a
  join public.members b on a.id < b.id
  where public.is_bureau_user()
    and (a.phone_key = b.phone_key
         or similarity(public.f_unaccent(lower(a.nom || ' ' || a.prenoms)),
                       public.f_unaccent(lower(b.nom || ' ' || b.prenoms))) >= p_threshold);
$$;
grant execute on function public.find_duplicate_pairs(real) to authenticated;

-- -----------------------------------------------------------------------------
-- 10. Supabase Storage — photos de profil (compressées < 300 Ko côté client)
--     Bucket public en lecture (chemins UUID non devinables), écriture contrôlée.
--     Pour un niveau de confidentialité supérieur : passer public=false et servir
--     les photos via createSignedUrl() (voir README).
-- -----------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('member-photos', 'member-photos', true, 307200, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update set file_size_limit = excluded.file_size_limit,
                               allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists member_photos_insert on storage.objects;
create policy member_photos_insert on storage.objects
  for insert to anon, authenticated
  with check (bucket_id = 'member-photos' and (storage.foldername(name))[1] = 'members');

drop policy if exists member_photos_update on storage.objects;
create policy member_photos_update on storage.objects
  for update to authenticated
  using (bucket_id = 'member-photos' and public.is_bureau_user());

drop policy if exists member_photos_delete on storage.objects;
create policy member_photos_delete on storage.objects
  for delete to authenticated
  using (bucket_id = 'member-photos' and public.is_bureau_user());

-- -----------------------------------------------------------------------------
-- 11. Amorçage du premier compte bureau (à adapter)
--   1) Créez l'utilisateur dans Authentication > Users (email + mot de passe)
--   2) Exécutez :
--      insert into public.bureau_users (user_id, member_id)
--      select '<UUID_DE_L_UTILISATEUR>', id from public.members
--      where role_association = 'Président';
-- -----------------------------------------------------------------------------
