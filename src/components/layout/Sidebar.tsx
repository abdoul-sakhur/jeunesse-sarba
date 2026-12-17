'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { FileDown, LayoutDashboard, Lock, QrCode, ShieldCheck, Users, X, CloudOff, CheckCircle2 } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { cn } from '@/lib/cn';
import { useApp } from '@/components/providers/AppProvider';
import { BrandLogo } from '@/components/ui';

interface NavItem {
  href: string;
  label: string;
  icon: LucideIcon;
  restricted?: boolean;
}

export const NAV_ITEMS: NavItem[] = [
  { href: '/dashboard', label: 'Tableau de bord', icon: LayoutDashboard },
  { href: '/annuaire', label: 'Liste des membres', icon: Users },
  { href: '/bureau', label: 'Espace Bureau', icon: ShieldCheck, restricted: true },
  { href: '/inscription', label: 'Inscription & QR Code', icon: QrCode },
  { href: '/export', label: 'Export PDF Quartiers', icon: FileDown, restricted: true },
];

export function Sidebar({ open, onClose }: { open: boolean; onClose: () => void }) {
  const pathname = usePathname();
  const { session, sync, mode } = useApp();

  return (
    <>
      {/* Overlay mobile */}
      <div
        className={cn('fixed inset-0 z-40 bg-ink/30 backdrop-blur-[1px] transition-opacity lg:hidden', open ? 'opacity-100' : 'pointer-events-none opacity-0')}
        onClick={onClose}
      />
      <aside
        className={cn(
          'fixed inset-y-0 left-0 z-50 flex w-[280px] flex-col border-r border-cream-border bg-cream-light transition-transform duration-300 lg:static lg:z-auto lg:translate-x-0',
          open ? 'translate-x-0 shadow-frame' : '-translate-x-full',
        )}
      >
        {/* Logo */}
        <div className="flex items-center justify-between px-5 pb-4 pt-6">
          <Link href="/dashboard" className="flex items-center gap-3" onClick={onClose}>
            <BrandLogo size={46} />
            <div className="leading-tight">
              <p className="font-display text-[13px] font-extrabold leading-tight text-ink">UNION DES JEUNES SARBA</p>
              <p className="text-[11px] font-medium text-ink-muted">Côte d&apos;Ivoire</p>
            </div>
          </Link>
          <button onClick={onClose} className="btn-icon lg:hidden" aria-label="Fermer le menu">
            <X className="h-5 w-5" />
          </button>
        </div>

        <p className="px-6 pb-2 pt-3 text-[11px] font-bold uppercase tracking-[0.14em] text-ink-muted/70">Navigation</p>
        <nav className="flex-1 space-y-1.5 overflow-y-auto px-3 scrollbar-thin">
          {NAV_ITEMS.map((item) => {
            const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
            const locked = item.restricted && !session.isBureau;
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={onClose}
                className={cn(
                  'group flex items-center gap-3 rounded-xl px-3.5 py-3 text-base transition sm:py-2.5 sm:text-sm',
                  active ? 'bg-brand/[0.12] font-bold text-brand' : 'font-medium text-ink-muted hover:bg-white hover:text-ink',
                )}
              >
                <Icon className={cn('h-5 w-5 shrink-0 sm:h-[18px] sm:w-[18px]', active ? 'text-brand' : 'text-ink-muted group-hover:text-ink')} />
                <span className="flex-1 truncate">{item.label}</span>
                {locked && <Lock className="h-3.5 w-3.5 text-ink-muted/60" />}
              </Link>
            );
          })}
        </nav>

        {/* Carte état hors-ligne */}
        <div className="m-4 rounded-2xl border border-cream-border bg-white p-4">
          <div className="flex items-center gap-2">
            {sync.online ? <CheckCircle2 className="h-4 w-4 text-brand" /> : <CloudOff className="h-4 w-4 text-warn" />}
            <p className="text-xs font-bold text-ink">{sync.online ? 'Prêt pour le terrain' : 'Mode hors-ligne actif'}</p>
          </div>
          <p className="mt-1.5 text-xs leading-relaxed text-ink-muted">
            {sync.pendingCount > 0
              ? `${sync.pendingCount} opération(s) en attente — synchronisation automatique au retour du réseau.`
              : 'Les inscriptions fonctionnent sans connexion et se synchronisent automatiquement.'}
          </p>
          {mode === 'demo' && (
            <p className="mt-2 rounded-lg bg-cream px-2 py-1 text-[10px] font-semibold text-ink-muted">Mode démonstration (données locales)</p>
          )}
        </div>
      </aside>
    </>
  );
}
