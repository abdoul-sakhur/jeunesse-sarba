'use client';

import { useEffect, useRef, useState } from 'react';
import { QRCodeCanvas, QRCodeSVG } from 'qrcode.react';
import { Check, Copy, Download, Image as ImageIcon, Link2, MessageCircle, Printer } from 'lucide-react';
import { ASSOCIATION_NAME } from '@/lib/constants';
import { Card, CardHeader } from '@/components/ui';

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function wrapText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const words = text.split(' ');
  const lines: string[] = [];
  let line = '';
  for (const w of words) {
    const test = line ? `${line} ${w}` : w;
    if (ctx.measureText(test).width > maxWidth && line) {
      lines.push(line);
      line = w;
    } else line = test;
  }
  if (line) lines.push(line);
  return lines;
}

function download(dataUrl: string, name: string) {
  const a = document.createElement('a');
  a.href = dataUrl;
  a.download = name;
  a.click();
}

export function useRegistrationLink(): string {
  const [origin, setOrigin] = useState(process.env.NEXT_PUBLIC_APP_URL ?? '');
  useEffect(() => {
    if (!process.env.NEXT_PUBLIC_APP_URL) setOrigin(window.location.origin);
  }, []);
  return `${origin.replace(/\/$/, '')}/inscrire`;
}

/** Kit terrain : QR code officiel d'auto-inscription, lien, partage WhatsApp, affiche PNG HD. */
export function QrKit() {
  const link = useRegistrationLink();
  const hiddenRef = useRef<HTMLDivElement>(null);
  const [copied, setCopied] = useState(false);

  const qrCanvas = () => hiddenRef.current?.querySelector('canvas') ?? null;

  const downloadQr = () => {
    const c = qrCanvas();
    if (c) download(c.toDataURL('image/png'), 'qr-inscription-union-des-jeunes-sarba.png');
  };

  const downloadPoster = async () => {
    const qr = qrCanvas();
    if (!qr) return;
    const W = 1240;
    const H = 1754; // A4 @150 dpi
    const c = document.createElement('canvas');
    c.width = W;
    c.height = H;
    const ctx = c.getContext('2d');
    if (!ctx) return;

    const logoImg = await new Promise<HTMLImageElement | null>((resolve) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => resolve(null);
      img.src = '/logo.jpg';
    });

    ctx.fillStyle = '#F4F7F4';
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#165B29';
    ctx.fillRect(0, 0, W, 330);
    ctx.fillStyle = '#5BA829';
    ctx.fillRect(0, 330, W, 10);

    // Pastille logo
    ctx.fillStyle = '#FFFFFF';
    roundRect(ctx, W / 2 - 60, 40, 120, 120, 28);
    ctx.fill();
    if (logoImg) {
      ctx.drawImage(logoImg, W / 2 - 52, 48, 104, 104);
    } else {
      ctx.fillStyle = '#165B29';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = '800 52px "Plus Jakarta Sans", Arial, sans-serif';
      ctx.fillText('JS', W / 2, 102);
    }

    ctx.textAlign = 'center';
    ctx.fillStyle = '#FFFFFF';
    ctx.textBaseline = 'alphabetic';
    ctx.font = '800 62px "Plus Jakarta Sans", Arial, sans-serif';
    ctx.fillText(ASSOCIATION_NAME, W / 2, 240);
    ctx.font = '500 34px Inter, Arial, sans-serif';
    ctx.fillText('Recensement officiel des membres', W / 2, 295);

    // Carte QR
    ctx.shadowColor = 'rgba(15,41,30,0.15)';
    ctx.shadowBlur = 40;
    ctx.shadowOffsetY = 16;
    ctx.fillStyle = '#FFFFFF';
    roundRect(ctx, 195, 420, 850, 850, 48);
    ctx.fill();
    ctx.shadowColor = 'transparent';
    ctx.drawImage(qr, 245, 470, 750, 750);

    ctx.fillStyle = '#0E2416';
    ctx.font = '800 60px "Plus Jakarta Sans", Arial, sans-serif';
    ctx.fillText('Scannez pour vous inscrire', W / 2, 1380);
    ctx.fillStyle = '#165B29';
    ctx.font = '600 32px Inter, Arial, sans-serif';
    ctx.fillText(link.replace(/^https?:\/\//, ''), W / 2, 1440);

    ctx.fillStyle = '#4B5E52';
    ctx.font = '400 24px Inter, Arial, sans-serif';
    const note =
      "Inscription gratuite en 1 minute. Scannez ce QR code avec l'appareil photo de votre téléphone pour rejoindre l'association.";
    wrapText(ctx, note, 940).forEach((l, i) => ctx.fillText(l, W / 2, 1560 + i * 36));

    download(c.toDataURL('image/png'), 'affiche-inscription-union-des-jeunes-sarba.png');
  };

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(link);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = link;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      ta.remove();
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const whatsapp = `https://wa.me/?text=${encodeURIComponent(
    `🟢 Rejoignez l'${ASSOCIATION_NAME} !\nInscrivez-vous en ligne en 2 minutes (fonctionne aussi sans connexion) :\n${link}`,
  )}`;

  return (
    <div className="grid min-w-0 gap-5 lg:grid-cols-[minmax(0,420px)_1fr]">
      <Card>
        <CardHeader title="QR code officiel d’auto-inscription" subtitle="À imprimer sur affiches, flyers et badges" icon={<Printer className="h-4 w-4" />} />
        <div className="flex flex-col items-center p-4 sm:p-6">
          <div className="w-full max-w-[264px] rounded-[28px] bg-gradient-to-br from-brand to-brand-800 p-3.5 shadow-frame sm:p-4">
            <div className="rounded-2xl bg-white p-3 sm:p-4">
              {link && (
                <QRCodeSVG
                  value={link}
                  size={232}
                  level="H"
                  marginSize={1}
                  fgColor="#0F291E"
                  bgColor="#FFFFFF"
                  className="h-auto w-full"
                />
              )}
            </div>
            <p className="mt-3 text-center font-display text-sm font-bold text-white">Scannez pour vous inscrire</p>
          </div>
          <div ref={hiddenRef} className="hidden" aria-hidden>
            {link && <QRCodeCanvas value={link} size={1024} level="H" marginSize={2} fgColor="#0F291E" bgColor="#FFFFFF" />}
          </div>
          <div className="mt-6 grid w-full gap-2 sm:grid-cols-2">
            <button className="btn-primary w-full" onClick={downloadPoster}>
              <ImageIcon className="h-4 w-4" /> Affiche A4 (PNG)
            </button>
            <button className="btn-secondary w-full" onClick={downloadQr}>
              <Download className="h-4 w-4" /> QR seul 1024 px
            </button>
          </div>
        </div>
      </Card>

      <div className="min-w-0 space-y-5">
        <Card>
          <CardHeader title="Lien d’inscription directe" subtitle="Partagez-le dans les groupes de quartier" icon={<Link2 className="h-4 w-4" />} />
          <div className="space-y-3 p-5">
            <div className="flex flex-col gap-2 sm:flex-row">
              <input readOnly value={link} className="input font-medium" onFocus={(e) => e.target.select()} />
              <button className="btn-secondary shrink-0" onClick={() => void copy()}>
                {copied ? <Check className="h-4 w-4 text-brand" /> : <Copy className="h-4 w-4" />}
                {copied ? 'Copié !' : 'Copier le lien'}
              </button>
            </div>
            <a href={whatsapp} target="_blank" rel="noopener noreferrer" className="btn-primary w-full bg-[#25D366] hover:bg-[#1EBE5A]">
              <MessageCircle className="h-4 w-4" /> Partager sur WhatsApp
            </a>
          </div>
        </Card>

        <Card>
          <CardHeader title="Comment installer Jeunesse Sarba sur son téléphone" subtitle="Accès rapide depuis l’écran d’accueil" icon={<Check className="h-4 w-4" />} />
          <ul className="space-y-3 p-5 text-sm text-ink">
            {[
              'Installez l’application sur l’écran d’accueil (menu du navigateur → « Ajouter à l’écran d’accueil »).',
            ].map((t, i) => (
              <li key={i} className="flex gap-3">
                <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-brand-50 text-xs font-bold text-brand">{i + 1}</span>
                <span className="text-ink-muted">{t}</span>
              </li>
            ))}
          </ul>
        </Card>
      </div>
    </div>
  );
}
