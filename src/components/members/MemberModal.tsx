'use client';

import { useState } from 'react';
import { Calendar, CloudOff, CreditCard, FileText, Hash, MapPin, Pencil, Phone, QrCode, ShieldCheck, Trash2, UserCheck } from 'lucide-react';
import { useApp } from '@/components/providers/AppProvider';
import { useMember } from '@/hooks/useMembers';
import { ROLE_TITLES } from '@/lib/constants';
import { cn } from '@/lib/cn';
import { formatDate, fullName } from '@/lib/format';
import { MASKED_PHONE } from '@/lib/normalize';
import { presentMember } from '@/lib/privacy';
import { deleteMember } from '@/lib/repository';
import { Avatar, Badge, Modal } from '@/components/ui';
import { MemberCard } from './MemberCard';
import { RegistrationForm } from './RegistrationForm';

type Tab = 'fiche' | 'carte' | 'edit';

export function MemberModal({ memberId, onClose }: { memberId: string | null; onClose: () => void }) {
  const raw = useMember(memberId);
  const { session } = useApp();
  const [tab, setTab] = useState<Tab>('fiche');

  if (!memberId) return null;
  const member = raw ? presentMember(raw, session.isBureau) : undefined;

  const handleDelete = async () => {
    if (!raw) return;
    if (!window.confirm(`Supprimer définitivement la fiche de ${fullName(raw)} (${raw.member_code}) ?`)) return;
    await deleteMember(raw.id);
    onClose();
  };

  const tabs: { id: Tab; label: string; icon: typeof FileText; bureau?: boolean }[] = [
    { id: 'fiche', label: 'Fiche', icon: FileText },
    { id: 'carte', label: 'Carte membre', icon: CreditCard, bureau: true },
    { id: 'edit', label: 'Modifier', icon: Pencil, bureau: true },
  ];

  return (
    <Modal
      open
      onClose={onClose}
      size="lg"
      title={member ? fullName(member) : 'Fiche introuvable'}
      subtitle={member ? `${member.member_code.startsWith('TMP-') ? 'Matricule en attente de synchronisation' : member.member_code} · ${member.quartier}` : undefined}
    >
      {!member ? (
        <p className="text-sm text-ink-muted">Cette fiche a été supprimée ou fusionnée.</p>
      ) : (
        <div className="space-y-5">
          <div className="flex gap-1 rounded-xl bg-cream-light p-1">
            {tabs
              .filter((t) => !t.bureau || session.isBureau)
              .map((t) => (
                <button
                  key={t.id}
                  onClick={() => setTab(t.id)}
                  className={cn(
                    'flex flex-1 items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold transition',
                    tab === t.id ? 'bg-white text-brand shadow-sm' : 'text-ink-muted hover:text-ink',
                  )}
                >
                  <t.icon className="h-3.5 w-3.5" /> {t.label}
                </button>
              ))}
          </div>

          {tab === 'fiche' && (
            <div className="space-y-5">
              <div className="flex flex-col items-center gap-4 rounded-2xl border border-cream-card bg-gradient-to-br from-cream-light to-white p-5 sm:flex-row sm:items-center">
                <Avatar member={member} size={84} />
                <div className="min-w-0 flex-1 text-center sm:text-left">
                  <p className="font-display text-xl font-extrabold text-ink">{member.nom}</p>
                  <p className="text-ink-muted">{member.prenoms}</p>
                  <div className="mt-2 flex flex-wrap justify-center gap-1.5 sm:justify-start">
                    <Badge tone={member.is_bureau ? 'brand' : 'neutral'}>
                      {member.is_bureau && <ShieldCheck className="h-3 w-3" />}
                      {ROLE_TITLES[member.role_association]}
                    </Badge>
                    <Badge tone={member.enrollment_source === 'bureau' ? 'cream' : 'neutral'}>
                      {member.enrollment_source === 'bureau' ? 'Inscription terrain' : 'Auto-inscription QR'}
                    </Badge>
                    {member.sync_status === 'pending' ? (
                      <Badge tone="warn"><CloudOff className="h-3 w-3" /> En attente de synchro</Badge>
                    ) : (
                      <Badge tone="brand"><UserCheck className="h-3 w-3" /> Synchronisé</Badge>
                    )}
                  </div>
                </div>
              </div>

              <dl className="grid gap-3 sm:grid-cols-2">
                {[
                  { icon: Hash, label: 'Matricule', value: member.member_code },
                  { icon: Phone, label: 'Téléphone', value: member.telephone || MASKED_PHONE },
                  { icon: MapPin, label: 'Quartier', value: member.quartier },
                  { icon: Calendar, label: "Date d'adhésion", value: formatDate(member.date_adhesion) },
                ].map((row) => (
                  <div key={row.label} className="flex items-center gap-3 rounded-xl border border-cream-card/80 bg-white px-4 py-3">
                    <row.icon className="h-4 w-4 shrink-0 text-brand" />
                    <div className="min-w-0">
                      <dt className="text-[10px] font-bold uppercase tracking-wide text-ink-muted">{row.label}</dt>
                      <dd className="truncate text-sm font-semibold text-ink">{row.value}</dd>
                    </div>
                  </div>
                ))}
              </dl>

              {!session.isBureau && (
                <p className="rounded-xl bg-cream-light px-4 py-3 text-sm text-ink-muted sm:text-xs">
                  Vue publique : les numéros de téléphone sont réservés au bureau exécutif.
                </p>
              )}

              {session.isBureau && (
                <div className="flex flex-wrap justify-between gap-2 border-t border-cream-card/70 pt-4">
                  <button className="btn-ghost text-danger hover:bg-danger-50 hover:text-danger" onClick={() => void handleDelete()}>
                    <Trash2 className="h-4 w-4" /> Supprimer
                  </button>
                  <div className="flex gap-2">
                    <button className="btn-secondary" onClick={() => setTab('carte')}>
                      <QrCode className="h-4 w-4" /> Carte & QR
                    </button>
                    <button className="btn-primary" onClick={() => setTab('edit')}>
                      <Pencil className="h-4 w-4" /> Modifier
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {tab === 'carte' && session.isBureau && raw && <MemberCard member={raw} />}

          {tab === 'edit' && session.isBureau && raw && (
            <RegistrationForm key={raw.id} initial={raw} onDone={() => setTab('fiche')} />
          )}
        </div>
      )}
    </Modal>
  );
}
