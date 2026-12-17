'use client';

import Link from 'next/link';
import { CloudOff, Wifi } from 'lucide-react';
import { useApp } from '@/components/providers/AppProvider';
import { RegistrationForm } from '@/components/members/RegistrationForm';
import { BrandLogo } from '@/components/ui';
import { ASSOCIATION_NAME } from '@/lib/constants';

/** Page publique ciblée par le QR code d'auto-inscription (mobile-first, très lisible). */
export default function InscrirePage() {
  const { sync } = useApp();
  return (
    <div className="min-h-screen bg-cream">
      <header className="safe-top bg-brand px-4 pb-16 pt-6 text-white">
        <div className="mx-auto flex max-w-2xl items-center justify-between">
          <div className="flex items-center gap-3">
            <BrandLogo size={48} className="ring-0" />
            <div className="leading-tight">
              <p className="font-display text-base font-extrabold">{ASSOCIATION_NAME}</p>
              <p className="text-xs text-white/85">Formulaire d’adhésion</p>
            </div>
          </div>
          <span className="flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1.5 text-xs font-semibold">
            {sync.online ? <Wifi className="h-3.5 w-3.5" /> : <CloudOff className="h-3.5 w-3.5" />}
            {sync.online ? 'En ligne' : 'Hors-ligne'}
            {sync.pendingCount > 0 && ` · ${sync.pendingCount}`}
          </span>
        </div>
        <div className="mx-auto mt-6 max-w-2xl">
          <h1 className="font-display text-2xl font-extrabold sm:text-3xl">Rejoignez l’association 👋</h1>
          <p className="mt-1 text-base text-white/90 sm:text-sm">Remplissez ce formulaire en 1 minute. Fonctionne même sans internet.</p>
        </div>
      </header>

      <main className="mx-auto -mt-10 max-w-2xl px-4 pb-12">
        <div className="rounded-frame border border-cream-card bg-white p-5 shadow-frame sm:p-7">
          <RegistrationForm />
        </div>
        <p className="mt-6 text-center text-sm">
          <Link href="/connexion" className="font-semibold text-brand hover:underline">Accès membre du bureau</Link>
        </p>
      </main>
    </div>
  );
}
