'use client';

import { useRef } from 'react';
import { QRCodeCanvas, QRCodeSVG } from 'qrcode.react';
import { Download, ShieldCheck } from 'lucide-react';
import { ROLE_TITLES } from '@/lib/constants';
import { formatDateShort } from '@/lib/format';
import type { LocalMember } from '@/lib/types';
import { Avatar, BrandLogo } from '@/components/ui';

/** Carte de membre numérique avec QR code individuel (contient le matricule). */
export function MemberCard({ member }: { member: LocalMember }) {
  const hiddenRef = useRef<HTMLDivElement>(null);
  const isTemp = member.member_code.startsWith('TMP-');

  const downloadQr = () => {
    const canvas = hiddenRef.current?.querySelector('canvas');
    if (!canvas) return;
    const a = document.createElement('a');
    a.href = canvas.toDataURL('image/png');
    a.download = `qr-${member.member_code}.png`;
    a.click();
  };

  return (
    <div className="space-y-4">
      <div className="relative mx-auto w-full max-w-[400px] overflow-hidden rounded-[22px] bg-gradient-to-br from-brand via-brand-600 to-brand-800 p-5 text-white shadow-frame">
        <div className="pointer-events-none absolute -right-14 -top-14 h-44 w-44 rounded-full bg-white/10" />
        <div className="pointer-events-none absolute -bottom-16 -left-10 h-40 w-40 rounded-full bg-cream/10" />

        <div className="relative flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <BrandLogo size={38} className="rounded-xl ring-0" />
            <div className="leading-tight">
              <p className="font-display text-sm font-extrabold">UNION DES JEUNES SARBA</p>
              <p className="text-[10px] text-white/75">Carte de membre officielle</p>
            </div>
          </div>
          {member.is_bureau && (
            <span className="flex items-center gap-1 rounded-full bg-cream px-2 py-0.5 text-[10px] font-bold text-brand-700">
              <ShieldCheck className="h-3 w-3" /> Bureau
            </span>
          )}
        </div>

        <div className="relative mt-5 flex items-end justify-between gap-4">
          <div className="min-w-0 flex-1">
            <Avatar member={member} size={60} className="ring-4 ring-white/30" />
            <p className="mt-3 truncate font-display text-lg font-extrabold uppercase leading-tight">{member.nom}</p>
            <p className="truncate text-sm text-white/90">{member.prenoms}</p>
            <div className="mt-3 grid grid-cols-2 gap-x-3 gap-y-1.5 text-[11px]">
              <div>
                <p className="text-white/60">Matricule</p>
                <p className="font-bold tracking-wide">{isTemp ? 'En attente' : member.member_code}</p>
              </div>
              <div>
                <p className="text-white/60">Rôle</p>
                <p className="truncate font-bold">{ROLE_TITLES[member.role_association]}</p>
              </div>
              <div>
                <p className="text-white/60">Quartier</p>
                <p className="truncate font-bold">{member.quartier}</p>
              </div>
              <div>
                <p className="text-white/60">Membre depuis</p>
                <p className="font-bold">{formatDateShort(member.date_adhesion)}</p>
              </div>
            </div>
          </div>
          <div className="shrink-0 rounded-2xl bg-white p-2.5">
            <QRCodeSVG value={member.member_code} size={104} level="M" fgColor="#0F291E" bgColor="#FFFFFF" />
          </div>
        </div>
      </div>

      <div ref={hiddenRef} className="hidden" aria-hidden>
        <QRCodeCanvas value={member.member_code} size={768} level="H" marginSize={3} fgColor="#0F291E" bgColor="#FFFFFF" />
      </div>

      <div className="flex flex-col items-center gap-2 text-center">
        <button onClick={downloadQr} className="btn-secondary" disabled={isTemp}>
          <Download className="h-4 w-4" /> Télécharger le QR code (PNG)
        </button>
        <p className="max-w-sm text-xs text-ink-muted">
          {isTemp
            ? 'Le matricule définitif sera attribué par le serveur lors de la synchronisation.'
            : 'Le QR code contient uniquement le matricule du membre : à scanner lors des réunions pour vérifier rapidement l’adhésion.'}
        </p>
      </div>
    </div>
  );
}
