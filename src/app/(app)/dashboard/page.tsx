'use client';

import Link from 'next/link';
import { useMemo, useState, type ReactNode } from 'react';
import {
  ArrowDownRight, ArrowUpRight, CheckCircle2, ChevronRight, MapPin, ShieldCheck, Sparkles, UserPlus, Users,
} from 'lucide-react';
import { useApp } from '@/components/providers/AppProvider';
import { useMembers } from '@/hooks/useMembers';
import { CHART_GREENS, ROLE_TITLES } from '@/lib/constants';
import { cn } from '@/lib/cn';
import { formatDate, fullName, percent } from '@/lib/format';
import { presentMember } from '@/lib/privacy';
import { computeStats } from '@/lib/stats';
import { DonutChart, type ActiveSegment, type Segment } from '@/components/charts';
import { Avatar, Badge, Card, CardHeader, EmptyState, PageLoader } from '@/components/ui';
import { MemberModal } from '@/components/members/MemberModal';

function KpiCard({
  icon, label, value, footer, tone = 'brand', href,
}: {
  icon: ReactNode; label: string; value: ReactNode; footer: ReactNode; tone?: 'brand' | 'warn'; href?: string;
}) {
  const body = (
    <div className={cn('card group h-full p-5 transition', href && 'hover:-translate-y-0.5 hover:border-brand/40')}>
      <div className="flex items-start justify-between">
        <div className={cn('grid h-11 w-11 place-items-center rounded-2xl', tone === 'brand' ? 'bg-brand-50 text-brand' : 'bg-warn-50 text-warn')}>
          {icon}
        </div>
        {href && <ChevronRight className="h-4 w-4 text-ink-muted transition group-hover:translate-x-0.5 group-hover:text-brand" />}
      </div>
      <p className="mt-4 text-xs font-semibold text-ink-muted">{label}</p>
      <p className="mt-1 font-display text-3xl font-extrabold tracking-tight text-ink">{value}</p>
      <div className="mt-3 text-xs text-ink-muted">{footer}</div>
    </div>
  );
  return href ? <Link href={href}>{body}</Link> : body;
}

function Legend({
  items, ring, active, onActive, total,
}: {
  items: Segment[]; ring: number; active: ActiveSegment | null; onActive: (a: ActiveSegment | null) => void; total: number;
}) {
  return (
    <ul className="space-y-1">
      {items.map((s, i) => {
        const isActive = active?.ring === ring && active.index === i;
        return (
          <li
            key={s.label}
            onMouseEnter={() => onActive({ ring, index: i })}
            onMouseLeave={() => onActive(null)}
            className={cn('flex cursor-default items-center gap-2.5 rounded-lg px-2 py-1.5 text-xs transition', isActive && 'bg-cream')}
          >
            <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: s.color }} />
            <span className="flex-1 truncate font-medium text-ink">{s.label}</span>
            <span className="font-bold text-ink">{s.value}</span>
            <span className="w-10 text-right text-ink-muted">{percent(s.value, total)}%</span>
          </li>
        );
      })}
    </ul>
  );
}

export default function DashboardPage() {
  const { session } = useApp();
  const { members, loading } = useMembers();
  const stats = useMemo(() => computeStats(members), [members]);
  const [qActive, setQActive] = useState<ActiveSegment | null>(null);
  const [sActive, setSActive] = useState<ActiveSegment | null>(null);
  const [selected, setSelected] = useState<string | null>(null);

  const quartierSegments: Segment[] = useMemo(() => {
    const top = stats.byQuartier.slice(0, 7);
    const rest = stats.byQuartier.slice(7).reduce((s, x) => s + x.value, 0);
    const segs = top.map((q, i) => ({ label: q.label, value: q.value, color: CHART_GREENS[i % CHART_GREENS.length] }));
    if (rest > 0) segs.push({ label: 'Autres quartiers', value: rest, color: '#C5D4C5' });
    return segs;
  }, [stats.byQuartier]);

  const statusRing: Segment[] = [
    { label: 'Membres du bureau', value: stats.bureauCount, color: '#165B29' },
    { label: 'Membres simples', value: stats.membresCount, color: '#A9DA9D' },
  ];
  const sourceRing: Segment[] = [
    { label: 'Inscription terrain (bureau)', value: stats.sourceBureau, color: '#5BA829' },
    { label: 'Auto-inscription QR / lien', value: stats.sourceQr, color: '#D4ECCE' },
  ];

  if (loading) return <PageLoader />;

  const delta = stats.thisMonth - stats.lastMonth;
  const deltaPct = stats.lastMonth ? Math.round((delta / stats.lastMonth) * 100) : stats.thisMonth ? 100 : 0;

  return (
    <div className="space-y-6">
      {/* Bandeau d'accueil */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="font-display text-2xl font-extrabold text-ink">UNION DES JEUNES SARBA</h2>
        </div>
        <Link href="/inscription?tab=form" className="btn-primary self-start sm:self-auto">
          <UserPlus className="h-4 w-4" /> Nouvelle inscription
        </Link>
      </div>

      {/* KPIs */}
      <div className="grid gap-4 sm:grid-cols-3">
        <KpiCard
          icon={<Users className="h-5 w-5" />}
          label="Total membres recensés"
          value={stats.total}
          footer={
            <span className="flex items-center gap-1.5">
              <span className={cn('inline-flex items-center gap-0.5 rounded-full px-1.5 py-0.5 text-[11px] font-bold', delta >= 0 ? 'bg-brand-50 text-brand-700' : 'bg-danger-50 text-danger-700')}>
                {delta >= 0 ? <ArrowUpRight className="h-3 w-3" /> : <ArrowDownRight className="h-3 w-3" />}
                {deltaPct > 0 ? '+' : ''}{deltaPct}%
              </span>
              +{stats.thisMonth} ce mois (vs {stats.lastMonth})
            </span>
          }
        />
        <KpiCard
          icon={<MapPin className="h-5 w-5" />}
          label="Quartiers couverts"
          value={stats.quartiersCount}
          footer={stats.byQuartier[0] ? <>En tête : <strong className="text-ink">{stats.byQuartier[0].label}</strong> ({stats.byQuartier[0].value})</> : 'Aucun quartier'}
        />
        <KpiCard
          icon={<ShieldCheck className="h-5 w-5" />}
          label="Membres du bureau"
          tone={stats.vacantPosts.length ? 'warn' : 'brand'}
          value={<>{stats.postsFilled}<span className="text-lg text-ink-muted">/4</span></>}
          href="/bureau"
          footer={
            stats.vacantPosts.length ? (
              <span className="font-semibold text-warn-700">Vacant : {stats.vacantPosts.map((r) => ROLE_TITLES[r]).join(', ')}</span>
            ) : (
              <span className="flex items-center gap-1 font-semibold text-brand-700"><CheckCircle2 className="h-3.5 w-3.5" /> 4/4 postes pourvus</span>
            )
          }
        />
      </div>

      {/* Graphiques */}
      <div className="grid gap-4 xl:grid-cols-2">
        <Card>
          <CardHeader title="Répartition des effectifs par quartier" subtitle={`${stats.total} membres · ${stats.quartiersCount} quartiers`} icon={<MapPin className="h-4 w-4" />} />
          <div className="grid items-center gap-4 p-5 sm:grid-cols-[220px_1fr]">
            <div className="mx-auto w-full max-w-[220px]">
              <DonutChart rings={[quartierSegments]} active={qActive} onActiveChange={setQActive} centerValue={stats.total} centerTitle="membres" />
            </div>
            {quartierSegments.length ? (
              <Legend items={quartierSegments} ring={0} active={qActive} onActive={setQActive} total={stats.total} />
            ) : (
              <EmptyState icon={<MapPin className="h-5 w-5" />} title="Aucune donnée" />
            )}
          </div>
        </Card>

        <Card>
          <CardHeader title="Statut & source d’inscription" subtitle="Anneau extérieur : statut · Anneau intérieur : source" icon={<Sparkles className="h-4 w-4" />} />
          <div className="grid items-center gap-4 p-5 sm:grid-cols-[220px_1fr]">
            <div className="mx-auto w-full max-w-[220px]">
              <DonutChart rings={[statusRing, sourceRing]} thickness={20} active={sActive} onActiveChange={setSActive} centerValue={stats.total} centerTitle="inscrits" />
            </div>
            <div className="space-y-3">
              <div>
                <p className="mb-1 px-2 text-[10px] font-bold uppercase tracking-wide text-ink-muted">Statut</p>
                <Legend items={statusRing} ring={0} active={sActive} onActive={setSActive} total={stats.total} />
              </div>
              <div>
                <p className="mb-1 px-2 text-[10px] font-bold uppercase tracking-wide text-ink-muted">Source</p>
                <Legend items={sourceRing} ring={1} active={sActive} onActive={setSActive} total={stats.total} />
              </div>
            </div>
          </div>
        </Card>
      </div>

      {/* Derniers inscrits */}
      <Card>
        <CardHeader
          title="Derniers inscrits"
          subtitle="Les 5 adhésions les plus récentes"
          icon={<UserPlus className="h-4 w-4" />}
          action={<Link href="/annuaire" className="text-xs font-semibold text-brand hover:underline">Voir tout</Link>}
        />
        <ul className="divide-y divide-cream-card/70">
          {stats.recent.map((raw, i) => {
            const m = presentMember(raw, session.isBureau);
            return (
              <li key={m.id}>
                <button onClick={() => setSelected(m.id)} className={cn('flex w-full items-center gap-3 px-5 py-3 text-left transition hover:bg-cream-light', i % 2 === 1 && 'bg-cream/30')}>
                  <Avatar member={m} size={38} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-ink">{fullName(m)}</p>
                    <p className="truncate text-xs text-ink-muted">{m.quartier}</p>
                  </div>
                  <div className="text-right">
                    <p className="text-xs font-medium text-ink">{formatDate(m.date_adhesion)}</p>
                    {m.sync_status === 'pending' && <Badge tone="warn" className="mt-0.5">En attente</Badge>}
                  </div>
                </button>
              </li>
            );
          })}
          {!stats.recent.length && <EmptyState icon={<Users className="h-5 w-5" />} title="Aucun membre" description="Commencez le recensement depuis l’onglet Inscription." />}
        </ul>
      </Card>

      {selected && <MemberModal key={selected} memberId={selected} onClose={() => setSelected(null)} />}
    </div>
  );
}
