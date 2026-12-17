'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { Check, Minus, Move, Plus, RotateCcw, X } from 'lucide-react';
import { PHOTO_MAX_BYTES } from '@/lib/constants';

const VIEW_SIZE = 280;
const OUT_SIZE = 600;

function dataUrlBytes(dataUrl: string): number {
  const base64 = dataUrl.slice(dataUrl.indexOf(',') + 1);
  return Math.round((base64.length * 3) / 4);
}

/**
 * Modale de rognage photo (carré 1:1 avec guide circulaire) :
 * - Glisser au doigt ou à la souris pour centrer le visage
 * - Boutons - / + et curseur pour zoomer (adapté aux personnes âgées)
 * - Compression JPEG automatique sous 300 Ko
 */
export function PhotoCropModal({
  file,
  onCancel,
  onConfirm,
}: {
  file: File;
  onCancel: () => void;
  onConfirm: (result: { dataUrl: string; bytes: number }) => void;
}) {
  const [img, setImg] = useState<HTMLImageElement | null>(null);
  const [imgUrl, setImgUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [zoom, setZoom] = useState(1);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [saving, setSaving] = useState(false);

  const dragRef = useRef<{ startX: number; startY: number; origX: number; origY: number } | null>(null);

  useEffect(() => {
    let cancelled = false;
    setError(null);
    setImg(null);
    const url = URL.createObjectURL(file);
    setImgUrl(url);
    const image = new Image();
    image.onload = () => {
      if (cancelled) return;
      setImg(image);
      setZoom(1);
      setOffset({ x: 0, y: 0 });
    };
    image.onerror = () => {
      if (cancelled) return;
      setError("Impossible d'ouvrir cette image.");
    };
    image.src = url;
    return () => {
      cancelled = true;
      URL.revokeObjectURL(url);
    };
  }, [file]);

  // Taille de base pour couvrir tout le carré VIEW_SIZE (object-fit: cover)
  const baseScale = img ? Math.max(VIEW_SIZE / img.naturalWidth, VIEW_SIZE / img.naturalHeight) : 1;
  const displayW = img ? img.naturalWidth * baseScale * zoom : VIEW_SIZE;
  const displayH = img ? img.naturalHeight * baseScale * zoom : VIEW_SIZE;

  const clampOffset = useCallback(
    (x: number, y: number, z: number) => {
      if (!img) return { x: 0, y: 0 };
      const w = img.naturalWidth * baseScale * z;
      const h = img.naturalHeight * baseScale * z;
      const maxX = Math.max(0, (w - VIEW_SIZE) / 2);
      const maxY = Math.max(0, (h - VIEW_SIZE) / 2);
      return {
        x: Math.min(maxX, Math.max(-maxX, x)),
        y: Math.min(maxY, Math.max(-maxY, y)),
      };
    },
    [img, baseScale],
  );

  const changeZoom = (next: number) => {
    const clamped = Math.min(3, Math.max(1, Number(next.toFixed(2))));
    setZoom(clamped);
    setOffset((o) => clampOffset(o.x, o.y, clamped));
  };

  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    dragRef.current = { startX: e.clientX, startY: e.clientY, origX: offset.x, origY: offset.y };
  };

  const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragRef.current) return;
    const dx = e.clientX - dragRef.current.startX;
    const dy = e.clientY - dragRef.current.startY;
    setOffset(clampOffset(dragRef.current.origX + dx, dragRef.current.origY + dy, zoom));
  };

  const onPointerUp = () => {
    dragRef.current = null;
  };

  const handleConfirm = () => {
    if (!img) return;
    setSaving(true);
    try {
      const canvas = document.createElement('canvas');
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('Canvas non supporté.');

      let dim = OUT_SIZE;
      let quality = 0.86;
      let dataUrl = '';
      let bytes = Infinity;

      for (let attempt = 0; attempt < 10; attempt++) {
        canvas.width = dim;
        canvas.height = dim;
        const ratio = dim / VIEW_SIZE;
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, dim, dim);
        const drawW = displayW * ratio;
        const drawH = displayH * ratio;
        const drawX = (dim - drawW) / 2 + offset.x * ratio;
        const drawY = (dim - drawH) / 2 + offset.y * ratio;
        ctx.drawImage(img, drawX, drawY, drawW, drawH);
        dataUrl = canvas.toDataURL('image/jpeg', quality);
        bytes = dataUrlBytes(dataUrl);
        if (bytes <= PHOTO_MAX_BYTES) break;
        if (quality > 0.55) quality -= 0.1;
        else dim = Math.round(dim * 0.82);
      }
      onConfirm({ dataUrl, bytes });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erreur lors du rognage.');
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[60] flex items-end justify-center sm:items-center sm:p-4" role="dialog" aria-modal="true">
      <div className="absolute inset-0 bg-ink/60 backdrop-blur-[2px]" onClick={onCancel} />
      <div className="relative flex max-h-[92vh] w-full max-w-md flex-col overflow-hidden rounded-t-[24px] border border-cream-card bg-white shadow-frame sm:rounded-[24px]">
        <div className="flex items-center justify-between border-b border-cream-card px-5 py-4">
          <div>
            <h2 className="font-display text-lg font-extrabold text-ink">Recadrer la photo</h2>
            <p className="text-sm text-ink-muted">Glissez l’image pour centrer le visage</p>
          </div>
          <button type="button" onClick={onCancel} className="btn-icon" aria-label="Fermer">
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex flex-1 flex-col items-center gap-5 overflow-y-auto px-5 py-5">
          {error ? (
            <p className="rounded-xl bg-danger-50 px-4 py-3 text-sm font-medium text-danger-700">{error}</p>
          ) : (
            <>
              {/* Zone de rognage interactive */}
              <div
                onPointerDown={onPointerDown}
                onPointerMove={onPointerMove}
                onPointerUp={onPointerUp}
                onPointerCancel={onPointerUp}
                style={{ width: VIEW_SIZE, height: VIEW_SIZE }}
                className="relative cursor-grab touch-none select-none overflow-hidden rounded-2xl bg-ink/90 ring-4 ring-brand/25 active:cursor-grabbing"
              >
                {imgUrl && img && (
                  <img
                    src={imgUrl}
                    alt="Aperçu à recadrer"
                    draggable={false}
                    style={{
                      width: displayW,
                      height: displayH,
                      maxWidth: 'none',
                      transform: `translate(${(VIEW_SIZE - displayW) / 2 + offset.x}px, ${(VIEW_SIZE - displayH) / 2 + offset.y}px)`,
                    }}
                    className="pointer-events-none block"
                  />
                )}
                {/* Guide circulaire */}
                <div
                  className="pointer-events-none absolute inset-2 rounded-full border-2 border-dashed border-white/85"
                  style={{ boxShadow: '0 0 0 9999px rgba(15, 41, 30, 0.38)' }}
                />
              </div>

              <p className="flex items-center gap-1.5 text-xs font-medium text-ink-muted">
                <Move className="h-3.5 w-3.5 text-brand" /> Déplacez la photo avec le doigt ou la souris
              </p>

              {/* Contrôle du zoom (gros boutons faciles à toucher) */}
              <div className="flex w-full items-center gap-3">
                <button
                  type="button"
                  onClick={() => changeZoom(zoom - 0.2)}
                  disabled={zoom <= 1}
                  className="grid h-11 w-11 shrink-0 place-items-center rounded-xl border border-cream-border bg-cream-light text-ink disabled:opacity-40"
                  aria-label="Dézoomer"
                >
                  <Minus className="h-5 w-5" />
                </button>
                <input
                  type="range"
                  min={1}
                  max={3}
                  step={0.05}
                  value={zoom}
                  onChange={(e) => changeZoom(parseFloat(e.target.value))}
                  aria-label="Zoom"
                  className="h-2 flex-1 cursor-pointer accent-[#165B29]"
                />
                <button
                  type="button"
                  onClick={() => changeZoom(zoom + 0.2)}
                  disabled={zoom >= 3}
                  className="grid h-11 w-11 shrink-0 place-items-center rounded-xl border border-cream-border bg-cream-light text-ink disabled:opacity-40"
                  aria-label="Zoomer"
                >
                  <Plus className="h-5 w-5" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setZoom(1);
                    setOffset({ x: 0, y: 0 });
                  }}
                  className="grid h-11 w-11 shrink-0 place-items-center rounded-xl border border-cream-border bg-white text-ink-muted hover:text-ink"
                  aria-label="Réinitialiser"
                  title="Réinitialiser"
                >
                  <RotateCcw className="h-4 w-4" />
                </button>
              </div>
            </>
          )}
        </div>

        <div className="flex gap-3 border-t border-cream-card bg-cream-light px-5 py-4 safe-bottom">
          <button type="button" onClick={onCancel} className="btn-secondary flex-1">
            Annuler
          </button>
          <button type="button" onClick={handleConfirm} disabled={!img || saving || Boolean(error)} className="btn-primary flex-1">
            <Check className="h-4 w-4" /> Valider la photo
          </button>
        </div>
      </div>
    </div>
  );
}
