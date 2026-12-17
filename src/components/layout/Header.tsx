'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  AlertTriangle, ChevronDown, Cloud, CloudOff, Eye, Loader2, LogIn, LogOut, Menu, RefreshCw, RotateCcw, ShieldCheck, Wifi, WifiOff,
} from 'lucide-react';
import { cn } from '@/lib/cn';
import { relativeTime } from '@/lib/format';
import { retryFailed } from '@/lib/repository';
import { useApp } from '@/components/providers/AppProvider';

const TITLES: Record<string, { title: string; subtitle: string }> = {
  '/dashboard': { title: 'Tableau de bord', subtitle: "Vue d'ensemble du recensement de l'association" },
  '/annuaire': { title: 'Liste des membres', subtitle: 'Membres inscrits et fiches individuelles' },
  '/bureau': { title: 'Espace Bureau Exécutif', subtitle: 'Organigramme statutaire' },
  '/inscription': { title: 'Inscription & QR Code', subtitle: 'Kit terrain et formulaire d’adhésion' },
  '/export': { title: 'Export PDF Quartiers', subtitle: "Feuilles d'émargement officielles" },
};

function useClickOutside(onOutside: () => void) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) onOutside();
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, [onOutside]);
  return ref;
}

function Dropdown({ open, children }: { open: boolean; children: ReactNode }) {
  if (!open) return null;
  return (
    <div className="absolute right-0 top-[calc(100%+8px)] z-40 w-[300px] rounded-2xl border border-cream-card bg-white p-4 shadow-frame">{children}</div>
  );
}

function NetworkIndicator() {
  const { sync, mode } = useApp();
  const [open, setOpen] = useState(false);
  const ref = useClickOutside(() => setOpen(false));
  const { online, syncing, pendingCount, failedCount } = sync;

  return (
    <div ref={ref} className="relative">
      <button
        onClick={() => setOpen((o) => !o)}
        className={cn(
          'flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-semibold transition',
          online ? 'border-brand/25 bg-brand-50 text-brand-700' : 'border-warn/40 bg-warn-50 text-warn-700',
        )}
      >
        {syncing ? (
          <Loader2 className="h-3.5 w-3.5 animate-spin" />
        ) : online ? (
          <span className="relative flex h-2 w-2">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-brand opacity-60" />
            <span className="relative inline-flex h-2 w-2 rounded-full bg-brand" />
          </span>
        ) : (
          <WifiOff className="h-3.5 w-3.5" />
        )}
        <span className="hidden sm:inline">{syncing ? 'Synchronisation…' : online ? 'En ligne' : 'Mode Hors-Ligne PWA'}</span>
        {pendingCount > 0 && (
          <span className={cn('rounded-full px-1.5 py-0.5 text-[10px] font-bold text-white', online ? 'bg-brand' : 'bg-warn')}>{pendingCount}</span>
        )}
        {failedCount > 0 && <AlertTriangle className="h-3.5 w-3.5 text-danger" />}
      </button>

      <Dropdown open={open}>
        <div className="flex items-center gap-3">
          <div className={cn('grid h-10 w-10 place-items-center rounded-xl', online ? 'bg-brand-50 text-brand' : 'bg-warn-50 text-warn')}>
            {online ? <Wifi className="h-5 w-5" /> : <WifiOff className="h-5 w-5" />}
          </div>
          <div>
            <p className="font-display text-sm font-bold text-ink">{online ? 'Connecté' : 'Hors-ligne'}</p>
            <p className="text-xs text-ink-muted">
              {mode === 'demo' ? 'Mode démo (serveur simulé)' : 'Supabase'} · Dernière synchro {relativeTime(sync.lastSync)}
            </p>
          </div>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-2">
          <div className="rounded-xl bg-cream-light p-3">
            <p className="text-[10px] font-bold uppercase tracking-wide text-ink-muted">En attente</p>
            <p className="font-display text-xl font-extrabold text-ink">{pendingCount}</p>
          </div>
          <div className="rounded-xl bg-cream-light p-3">
            <p className="text-[10px] font-bold uppercase tracking-wide text-ink-muted">En erreur</p>
            <p className={cn('font-display text-xl font-extrabold', failedCount ? 'text-danger' : 'text-ink')}>{failedCount}</p>
          </div>
        </div>

        {sync.lastError && <p className="mt-3 rounded-lg bg-danger-50 px-3 py-2 text-xs text-danger-700">{sync.lastError}</p>}

        <div className="mt-4 flex flex-col gap-2">
          <button className="btn-primary w-full" disabled={!online || syncing} onClick={() => void sync.syncNow()}>
            <RefreshCw className={cn('h-4 w-4', syncing && 'animate-spin')} /> Synchroniser maintenant
          </button>
          {failedCount > 0 && (
            <button className="btn-secondary w-full" onClick={() => void retryFailed().then(() => sync.syncNow())}>
              <RotateCcw className="h-4 w-4" /> Réessayer les éléments en erreur
            </button>
          )}
          <label className="flex cursor-pointer items-center justify-between rounded-xl border border-cream-card px-3 py-2.5 text-xs font-semibold text-ink">
            <span className="flex items-center gap-2">
              {sync.forcedOffline ? <CloudOff className="h-4 w-4 text-warn" /> : <Cloud className="h-4 w-4 text-brand" />}
              Simuler le mode hors-ligne
            </span>
            <input
              type="checkbox"
              className="h-4 w-4 accent-[#165B29]"
              checked={sync.forcedOffline}
              onChange={(e) => sync.setForcedOffline(e.target.checked)}
            />
          </label>
          {!sync.browserOnline && <p className="text-[11px] text-ink-muted">Le navigateur ne détecte aucun réseau. Vos saisies restent enregistrées sur l’appareil.</p>}
        </div>
      </Dropdown>
    </div>
  );
}

function SessionBadge() {
  const { session, signOut, mode, resetDemo, sync } = useApp();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const ref = useClickOutside(() => setOpen(false));

  const handleSignOut = async () => {
    if (sync.pendingCount > 0 && mode === 'supabase') {
      const ok = window.confirm(
        `${sync.pendingCount} modification(s) ne sont pas encore synchronisées et nécessitent une session bureau. Se déconnecter quand même ?`,
      );
      if (!ok) return;
    }
    await signOut();
    setOpen(false);
    router.replace('/connexion');
  };

  return (
    <div ref={ref} className="relative">
      <button
        onClick={() => setOpen((o) => !o)}
        className={cn(
          'flex items-center gap-2 rounded-full border px-2 py-1 pr-2.5 text-xs font-semibold transition',
          session.isBureau ? 'border-brand bg-brand text-white' : 'border-cream-card bg-white text-ink-muted',
        )}
      >
        <span className={cn('grid h-6 w-6 place-items-center rounded-full', session.isBureau ? 'bg-white/20' : 'bg-cream')}>
          {session.isBureau ? <ShieldCheck className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
        </span>
        <span className="hidden md:inline">{session.isBureau ? 'Membre du Bureau' : 'Vue Publique'}</span>
        <ChevronDown className="h-3.5 w-3.5 opacity-70" />
      </button>

      <Dropdown open={open}>
        {session.isBureau ? (
          <>
            <p className="text-[10px] font-bold uppercase tracking-wide text-ink-muted">Session active</p>
            <p className="mt-1 font-display text-sm font-bold text-ink">Membre du Bureau</p>
            <p className="truncate text-xs text-ink-muted">{session.email}</p>
            {session.connectedAt && (
              <p className="mt-1 text-[11px] text-ink-muted">Connecté {relativeTime(session.connectedAt)}</p>
            )}
            <button className="btn-secondary mt-3 w-full" onClick={() => void handleSignOut()}>
              <LogOut className="h-4 w-4" /> Se déconnecter
            </button>
          </>
        ) : (
          <>
            <p className="text-[10px] font-bold uppercase tracking-wide text-ink-muted">Session active</p>
            <p className="mt-1 font-display text-sm font-bold text-ink">Vue Publique</p>
            <p className="mt-2 text-xs text-ink-muted">
              Les coordonnées des membres sont masquées. Seul le formulaire d’auto-inscription est accessible.
            </p>
            <Link href="/connexion" className="btn-primary mt-3 w-full" onClick={() => setOpen(false)}>
              <LogIn className="h-4 w-4" /> Connexion bureau
            </Link>
          </>
        )}
        {mode === 'demo' && (
          <button
            className="btn-ghost mt-2 w-full text-xs"
            onClick={() => {
              if (window.confirm('Réinitialiser toutes les données de démonstration ?')) void resetDemo().then(() => setOpen(false));
            }}
          >
            <RotateCcw className="h-3.5 w-3.5" /> Réinitialiser la démo
          </button>
        )}
      </Dropdown>
    </div>
  );
}

export function Header({ onMenu }: { onMenu: () => void }) {
  const pathname = usePathname();
  const key = Object.keys(TITLES).find((k) => pathname === k || pathname.startsWith(`${k}/`));
  const meta = key ? TITLES[key] : { title: 'UNION DES JEUNES SARBA', subtitle: '' };

  return (
    <header className="safe-top sticky top-0 z-30 flex items-center gap-3 border-b border-cream-border/70 bg-cream-light/90 px-4 pb-3 backdrop-blur-md sm:px-6 lg:bg-white/75 lg:px-8 lg:py-4">
      <button onClick={onMenu} className="btn-icon -ml-1 lg:hidden" aria-label="Ouvrir le menu">
        <Menu className="h-5 w-5" />
      </button>
      <div className="min-w-0 flex-1">
        <h1 className="truncate font-display text-lg font-extrabold text-ink sm:text-xl">{meta.title}</h1>
        <p className="hidden truncate text-xs text-ink-muted sm:block">{meta.subtitle}</p>
      </div>
      <NetworkIndicator />
      <SessionBadge />
    </header>
  );
}
