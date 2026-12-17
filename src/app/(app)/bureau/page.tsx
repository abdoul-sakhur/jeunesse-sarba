'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { Crown, Lock, Megaphone, PenLine, Search, ShieldCheck, UserMinus, UserPlus, Wallet } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { useApp } from '@/components/providers/AppProvider';
import { useMembers } from '@/hooks/useMembers';
import { ROLE_TITLES } from '@/lib/constants';
import { cn } from '@/lib/cn';
import { formatDate, fullName } from '@/lib/format';
import { MASKED_PHONE, searchable } from '@/lib/normalize';
import { presentMember } from '@/lib/privacy';
import { assignRole, revokeRole } from '@/lib/repository';
import type { BureauRole, LocalMember } from '@/lib/types';
import { Avatar, Badge, Card, CardHeader, Modal, PageLoader } from '@/components/ui';

interface Post {
  role: BureauRole;
  title: string;
  description: string;
  icon: LucideIcon;
}

const POSTS: Post[] = [
  { role: 'Président', title: 'Président(e)', description: "Représente l'association, préside le bureau et les assemblées.", icon: Crown },
  { role: 'Secrétaire', title: 'Secrétaire Général(e)', description: 'Tient les registres, les procès-verbaux et les feuilles d’émargement.', icon: PenLine },
  { role: 'Trésorier', title: 'Trésorier(ère)', description: 'Gère les finances et (V2) le suivi des cotisations.', icon: Wallet },
  { role: 'Porte-parole', title: 'Porte-parole', description: 'Assure la communication interne et externe de l’association.', icon: Megaphone },
];

function PostCard({ post, holder, isBureau, onAssign, onRevoke, featured }: {
  post: Post; holder?: LocalMember; isBureau: boolean; onAssign: () => void; onRevoke: () => void; featured?: boolean;
}) {
  const Icon = post.icon;
  return (
    <div className={cn('card relative w-full p-5 transition', featured && 'border-brand/40 shadow-[0_18px_40px_-24px_rgba(15,174,102,0.6)]', !holder && 'border-dashed border-warn/50')}>
      <div className="flex items-center gap-3">
        <div className={cn('grid h-10 w-10 place-items-center rounded-xl', featured ? 'bg-brand text-white' : 'bg-brand-50 text-brand')}>
          <Icon className="h-5 w-5" />
        </div>
        <div className="min-w-0">
          <p className="font-display text-sm font-extrabold text-ink">{post.title}</p>
          <p className="line-clamp-1 text-[11px] text-ink-muted">{post.description}</p>
        </div>
      </div>

      <div className="mt-4 rounded-xl bg-cream-light p-3">
        {holder ? (
          <div className="flex items-center gap-3">
            <Avatar member={holder} size={44} />
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-bold text-ink">{fullName(holder)}</p>
              <p className="truncate text-xs text-ink-muted">{holder.quartier} · {holder.telephone || MASKED_PHONE}</p>
              <p className="text-[11px] text-ink-muted">Membre depuis le {formatDate(holder.date_adhesion)}</p>
            </div>
          </div>
        ) : (
          <div className="flex items-center gap-3 py-1.5">
            <div className="grid h-11 w-11 place-items-center rounded-full border-2 border-dashed border-warn/60 text-warn">?</div>
            <div>
              <p className="text-sm font-bold text-warn-700">Poste vacant</p>
              <p className="text-xs text-ink-muted">Aucun titulaire assigné</p>
            </div>
          </div>
        )}
      </div>

      {isBureau ? (
        <div className="mt-3 flex gap-2">
          <button className="btn-primary flex-1 px-3 py-2 text-xs" onClick={onAssign}>
            <UserPlus className="h-3.5 w-3.5" /> {holder ? 'Changer' : 'Assigner'}
          </button>
          {holder && (
            <button className="btn-secondary px-3 py-2 text-xs text-danger" onClick={onRevoke}>
              <UserMinus className="h-3.5 w-3.5" /> Révoquer
            </button>
          )}
        </div>
      ) : null}
    </div>
  );
}

function AssignModal({ post, members, onClose }: { post: Post; members: LocalMember[]; onClose: () => void }) {
  const [q, setQ] = useState('');
  const [busy, setBusy] = useState(false);
  const list = useMemo(() => {
    const n = searchable(q);
    return members
      .filter((m) => m.role_association !== post.role)
      .filter((m) => !n || searchable(`${m.nom} ${m.prenoms} ${m.quartier} ${m.member_code}`).includes(n))
      .sort((a, b) => a.nom.localeCompare(b.nom, 'fr'))
      .slice(0, 60);
  }, [members, q, post.role]);

  const choose = async (m: LocalMember) => {
    const warn = m.is_bureau ? `\n\nAttention : ${fullName(m)} occupe actuellement le poste « ${ROLE_TITLES[m.role_association]} », qui deviendra vacant.` : '';
    if (!window.confirm(`Assigner ${fullName(m)} au poste « ${post.title} » ?${warn}`)) return;
    setBusy(true);
    try {
      await assignRole(m.id, post.role);
      onClose();
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal open onClose={onClose} title={`Assigner : ${post.title}`} subtitle="Sélectionnez un membre dans la liste">
      <div className="relative mb-3">
        <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" />
        <input autoFocus className="input pl-10" placeholder="Rechercher un membre…" value={q} onChange={(e) => setQ(e.target.value)} />
      </div>
      <ul className="max-h-[50vh] divide-y divide-cream-card/70 overflow-y-auto rounded-xl border border-cream-card">
        {list.map((m) => (
          <li key={m.id}>
            <button disabled={busy} onClick={() => void choose(m)} className="flex w-full items-center gap-3 px-4 py-2.5 text-left transition hover:bg-brand-50/60">
              <Avatar member={m} size={36} />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold text-ink">{fullName(m)}</p>
                <p className="truncate text-xs text-ink-muted">{m.member_code} · {m.quartier}</p>
              </div>
              {m.is_bureau && <Badge tone="brand">{m.role_association}</Badge>}
            </button>
          </li>
        ))}
        {!list.length && <li className="px-4 py-6 text-center text-sm text-ink-muted">Aucun membre trouvé.</li>}
      </ul>
    </Modal>
  );
}

export default function BureauPage() {
  const { session } = useApp();
  const { members, loading } = useMembers();
  const [assigning, setAssigning] = useState<Post | null>(null);

  const holders = useMemo(() => {
    const map = {} as Record<BureauRole, LocalMember | undefined>;
    members.forEach((m) => {
      if (m.role_association !== 'Membre') map[m.role_association] = presentMember(m, session.isBureau);
    });
    return map;
  }, [members, session.isBureau]);

  if (loading) return <PageLoader />;

  const revoke = async (post: Post) => {
    const h = holders[post.role];
    if (h && window.confirm(`Révoquer ${fullName(h)} du poste « ${post.title} » ? Il/elle redeviendra simple membre.`)) await revokeRole(h.id);
  };
  const filled = POSTS.filter((p) => holders[p.role]).length;
  const [president, ...others] = POSTS;

  return (
    <div className="space-y-6">
      {!session.isBureau && (
        <div className="flex flex-col gap-3 rounded-2xl border border-cream-border bg-white px-5 py-4 sm:flex-row sm:items-center">
          <Lock className="h-5 w-5 shrink-0 text-warn" />
          <p className="flex-1 text-sm text-ink-muted">
            <strong className="text-ink">Accès restreint.</strong> L’organigramme est consultable publiquement ; l’attribution des postes est réservée aux membres du bureau authentifiés.
          </p>
          <Link href="/connexion" className="btn-primary">Connexion bureau</Link>
        </div>
      )}

      <Card>
        <CardHeader
          title="Organigramme du bureau exécutif"
          subtitle="4 postes statutaires — un titulaire unique par poste"
          icon={<ShieldCheck className="h-4 w-4" />}
          action={<Badge tone={filled === 4 ? 'brand' : 'warn'}>{filled}/4 postes pourvus</Badge>}
        />
        <div className="p-5 sm:p-8">
          <div className="mx-auto max-w-sm">
            <PostCard post={president} holder={holders[president.role]} isBureau={session.isBureau} featured onAssign={() => setAssigning(president)} onRevoke={() => void revoke(president)} />
          </div>
          {/* Connecteurs */}
          <div className="relative mx-auto hidden h-10 max-w-4xl md:block" aria-hidden>
            <div className="absolute left-1/2 top-0 h-5 w-px bg-brand/40" />
            <div className="absolute left-[16.66%] right-[16.66%] top-5 h-px bg-brand/40" />
            <div className="absolute left-[16.66%] top-5 h-5 w-px bg-brand/40" />
            <div className="absolute left-1/2 top-5 h-5 w-px bg-brand/40" />
            <div className="absolute right-[16.66%] top-5 h-5 w-px bg-brand/40" />
          </div>
          <div className="mt-4 grid gap-4 md:mt-0 md:grid-cols-3">
            {others.map((p) => (
              <PostCard key={p.role} post={p} holder={holders[p.role]} isBureau={session.isBureau} onAssign={() => setAssigning(p)} onRevoke={() => void revoke(p)} />
            ))}
          </div>
        </div>
      </Card>

      {assigning && session.isBureau && <AssignModal post={assigning} members={members} onClose={() => setAssigning(null)} />}
    </div>
  );
}
