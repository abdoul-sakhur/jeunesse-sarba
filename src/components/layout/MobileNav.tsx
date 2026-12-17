'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { LayoutDashboard, ShieldCheck, UserPlus, Users } from 'lucide-react';
import { cn } from '@/lib/cn';

const ITEMS = [
  { href: '/dashboard', label: 'Accueil', icon: LayoutDashboard },
  { href: '/annuaire', label: 'Membres', icon: Users },
  { href: '/inscription', label: 'Inscrire', icon: UserPlus },
  { href: '/bureau', label: 'Bureau', icon: ShieldCheck },
];

/**
 * Barre de navigation fixe en bas sur mobile :
 * gros boutons + texte lisible pour une navigation intuitive (personnes âgées).
 */
export function MobileNav() {
  const pathname = usePathname();
  return (
    <nav
      aria-label="Navigation principale mobile"
      className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-4 border-t border-cream-border bg-white/95 shadow-[0_-4px_20px_-8px_rgba(15,41,30,0.12)] backdrop-blur-md safe-bottom lg:hidden"
    >
      {ITEMS.map((item) => {
        const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
        const Icon = item.icon;
        return (
          <Link
            key={item.href}
            href={item.href}
            className={cn(
              'relative flex min-h-[64px] flex-col items-center justify-center gap-1 px-1 py-2 text-xs transition',
              active ? 'font-extrabold text-brand' : 'font-semibold text-ink-muted active:bg-cream-light',
            )}
          >
            {active && <span className="absolute inset-x-4 top-0 h-1 rounded-b-full bg-brand" />}
            <Icon className={cn('h-6 w-6', active ? 'text-brand' : 'text-ink-muted')} />
            <span className="truncate">{item.label}</span>
          </Link>
        );
      })}
    </nav>
  );
}
