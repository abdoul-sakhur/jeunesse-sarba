'use client';

import { Suspense, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { ClipboardList, QrCode } from 'lucide-react';
import { useApp } from '@/components/providers/AppProvider';
import { cn } from '@/lib/cn';
import { Card, CardHeader, PageLoader } from '@/components/ui';
import { QrKit } from '@/components/register/QrKit';
import { RegistrationForm } from '@/components/members/RegistrationForm';

type Tab = 'kit' | 'form';

export default function InscriptionPage() {
  return (
    <Suspense fallback={<PageLoader />}>
      <InscriptionView />
    </Suspense>
  );
}

function InscriptionView() {
  const params = useSearchParams();
  const { session } = useApp();
  const fromUrl = params.get('tab');
  const [tab, setTab] = useState<Tab | null>(fromUrl === 'form' || fromUrl === 'kit' ? fromUrl : null);
  const current: Tab = tab ?? (session.isBureau ? 'form' : 'form');

  const tabs: { id: Tab; label: string; icon: typeof QrCode }[] = [
    { id: 'form', label: 'Formulaire d’inscription', icon: ClipboardList },
    { id: 'kit', label: 'Partage & QR Code', icon: QrCode },
  ];

  return (
    <div className="space-y-5">
      <div className="inline-flex w-full gap-1 rounded-2xl border border-cream-card bg-white p-1.5 sm:w-auto">
        {tabs.map((t) => (
          <button
            key={t.id}
            onClick={() => setTab(t.id)}
            className={cn(
              'flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold transition sm:flex-none',
              current === t.id ? 'bg-brand/[0.12] text-brand' : 'text-ink-muted hover:text-ink',
            )}
          >
            <t.icon className="h-4 w-4" /> {t.label}
          </button>
        ))}
      </div>

      {current === 'kit' ? (
        <QrKit />
      ) : (
        <Card className="mx-auto max-w-2xl">
          <CardHeader
            title={session.isBureau ? 'Inscrire un nouveau membre' : 'Formulaire d’adhésion'}
            subtitle={session.isBureau ? 'Inscription directe par le bureau' : 'Remplissez vos informations ci-dessous'}
            icon={<ClipboardList className="h-4 w-4" />}
          />
          <div className="p-5 sm:p-6">
            <RegistrationForm />
          </div>
        </Card>
      )}
    </div>
  );
}
