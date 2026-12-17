'use client';

import { useMemo, useState } from 'react';
import { AlertTriangle, ArrowLeftRight, Check, EyeOff, GitMerge, Trash2 } from 'lucide-react';
import { ROLE_TITLES } from '@/lib/constants';
import { cn } from '@/lib/cn';
import { completenessScore, pickKeeper } from '@/lib/duplicates';
import { formatDate, fullName } from '@/lib/format';
import { deleteMember, dismissPair, mergeMembers } from '@/lib/repository';
import type { DuplicatePair, LocalMember } from '@/lib/types';
import { Avatar, Badge, Modal } from '@/components/ui';

export function reasonLabels(p: DuplicatePair): string[] {
  return p.reasons.map((r) => (r === 'telephone' ? 'Même téléphone' : `Nom similaire ${Math.round(p.score * 100)}%`));
}

const FIELDS: { key: keyof LocalMember; label: string; format?: (m: LocalMember) => string }[] = [
  { key: 'member_code', label: 'Matricule' },
  { key: 'nom', label: 'Nom' },
  { key: 'prenoms', label: 'Prénoms' },
  { key: 'telephone', label: 'Téléphone' },
  { key: 'quartier', label: 'Quartier' },
  { key: 'profession', label: 'Profession' },
  { key: 'role_association', label: 'Rôle', format: (m) => ROLE_TITLES[m.role_association] },
  { key: 'date_adhesion', label: 'Adhésion', format: (m) => formatDate(m.date_adhesion) },
  { key: 'enrollment_source', label: 'Source', format: (m) => (m.enrollment_source === 'bureau' ? 'Terrain (bureau)' : 'QR / lien') },
  { key: 'photo_url', label: 'Photo', format: (m) => (m.photo_url || m.photo_data ? 'Oui' : 'Non') },
];

/** Comparaison côte à côte + fusion / suppression / ignorer. */
export function DuplicateResolveModal({ pair, onClose }: { pair: DuplicatePair | null; onClose: () => void }) {
  const defaultKeeper = useMemo(() => (pair ? pickKeeper(pair.a, pair.b).id : ''), [pair]);
  const [keeperId, setKeeperId] = useState<string>('');
  const [busy, setBusy] = useState(false);

  if (!pair) return null;
  const keepId = keeperId || defaultKeeper;
  const keeper = keepId === pair.a.id ? pair.a : pair.b;
  const other = keepId === pair.a.id ? pair.b : pair.a;

  const run = async (fn: () => Promise<void>) => {
    setBusy(true);
    try {
      await fn();
      setKeeperId('');
      onClose();
    } catch (e) {
      window.alert(e instanceof Error ? e.message : 'Erreur');
    } finally {
      setBusy(false);
    }
  };

  const value = (m: LocalMember, f: (typeof FIELDS)[number]) => (f.format ? f.format(m) : String(m[f.key] ?? '—'));

  return (
    <Modal
      open
      onClose={() => {
        setKeeperId('');
        onClose();
      }}
      size="lg"
      title="Résoudre un doublon potentiel"
      subtitle={reasonLabels(pair).join(' · ')}
      footer={
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <button className="btn-ghost" disabled={busy} onClick={() => void run(() => dismissPair(pair.key))}>
            <EyeOff className="h-4 w-4" /> Pas un doublon
          </button>
          <div className="flex flex-col gap-2 sm:flex-row">
            <button
              className="btn-secondary text-danger"
              disabled={busy}
              onClick={() => {
                if (window.confirm(`Supprimer la fiche ${fullName(other)} (${other.member_code}) ?`)) void run(() => deleteMember(other.id));
              }}
            >
              <Trash2 className="h-4 w-4" /> Supprimer le doublon
            </button>
            <button className="btn-primary" disabled={busy} onClick={() => void run(() => mergeMembers(keeper.id, other.id))}>
              <GitMerge className="h-4 w-4" /> Fusionner
            </button>
          </div>
        </div>
      }
    >
      <p className="mb-4 flex items-start gap-2 rounded-xl bg-warn-50 px-4 py-3 text-xs text-warn-700">
        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
        La fiche sélectionnée (la plus complète par défaut) est conservée. La fusion la complète avec les informations manquantes de l’autre fiche
        (photo, profession, date d’adhésion la plus ancienne, poste), puis supprime le doublon.
      </p>

      <div className="grid gap-3 sm:grid-cols-[1fr_auto_1fr]">
        {[pair.a, pair.b].map((m, idx) => {
          const selected = m.id === keepId;
          return (
            <div key={m.id} className={cn('contents')}>
              {idx === 1 && (
                <div className="hidden items-center justify-center sm:flex">
                  <button className="btn-icon" title="Inverser" onClick={() => setKeeperId(other.id)}>
                    <ArrowLeftRight className="h-4 w-4" />
                  </button>
                </div>
              )}
              <button
                type="button"
                onClick={() => setKeeperId(m.id)}
                className={cn(
                  'rounded-2xl border-2 p-4 text-left transition',
                  selected ? 'border-brand bg-brand-50/50' : 'border-cream-card bg-white hover:border-brand/30',
                )}
              >
                <div className="flex items-center gap-3">
                  <Avatar member={m} size={44} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-display text-sm font-bold text-ink">{fullName(m)}</p>
                    <p className="text-[11px] text-ink-muted">Complétude : {completenessScore(m).toFixed(1)} pts</p>
                  </div>
                  {selected ? (
                    <Badge tone="brand"><Check className="h-3 w-3" /> Conservée</Badge>
                  ) : (
                    <Badge tone="warn">Doublon</Badge>
                  )}
                </div>
                <dl className="mt-3 space-y-1.5">
                  {FIELDS.map((f) => {
                    const v = value(m, f);
                    const differs = v !== value(m.id === pair.a.id ? pair.b : pair.a, f);
                    return (
                      <div key={f.key} className="flex justify-between gap-3 text-xs">
                        <dt className="text-ink-muted">{f.label}</dt>
                        <dd className={cn('truncate text-right font-semibold', differs ? 'text-warn-700' : 'text-ink')}>{v || '—'}</dd>
                      </div>
                    );
                  })}
                </dl>
              </button>
            </div>
          );
        })}
      </div>
    </Modal>
  );
}
