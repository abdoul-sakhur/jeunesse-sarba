'use client';

import { Suspense, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { ChevronRight, CloudOff, Info, Search, ShieldCheck, UserPlus, Users, X } from 'lucide-react';
import { useApp } from '@/components/providers/AppProvider';
import { useMembers } from '@/hooks/useMembers';
import { ROLES, ROLE_TITLES } from '@/lib/constants';
import { cn } from '@/lib/cn';
import { formatDate, fullName } from '@/lib/format';
import { MASKED_PHONE, searchable } from '@/lib/normalize';
import { presentMember } from '@/lib/privacy';
import type { Role } from '@/lib/types';
import { Avatar, Badge, Card, EmptyState, PageLoader } from '@/components/ui';
import { MemberModal } from '@/components/members/MemberModal';

const PAGE = 50;

export default function AnnuairePage() {
  return (
    <Suspense fallback={<PageLoader />}>
      <AnnuaireView />
    </Suspense>
  );
}

function AnnuaireView() {
  const params = useSearchParams();
  const { session } = useApp();
  const { members, loading } = useMembers();

  const [q, setQ] = useState('');
  const [quartier, setQuartier] = useState('all');
  const [role, setRole] = useState<'all' | Role>('all');
  const [selected, setSelected] = useState<string | null>(params.get('membre'));
  const [limit, setLimit] = useState(PAGE);

  useEffect(() => setLimit(PAGE), [q, quartier, role]);

  const quartiers = useMemo(() => {
    const map = new Map<string, number>();
    members.forEach((m) => map.set(m.quartier, (map.get(m.quartier) ?? 0) + 1));
    return Array.from(map).sort((a, b) => a[0].localeCompare(b[0], 'fr'));
  }, [members]);

  const filtered = useMemo(() => {
    const needle = searchable(q);
    const digits = q.replace(/\D/g, '');
    return members
      .map((m) => presentMember(m, session.isBureau))
      .filter((m) => {
        if (quartier !== 'all' && m.quartier !== quartier) return false;
        if (role !== 'all' && m.role_association !== role) return false;
        if (!needle) return true;
        const hay = searchable(`${m.nom} ${m.prenoms} ${m.member_code} ${m.quartier}`);
        if (needle.split(' ').every((t) => hay.includes(t))) return true;
        return digits.length >= 3 && m.telephone.replace(/\D/g, '').includes(digits);
      })
      .sort((a, b) => a.nom.localeCompare(b.nom, 'fr') || a.prenoms.localeCompare(b.prenoms, 'fr'));
  }, [members, q, quartier, role, session.isBureau]);

  if (loading) return <PageLoader />;

  const hasFilters = Boolean(q || quartier !== 'all' || role !== 'all');
  const visible = filtered.slice(0, limit);

  return (
    <div className="space-y-5">
      {!session.isBureau && (
        <div className="flex items-start gap-3 rounded-2xl border border-cream-border bg-white px-5 py-4">
          <Info className="mt-0.5 h-5 w-5 shrink-0 text-brand" />
          <div className="text-sm">
            <p className="font-bold text-ink">Vue publique</p>
            <p className="text-ink-muted">
              Les numéros de téléphone et noms complets sont réservés au bureau exécutif.{' '}
              <Link href="/connexion" className="font-semibold text-brand hover:underline">Connexion bureau</Link>
            </p>
          </div>
        </div>
      )}

      {/* Filtres */}
      <Card className="p-4">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-ink-muted sm:h-4 sm:w-4" />
            <input
              className="input pl-11 sm:pl-10"
              placeholder={session.isBureau ? 'Rechercher par nom, téléphone, quartier…' : 'Rechercher par nom ou quartier…'}
              value={q}
              onChange={(e) => setQ(e.target.value)}
            />
            {q && (
              <button className="absolute right-3 top-1/2 -translate-y-1/2 text-ink-muted hover:text-ink" onClick={() => setQ('')} aria-label="Effacer">
                <X className="h-5 w-5 sm:h-4 sm:w-4" />
              </button>
            )}
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:flex">
            <select className="input lg:w-52" value={quartier} onChange={(e) => setQuartier(e.target.value)}>
              <option value="all">Tous les quartiers</option>
              {quartiers.map(([qName, n]) => (
                <option key={qName} value={qName}>{qName} ({n})</option>
              ))}
            </select>
            <select className="input lg:w-48" value={role} onChange={(e) => setRole(e.target.value as 'all' | Role)}>
              <option value="all">Tous les rôles</option>
              {ROLES.map((r) => (
                <option key={r} value={r}>{ROLE_TITLES[r]}</option>
              ))}
            </select>
          </div>
        </div>
        <div className="mt-3 flex items-center justify-between text-sm text-ink-muted sm:text-xs">
          <span>
            <strong className="text-ink">{filtered.length}</strong> membre{filtered.length > 1 ? 's' : ''} {hasFilters ? 'trouvé(s)' : 'au total'}
          </span>
          {hasFilters && (
            <button className="font-semibold text-brand hover:underline" onClick={() => { setQ(''); setQuartier('all'); setRole('all'); }}>
              Tout afficher
            </button>
          )}
        </div>
      </Card>

      {/* Liste */}
      <Card className="overflow-hidden">
        {filtered.length === 0 ? (
          <EmptyState
            icon={<Users className="h-5 w-5" />}
            title="Aucun membre trouvé"
            description={hasFilters ? 'Modifiez vos critères de recherche.' : 'Aucun membre recensé pour le moment.'}
            action={<Link href="/inscription?tab=form" className="btn-primary"><UserPlus className="h-4 w-4" /> Inscrire un membre</Link>}
          />
        ) : (
          <>
            {/* Desktop : tableau */}
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-cream-card bg-cream-light text-left text-[11px] font-bold uppercase tracking-wide text-ink-muted">
                    <th className="px-5 py-3">Membre</th>
                    <th className="px-3 py-3">Téléphone</th>
                    <th className="px-3 py-3">Quartier</th>
                    <th className="px-3 py-3">Rôle</th>
                    <th className="hidden px-3 py-3 lg:table-cell">Adhésion</th>
                    <th className="px-3 py-3">Statut</th>
                    <th className="w-8" />
                  </tr>
                </thead>
                <tbody>
                  {visible.map((m, i) => (
                    <tr
                      key={m.id}
                      onClick={() => setSelected(m.id)}
                      className={cn('cursor-pointer border-b border-cream-card/60 transition hover:bg-brand-50/50', i % 2 === 1 && 'bg-cream/40')}
                    >
                      <td className="px-5 py-3">
                        <div className="flex items-center gap-3">
                          <Avatar member={m} size={38} />
                          <div className="min-w-0">
                            <p className="truncate font-semibold text-ink">{fullName(m)}</p>
                            <p className="text-xs text-ink-muted">{m.member_code.startsWith('TMP-') ? 'Matricule en attente' : m.member_code}</p>
                          </div>
                        </div>
                      </td>
                      <td className="whitespace-nowrap px-3 py-3 font-medium tabular-nums text-ink">{m.telephone || <span className="text-ink-muted">{MASKED_PHONE}</span>}</td>
                      <td className="px-3 py-3 text-ink">{m.quartier}</td>
                      <td className="px-3 py-3">
                        {m.is_bureau ? <Badge tone="brand"><ShieldCheck className="h-3 w-3" />{m.role_association}</Badge> : <span className="text-xs text-ink-muted">Membre</span>}
                      </td>
                      <td className="hidden whitespace-nowrap px-3 py-3 text-ink-muted lg:table-cell">{formatDate(m.date_adhesion)}</td>
                      <td className="px-3 py-3">
                        {m.sync_status === 'pending' ? <Badge tone="warn"><CloudOff className="h-3 w-3" /> En attente</Badge> : <Badge tone="brand">Synchronisé</Badge>}
                      </td>
                      <td className="pr-4"><ChevronRight className="h-4 w-4 text-ink-muted" /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Mobile : grandes cartes lisibles */}
            <ul className="divide-y divide-cream-card/70 md:hidden">
              {visible.map((m, i) => (
                <li key={m.id}>
                  <button onClick={() => setSelected(m.id)} className={cn('flex w-full items-center gap-3.5 px-4 py-4 text-left active:bg-brand-50/60', i % 2 === 1 && 'bg-cream/40')}>
                    <Avatar member={m} size={50} />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-base font-bold text-ink">{fullName(m)}</p>
                      <p className="mt-0.5 truncate text-sm text-ink-muted">{m.quartier}</p>
                      <p className="mt-0.5 truncate text-sm font-medium tabular-nums text-ink">{m.telephone || MASKED_PHONE}</p>
                      {(m.is_bureau || m.sync_status === 'pending') && (
                        <div className="mt-1.5 flex flex-wrap gap-1.5">
                          {m.is_bureau && <Badge tone="brand">{m.role_association}</Badge>}
                          {m.sync_status === 'pending' && <Badge tone="warn">En attente</Badge>}
                        </div>
                      )}
                    </div>
                    <ChevronRight className="h-5 w-5 shrink-0 text-ink-muted" />
                  </button>
                </li>
              ))}
            </ul>

            {filtered.length > limit && (
              <div className="border-t border-cream-card p-4 text-center">
                <button className="btn-secondary w-full sm:w-auto" onClick={() => setLimit((l) => l + PAGE)}>
                  Afficher plus ({filtered.length - limit} restants)
                </button>
              </div>
            )}
          </>
        )}
      </Card>

      {selected && <MemberModal key={selected} memberId={selected} onClose={() => setSelected(null)} />}
    </div>
  );
}
