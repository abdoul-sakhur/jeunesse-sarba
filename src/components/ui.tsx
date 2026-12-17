'use client';

import { useEffect, type ReactNode } from 'react';
import Link from 'next/link';
import { Loader2, Lock, X } from 'lucide-react';
import { cn } from '@/lib/cn';
import { initials } from '@/lib/format';
import type { LocalMember } from '@/lib/types';

export function Card({ className, children }: { className?: string; children: ReactNode }) {
  return <div className={cn('card min-w-0', className)}>{children}</div>;
}

export function BrandLogo({ size = 44, className }: { size?: number; className?: string }) {
  return (
    <img
      src="/logo.jpg"
      alt="UNION DES JEUNES SARBA"
      width={size}
      height={size}
      style={{ width: size, height: size }}
      className={cn('shrink-0 rounded-2xl bg-white object-contain p-1 shadow-sm ring-1 ring-cream-card', className)}
    />
  );
}

export function CardHeader({
  title,
  subtitle,
  icon,
  action,
}: {
  title: ReactNode;
  subtitle?: ReactNode;
  icon?: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div className="flex items-start justify-between gap-3 border-b border-cream-card/70 px-5 py-4">
      <div className="flex min-w-0 items-center gap-3">
        {icon && <div className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-brand-50 text-brand">{icon}</div>}
        <div className="min-w-0">
          <h3 className="break-words font-display text-[15px] font-bold leading-snug text-ink">{title}</h3>
          {subtitle && <p className="break-words text-xs text-ink-muted">{subtitle}</p>}
        </div>
      </div>
      {action}
    </div>
  );
}

export type Tone = 'brand' | 'warn' | 'danger' | 'neutral' | 'cream' | 'dark';

const TONES: Record<Tone, string> = {
  brand: 'bg-brand-50 text-brand-700 ring-brand/20',
  warn: 'bg-warn-50 text-warn-700 ring-warn/30',
  danger: 'bg-danger-50 text-danger-700 ring-danger/25',
  neutral: 'bg-white text-ink-muted ring-cream-card',
  cream: 'bg-cream text-ink ring-cream-border',
  dark: 'bg-ink text-cream ring-ink',
};

export function Badge({ tone = 'neutral', children, className }: { tone?: Tone; children: ReactNode; className?: string }) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-0.5 text-[11px] font-semibold ring-1 ring-inset',
        TONES[tone],
        className,
      )}
    >
      {children}
    </span>
  );
}

export function Avatar({
  member,
  size = 40,
  className,
}: {
  member: Pick<LocalMember, 'nom' | 'prenoms' | 'photo_url'> & { photo_data?: string | null };
  size?: number;
  className?: string;
}) {
  const src = member.photo_data || member.photo_url;
  const style = { width: size, height: size, fontSize: Math.max(10, size * 0.36) };
  if (src) {
    return (
      <img
        src={src}
        alt=""
        style={style}
        className={cn('shrink-0 rounded-full object-cover ring-2 ring-white', className)}
      />
    );
  }
  return (
    <div
      style={style}
      className={cn(
        'grid shrink-0 place-items-center rounded-full bg-brand-50 font-display font-bold text-brand-700 ring-2 ring-white',
        className,
      )}
    >
      {initials(member) || '?'}
    </div>
  );
}

export function Modal({
  open,
  onClose,
  title,
  subtitle,
  children,
  footer,
  size = 'md',
}: {
  open: boolean;
  onClose: () => void;
  title: ReactNode;
  subtitle?: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
  size?: 'sm' | 'md' | 'lg' | 'xl';
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener('keydown', onKey);
    };
  }, [open, onClose]);

  if (!open) return null;
  const widths = { sm: 'sm:max-w-md', md: 'sm:max-w-xl', lg: 'sm:max-w-3xl', xl: 'sm:max-w-5xl' };
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-6" role="dialog" aria-modal="true">
      <div className="absolute inset-0 bg-ink/40 backdrop-blur-[2px]" onClick={onClose} />
      <div
        className={cn(
          'relative flex max-h-[92vh] w-full flex-col overflow-hidden rounded-t-[24px] border border-cream-card bg-white shadow-frame sm:rounded-[24px]',
          widths[size],
        )}
      >
        <div className="flex items-start justify-between gap-4 border-b border-cream-card/70 px-5 py-4 sm:px-6">
          <div className="min-w-0">
            <h2 className="font-display text-lg font-bold text-ink">{title}</h2>
            {subtitle && <p className="mt-0.5 text-sm text-ink-muted">{subtitle}</p>}
          </div>
          <button onClick={onClose} className="btn-icon" aria-label="Fermer">
            <X className="h-5 w-5" />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto px-5 py-5 sm:px-6">{children}</div>
        {footer && <div className="border-t border-cream-card/70 bg-cream-light px-5 py-3 sm:px-6">{footer}</div>}
      </div>
    </div>
  );
}

export function EmptyState({ icon, title, description, action }: { icon: ReactNode; title: string; description?: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center px-6 py-12 text-center">
      <div className="mb-3 grid h-12 w-12 place-items-center rounded-2xl bg-cream text-brand">{icon}</div>
      <p className="font-display font-bold text-ink">{title}</p>
      {description && <p className="mt-1 max-w-sm text-sm text-ink-muted">{description}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function PageLoader() {
  return (
    <div className="flex h-64 items-center justify-center text-ink-muted">
      <Loader2 className="mr-2 h-5 w-5 animate-spin text-brand" /> Chargement…
    </div>
  );
}

export function RestrictedNotice({ title = 'Accès réservé au bureau exécutif', description }: { title?: string; description?: string }) {
  return (
    <Card className="mx-auto max-w-xl">
      <EmptyState
        icon={<Lock className="h-6 w-6" />}
        title={title}
        description={
          description ??
          'Cette section est réservée au bureau exécutif. Connectez-vous pour y accéder.'
        }
        action={
          <Link href="/connexion" className="btn-primary">
            Connexion bureau
          </Link>
        }
      />
    </Card>
  );
}

export function ProgressBar({ value, tone = 'brand' }: { value: number; tone?: 'brand' | 'warn' }) {
  return (
    <div className="h-2 w-full overflow-hidden rounded-full bg-cream">
      <div
        className={cn('h-full rounded-full transition-all duration-700', tone === 'brand' ? 'bg-brand' : 'bg-warn')}
        style={{ width: `${Math.min(100, Math.max(0, value))}%` }}
      />
    </div>
  );
}
