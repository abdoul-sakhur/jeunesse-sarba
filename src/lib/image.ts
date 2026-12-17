import { PHOTO_MAX_BYTES } from './constants';

function loadImage(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("Impossible de lire l'image sélectionnée."));
    };
    img.src = url;
  });
}

function dataUrlBytes(dataUrl: string): number {
  const base64 = dataUrl.slice(dataUrl.indexOf(',') + 1);
  return Math.round((base64.length * 3) / 4);
}

/**
 * Compression côté client (canvas -> JPEG) jusqu'à passer sous `maxBytes` (300 Ko par défaut)
 * pour économiser la data mobile sur le terrain.
 */
export async function compressImage(
  file: File,
  maxBytes = PHOTO_MAX_BYTES,
  maxDim = 720,
): Promise<{ dataUrl: string; bytes: number; width: number; height: number }> {
  const img = await loadImage(file);
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas non supporté sur cet appareil.');

  let dim = maxDim;
  let quality = 0.85;
  let result = { dataUrl: '', bytes: Infinity, width: 0, height: 0 };

  for (let attempt = 0; attempt < 10; attempt++) {
    const scale = Math.min(1, dim / Math.max(img.naturalWidth, img.naturalHeight));
    canvas.width = Math.max(1, Math.round(img.naturalWidth * scale));
    canvas.height = Math.max(1, Math.round(img.naturalHeight * scale));
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    const dataUrl = canvas.toDataURL('image/jpeg', quality);
    result = { dataUrl, bytes: dataUrlBytes(dataUrl), width: canvas.width, height: canvas.height };
    if (result.bytes <= maxBytes) break;
    if (quality > 0.55) quality -= 0.1;
    else dim = Math.round(dim * 0.8);
  }
  return result;
}

export function dataUrlToBlob(dataUrl: string): Blob {
  const [header, base64] = dataUrl.split(',');
  const mime = /data:([^;]+)/.exec(header)?.[1] ?? 'image/jpeg';
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return new Blob([bytes], { type: mime });
}
