'use client';

import { useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from 'react';
import {
  Ban, Calendar, Camera, CheckCircle2, CloudOff, Crop, Loader2, MapPin, Phone, ShieldCheck, Trash2, User, UserPlus,
} from 'lucide-react';
import { useApp } from '@/components/providers/AppProvider';
import { useMembers } from '@/hooks/useMembers';
import { QUARTIERS, ROLES, ROLE_TITLES } from '@/lib/constants';
import { cn } from '@/lib/cn';
import { formatPhoneInput, isValidPhone, phoneDigits, phoneKey } from '@/lib/normalize';
import { assignRole, createMember, revokeRole, updateMember } from '@/lib/repository';
import { db } from '@/lib/db';
import { supabase } from '@/lib/supabase';
import { fullName, todayISO } from '@/lib/format';
import type { LocalMember, Role } from '@/lib/types';
import { Avatar } from '@/components/ui';
import { PhotoCropModal } from './PhotoCropModal';

const OTHER = '__autre__';

interface FormState {
  nom: string;
  prenoms: string;
  telephone: string;
  quartierChoice: string;
  quartierAutre: string;
  date_adhesion: string;
  role_association: Role;
  photo_data: string | null;
  photo_bytes: number | null;
}

type Errors = Partial<Record<keyof FormState | 'form', string>>;

function initialState(m?: LocalMember): FormState {
  const known = m && (QUARTIERS as readonly string[]).includes(m.quartier);
  return {
    nom: m?.nom ?? 'SARBA',
    prenoms: m?.prenoms ?? '',
    telephone: m ? formatPhoneInput(m.telephone) : '',
    quartierChoice: m ? (known ? m.quartier : OTHER) : '',
    quartierAutre: m && !known ? m.quartier : '',
    date_adhesion: m?.date_adhesion ?? todayISO(),
    role_association: m?.role_association ?? 'Membre',
    photo_data: m ? m.photo_data || m.photo_url || null : null,
    photo_bytes: null,
  };
}

function Field({ label, error, children, icon, hint }: { label: string; error?: string; children: ReactNode; icon?: ReactNode; hint?: string }) {
  return (
    <div>
      <label className="label flex items-center gap-1.5">
        {icon}
        {label}
      </label>
      {children}
      {error ? (
        <p className="mt-1.5 text-sm font-semibold text-danger sm:text-xs">{error}</p>
      ) : hint ? (
        <p className="mt-1.5 text-xs text-ink-muted">{hint}</p>
      ) : null}
    </div>
  );
}

/**
 * Formulaire d'inscription / d'édition.
 * - Photo rognable et compressée (< 300 Ko)
 * - Blocage si le numéro appartient déjà à un membre
 * - Validation et synchronisation immédiates en ligne (ou sauvegarde locale hors-ligne)
 */
export function RegistrationForm({ initial, onDone }: { initial?: LocalMember; onDone?: () => void }) {
  const { session, sync, mode } = useApp();
  const { members } = useMembers();
  const isEdit = Boolean(initial);
  const [form, setForm] = useState<FormState>(() => initialState(initial));
  const [errors, setErrors] = useState<Errors>({});
  const [saving, setSaving] = useState(false);
  const [cropFile, setCropFile] = useState<File | null>(null);
  const [remoteExists, setRemoteExists] = useState(false);
  const [created, setCreated] = useState<LocalMember | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const set = <K extends keyof FormState>(k: K, v: FormState[K]) => {
    setForm((f) => ({ ...f, [k]: v }));
    setErrors((e) => ({ ...e, [k]: undefined, form: undefined }));
  };

  const quartier = form.quartierChoice === OTHER ? form.quartierAutre.trim() : form.quartierChoice;

  /* ---------- Vérification bloquante : personne déjà membre ---------- */
  const phoneMatch = useMemo(() => {
    const k = phoneKey(form.telephone);
    if (k.length < 10) return null;
    return members.find((m) => m.id !== initial?.id && !m.masked && phoneKey(m.telephone) === k) ?? null;
  }, [form.telephone, members, initial?.id]);

  useEffect(() => {
    setRemoteExists(false);
    const digits = phoneDigits(form.telephone);
    if (!supabase || !sync.online || digits.length !== 10 || isEdit) return;
    const t = setTimeout(async () => {
      const { data } = await supabase!.rpc('phone_exists', { p_phone: digits });
      setRemoteExists(data === true);
    }, 400);
    return () => clearTimeout(t);
  }, [form.telephone, sync.online, isEdit]);

  const alreadyMember = !isEdit && (Boolean(phoneMatch) || remoteExists);

  /* ---------- Sélection & rognage photo ---------- */
  const onPickPhoto = (file?: File | null) => {
    if (!file) return;
    const isImg = file.type.startsWith('image/') || /\.(jpe?g|jfif|png|webp|gif|bmp|avif|heic|heif)$/i.test(file.name);
    if (!isImg) {
      setErrors((e) => ({ ...e, photo_data: 'Format non supporté (image uniquement).' }));
      return;
    }
    setErrors((e) => ({ ...e, photo_data: undefined }));
    setCropFile(file);
    if (fileRef.current) fileRef.current.value = '';
  };

  /* ---------- Validation & enregistrement ---------- */
  const validate = (): Errors => {
    const e: Errors = {};
    if (!form.nom.trim()) e.nom = 'Veuillez saisir le nom.';
    if (!form.prenoms.trim()) e.prenoms = 'Veuillez saisir les prénoms.';
    if (!form.telephone.trim()) e.telephone = 'Veuillez saisir le numéro de téléphone.';
    else if (!isValidPhone(form.telephone)) e.telephone = 'Numéro invalide : 10 chiffres (ex : 07 07 12 34 56).';
    if (!form.quartierChoice) e.quartierChoice = 'Veuillez choisir un quartier.';
    else if (form.quartierChoice === OTHER && !form.quartierAutre.trim()) e.quartierAutre = 'Veuillez préciser le quartier.';
    if (!form.date_adhesion) e.date_adhesion = "Veuillez choisir la date d'adhésion.";
    else if (form.date_adhesion > todayISO()) e.date_adhesion = 'La date ne peut pas être dans le futur.';
    return e;
  };

  const onSubmit = async (ev: FormEvent) => {
    ev.preventDefault();
    const e = validate();
    if (Object.keys(e).length) {
      setErrors(e);
      return;
    }
    if (alreadyMember) {
      setErrors({ telephone: "Cette personne est déjà membre de l'association." });
      return;
    }
    setSaving(true);
    try {
      // Vérification serveur avant validation (évite tout doublon en ligne)
      if (!isEdit && supabase && sync.online) {
        const digits = phoneDigits(form.telephone);
        const { data } = await supabase.rpc('phone_exists', { p_phone: digits });
        if (data === true) {
          setRemoteExists(true);
          setErrors({ telephone: "Cette personne est déjà membre de l'association." });
          return;
        }
      }

      if (initial) {
        const original = initialState(initial);
        const changes: Partial<LocalMember> = {
          nom: form.nom,
          prenoms: form.prenoms,
          telephone: form.telephone,
          quartier,
          date_adhesion: form.date_adhesion,
        };
        if (form.photo_data !== original.photo_data) {
          if (form.photo_data?.startsWith('data:image/')) changes.photo_data = form.photo_data;
          else if (!form.photo_data) {
            changes.photo_url = null;
            changes.photo_data = null;
          }
        }
        await updateMember(initial.id, changes);
        if (session.isBureau && form.role_association !== initial.role_association) {
          if (form.role_association === 'Membre') await revokeRole(initial.id);
          else await assignRole(initial.id, form.role_association);
        }
        if (sync.online) await sync.syncNow();
        onDone?.();
      } else {
        const m = await createMember(
          {
            nom: form.nom,
            prenoms: form.prenoms,
            telephone: form.telephone,
            quartier,
            date_adhesion: form.date_adhesion,
            role_association: session.isBureau ? form.role_association : 'Membre',
            photo_data: form.photo_data,
          },
          { isBureau: session.isBureau, userId: session.userId },
        );
        if (sync.online) {
          await sync.syncNow();
          const refreshed = await db.members.get(m.id);
          setCreated(refreshed ? { ...m, member_code: refreshed.member_code, sync_status: refreshed.sync_status } : m);
        } else {
          setCreated(m);
        }
      }
    } catch (err) {
      setErrors({ form: err instanceof Error ? err.message : "Erreur lors de l'enregistrement." });
    } finally {
      setSaving(false);
    }
  };

  const reset = () => {
    setForm(initialState());
    setErrors({});
    setCreated(null);
    setRemoteExists(false);
  };

  /* ---------- Écran de confirmation ---------- */
  if (created) {
    const temp = created.member_code.startsWith('TMP-');
    return (
      <div className="flex flex-col items-center px-4 py-8 text-center">
        <div className="grid h-20 w-20 place-items-center rounded-full bg-brand-50 text-brand">
          <CheckCircle2 className="h-11 w-11" />
        </div>
        <h3 className="mt-4 font-display text-2xl font-extrabold text-ink">Inscription validée !</h3>
        <p className="mt-1 text-base font-medium text-ink-muted">{fullName({ nom: created.nom, prenoms: created.prenoms })}</p>
        <div className="mt-5 rounded-2xl border border-cream-card bg-cream-light px-6 py-4">
          <p className="text-xs font-bold uppercase tracking-wide text-ink-muted">Numéro de membre</p>
          <p className="mt-0.5 font-display text-xl font-extrabold tracking-wide text-brand">
            {temp ? 'Attribué à la synchronisation' : created.member_code}
          </p>
        </div>
        {!sync.online ? (
          <p className="mt-4 flex max-w-sm items-start gap-2 rounded-xl bg-warn-50 px-4 py-3 text-left text-sm text-warn-700">
            <CloudOff className="mt-0.5 h-5 w-5 shrink-0" />
            Enregistrée sur cet appareil. Elle sera envoyée automatiquement dès le retour d’internet.
          </p>
        ) : created.sync_status === 'synced' ? (
          <p className="mt-4 flex items-center gap-1.5 rounded-full bg-brand-50 px-4 py-2 text-sm font-semibold text-brand-700">
            <CheckCircle2 className="h-4 w-4" />
            {mode === 'demo' ? 'Enregistrée (mode démo).' : 'Enregistrée et synchronisée.'}
          </p>
        ) : (
          <p className="mt-4 text-sm text-ink-muted">
            {mode === 'demo' ? 'Synchronisation simulée (mode démo).' : 'Synchronisation automatique en cours…'}
          </p>
        )}
        <button className="btn-primary mt-6 w-full sm:w-auto" onClick={reset}>
          <UserPlus className="h-5 w-5" /> Inscrire une autre personne
        </button>
      </div>
    );
  }

  /* ---------- Formulaire ---------- */
  return (
    <>
      <form onSubmit={onSubmit} noValidate className="space-y-6">
        {/* Photo + rognage */}
        <div className="flex flex-col items-center gap-4 rounded-2xl border border-dashed border-cream-border bg-cream-light p-4 sm:flex-row sm:items-center">
          {form.photo_data ? (
            <img src={form.photo_data} alt="Photo du membre" className="h-24 w-24 rounded-2xl object-cover ring-4 ring-white" />
          ) : (
            <div className="grid h-24 w-24 place-items-center rounded-2xl bg-white text-ink-muted ring-1 ring-cream-card">
              <Camera className="h-9 w-9" />
            </div>
          )}
          <div className="min-w-0 flex-1 text-center sm:text-left">
            <p className="text-base font-bold text-ink sm:text-sm">
              Photo de profil <span className="font-normal text-ink-muted">(facultatif)</span>
            </p>
            <p className="mt-0.5 text-sm text-ink-muted sm:text-xs">Vous pourrez recadrer la photo juste après l’avoir choisie.</p>
            <div className="mt-3 flex flex-wrap justify-center gap-2 sm:justify-start">
              <button type="button" className="btn-secondary" onClick={() => fileRef.current?.click()}>
                {form.photo_data ? <Crop className="h-4 w-4" /> : <Camera className="h-4 w-4" />}
                {form.photo_data ? 'Changer / recadrer' : 'Ajouter une photo'}
              </button>
              {form.photo_data && (
                <button
                  type="button"
                  className="btn-ghost text-danger hover:bg-danger-50 hover:text-danger"
                  onClick={() => setForm((f) => ({ ...f, photo_data: null, photo_bytes: null }))}
                >
                  <Trash2 className="h-4 w-4" /> Retirer
                </button>
              )}
              {form.photo_bytes != null && (
                <span className="self-center rounded-full bg-brand-50 px-2.5 py-1 text-xs font-bold text-brand-700">
                  {Math.round(form.photo_bytes / 1024)} Ko
                </span>
              )}
            </div>
            {errors.photo_data && <p className="mt-1.5 text-sm font-semibold text-danger">{errors.photo_data}</p>}
          </div>
          <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={(e) => onPickPhoto(e.target.files?.[0])} />
        </div>

        <div className="grid gap-5 sm:grid-cols-2">
          <Field label="Nom de famille" error={errors.nom} icon={<User className="h-4 w-4 text-brand" />}>
            <input
              className={cn('input uppercase', errors.nom && 'input-error')}
              value={form.nom}
              onChange={(e) => set('nom', e.target.value)}
              placeholder="Ex : KOUASSI"
              autoComplete="family-name"
            />
          </Field>

          <Field label="Prénoms" error={errors.prenoms} icon={<User className="h-4 w-4 text-brand" />}>
            <input
              className={cn('input capitalize', errors.prenoms && 'input-error')}
              value={form.prenoms}
              onChange={(e) => set('prenoms', e.target.value)}
              placeholder="Ex : Aya Marie"
              autoComplete="given-name"
            />
          </Field>

          <Field label="Numéro de téléphone" error={errors.telephone} icon={<Phone className="h-4 w-4 text-brand" />} hint="10 chiffres (ex : 07 07 12 34 56)">
            <div
              className={cn(
                'flex overflow-hidden rounded-xl border bg-white transition focus-within:ring-4',
                errors.telephone || alreadyMember
                  ? 'border-danger focus-within:ring-danger/15'
                  : 'border-cream-border focus-within:border-brand focus-within:ring-brand/15',
              )}
            >
              <span className="flex items-center gap-1.5 border-r border-cream-card bg-cream-light px-3.5 text-base font-bold text-ink sm:text-sm">
                <span aria-hidden>🇨🇮</span> +225
              </span>
              <input
                className="min-h-[48px] w-full bg-transparent px-3.5 py-3 text-base tracking-wider text-ink outline-none placeholder:text-ink-muted/60 sm:min-h-[44px] sm:py-2.5 sm:text-sm"
                value={form.telephone}
                onChange={(e) => set('telephone', formatPhoneInput(e.target.value))}
                placeholder="07 07 12 34 56"
                inputMode="tel"
                autoComplete="tel-national"
              />
            </div>
          </Field>

          <Field label="Date d'adhésion" error={errors.date_adhesion} icon={<Calendar className="h-4 w-4 text-brand" />}>
            <input
              type="date"
              className={cn('input', errors.date_adhesion && 'input-error')}
              value={form.date_adhesion}
              max={todayISO()}
              onChange={(e) => set('date_adhesion', e.target.value)}
            />
          </Field>

          {/* Message bloquant si la personne est déjà membre */}
          {alreadyMember && (
            <div className="sm:col-span-2">
              <div className="rounded-2xl border-2 border-danger/50 bg-danger-50 p-4">
                <p className="flex items-center gap-2 text-base font-extrabold text-danger-700">
                  <Ban className="h-5 w-5 shrink-0" /> Cette personne est déjà membre de l’association.
                </p>
                <p className="mt-1 text-sm text-danger-700/90">
                  Ce numéro de téléphone est déjà enregistré. Il n’est pas nécessaire de s’inscrire une deuxième fois.
                </p>
                {phoneMatch && session.isBureau && (
                  <div className="mt-3 flex items-center gap-3 rounded-xl bg-white/80 p-3">
                    <Avatar member={phoneMatch} size={40} />
                    <div className="min-w-0 text-sm">
                      <p className="truncate font-bold text-ink">{fullName(phoneMatch)}</p>
                      <p className="text-xs text-ink-muted">{phoneMatch.member_code} · {phoneMatch.quartier}</p>
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          <Field label="Quartier" error={errors.quartierChoice} icon={<MapPin className="h-4 w-4 text-brand" />}>
            <select
              className={cn('input', errors.quartierChoice && 'input-error')}
              value={form.quartierChoice}
              onChange={(e) => set('quartierChoice', e.target.value)}
            >
              <option value="">— Choisir un quartier —</option>
              {QUARTIERS.map((q) => (
                <option key={q} value={q}>{q}</option>
              ))}
              <option value={OTHER}>Autre quartier…</option>
            </select>
          </Field>

          {form.quartierChoice === OTHER && (
            <Field label="Nom du quartier" error={errors.quartierAutre} icon={<MapPin className="h-4 w-4 text-brand" />}>
              <input
                className={cn('input', errors.quartierAutre && 'input-error')}
                value={form.quartierAutre}
                onChange={(e) => set('quartierAutre', e.target.value)}
                placeholder="Ex : Anyama, Songon…"
              />
            </Field>
          )}

          {isEdit && session.isBureau && (
            <Field
              label="Rôle dans l'association"
              icon={<ShieldCheck className="h-4 w-4 text-brand" />}
              hint={form.role_association !== 'Membre' ? 'Le titulaire actuel de ce poste redeviendra « Membre ».' : undefined}
            >
              <select className="input" value={form.role_association} onChange={(e) => set('role_association', e.target.value as Role)}>
                {ROLES.map((r) => (
                  <option key={r} value={r}>{ROLE_TITLES[r]}</option>
                ))}
              </select>
            </Field>
          )}
        </div>

        {errors.form && <p className="rounded-xl bg-danger-50 px-4 py-3 text-sm font-semibold text-danger-700">{errors.form}</p>}

        <div className="flex flex-col-reverse gap-3 pt-2 sm:flex-row sm:items-center sm:justify-between">
          <p className="flex items-center justify-center gap-1.5 text-sm text-ink-muted sm:justify-start sm:text-xs">
            {sync.online ? null : <CloudOff className="h-4 w-4 text-warn" />}
            {sync.online ? 'Validation immédiate.' : 'Hors-ligne : sauvegarde sur cet appareil.'}
          </p>
          <div className="flex flex-col gap-2 sm:flex-row">
            {isEdit && (
              <button type="button" className="btn-secondary w-full sm:w-auto" onClick={onDone}>
                Annuler
              </button>
            )}
            <button type="submit" className="btn-primary w-full sm:w-auto" disabled={saving || alreadyMember}>
              {saving ? <Loader2 className="h-5 w-5 animate-spin" /> : isEdit ? <CheckCircle2 className="h-5 w-5" /> : <UserPlus className="h-5 w-5" />}
              {isEdit ? 'Enregistrer les modifications' : 'Valider l’inscription'}
            </button>
          </div>
        </div>
      </form>

      {cropFile && (
        <PhotoCropModal
          file={cropFile}
          onCancel={() => setCropFile(null)}
          onConfirm={({ dataUrl, bytes }) => {
            setForm((f) => ({ ...f, photo_data: dataUrl, photo_bytes: bytes }));
            setCropFile(null);
          }}
        />
      )}
    </>
  );
}
