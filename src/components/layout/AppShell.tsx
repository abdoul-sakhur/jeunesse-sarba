'use client';

import { useEffect, useState, type ReactNode } from 'react';
import { useRouter } from 'next/navigation';
import { Loader2 } from 'lucide-react';
import { useApp } from '@/components/providers/AppProvider';
import { BrandLogo } from '@/components/ui';
import { Sidebar } from './Sidebar';
import { Header } from './Header';
import { MobileNav } from './MobileNav';

/**
 * Cadre applicatif protégé par session :
 * - Toute la plateforme nécessite une connexion active (seule /inscrire est publique).
 * - Redirige automatiquement vers /connexion si aucune session n'est active.
 */
export function AppShell({ children }: { children: ReactNode }) {
  const { session, ready } = useApp();
  const router = useRouter();
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    if (ready && !session.isBureau) {
      router.replace('/connexion');
    }
  }, [ready, session.isBureau, router]);

  if (!ready || !session.isBureau) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-3 bg-cream p-6 text-ink-muted">
        <BrandLogo size={68} />
        <div className="flex items-center gap-2 text-sm font-medium">
          <Loader2 className="h-4 w-4 animate-spin text-brand" />
          {ready ? 'Redirection vers la connexion…' : 'Vérification de la session…'}
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-cream lg:p-4 xl:p-5">
      <div className="mx-auto flex min-h-screen max-w-[1680px] overflow-hidden bg-cream-light lg:h-[calc(100vh-2rem)] lg:min-h-0 lg:rounded-frame lg:border lg:border-cream-border lg:shadow-frame xl:h-[calc(100vh-2.5rem)]">
        <Sidebar open={menuOpen} onClose={() => setMenuOpen(false)} />
        <div className="flex min-w-0 flex-1 flex-col overflow-x-hidden bg-[#F9FBF9] lg:overflow-y-auto lg:scrollbar-thin">
          <Header onMenu={() => setMenuOpen(true)} />
          <main className="w-full min-w-0 flex-1 px-3.5 pb-24 pt-4 sm:px-6 sm:pt-6 lg:px-8 lg:py-7">{children}</main>
        </div>
      </div>
      <MobileNav />
    </div>
  );
}
