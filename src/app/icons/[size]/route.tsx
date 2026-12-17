import { deflateSync } from 'node:zlib';

export const runtime = 'nodejs';
export const dynamic = 'force-static';

export function generateStaticParams() {
  return [{ size: '180' }, { size: '192' }, { size: '512' }];
}

const CRC_TABLE = new Uint32Array(256);
for (let n = 0; n < 256; n++) {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  CRC_TABLE[n] = c >>> 0;
}

function crc32(buf: Uint8Array): number {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function pngChunk(type: string, data: Uint8Array): Buffer {
  const out = Buffer.alloc(12 + data.length);
  out.writeUInt32BE(data.length, 0);
  out.write(type, 4, 4, 'ascii');
  out.set(data, 8);
  out.writeUInt32BE(crc32(out.subarray(4, 8 + data.length)), 8 + data.length);
  return out;
}

/** Monogramme « JS » sur grille 14×9. */
const JS_GRID = [
  '..####...#####',
  '....##..##....',
  '....##..##....',
  '....##..##....',
  '....##...####.',
  '##..##......##',
  '##..##......##',
  '##..##......##',
  '.####...#####.',
];

function inRoundRect(x: number, y: number, halfW: number, halfH: number, r: number): boolean {
  const dx = Math.max(Math.abs(x - 0.5) - (halfW - r), 0);
  const dy = Math.max(Math.abs(y - 0.5) - (halfH - r), 0);
  return dx * dx + dy * dy <= r * r;
}

function renderIconPng(size: number): Buffer {
  const stride = 1 + size * 3;
  const raw = Buffer.alloc(stride * size);
  const cols = JS_GRID[0].length;
  const rows = JS_GRID.length;
  const cell = 0.036;
  const gridW = cols * cell;
  const gridH = rows * cell;
  const left = 0.5 - gridW / 2;
  const top = 0.5 - gridH / 2;

  for (let py = 0; py < size; py++) {
    const rowOff = py * stride;
    raw[rowOff] = 0; // filtre PNG : None
    const y = (py + 0.5) / size;
    const gr = Math.floor((y - top) / cell);

    for (let px = 0; px < size; px++) {
      const x = (px + 0.5) / size;
      let cream = inRoundRect(x, y, 0.34, 0.34, 0.1);
      if (cream && gr >= 0 && gr < rows) {
        const gc = Math.floor((x - left) / cell);
        if (gc >= 0 && gc < cols && JS_GRID[gr][gc] === '#') cream = false;
      }
      const o = rowOff + 1 + px * 3;
      if (cream) {
        raw[o] = 255;     // #FFFFFF
        raw[o + 1] = 255;
        raw[o + 2] = 255;
      } else {
        raw[o] = 22;      // #165B29
        raw[o + 1] = 91;
        raw[o + 2] = 41;
      }
    }
  }

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; // 8 bits par canal
  ihdr[9] = 2; // RGB

  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    pngChunk('IHDR', ihdr),
    pngChunk('IDAT', deflateSync(raw)),
    pngChunk('IEND', Buffer.alloc(0)),
  ]);
}

/** Icônes PNG de la PWA générées en pur Node (sans @vercel/og, compatible Windows). */
export async function GET(_req: Request, { params }: { params: { size: string } }) {
  const size = Math.min(512, Math.max(16, parseInt(params.size, 10) || 192));
  const png = renderIconPng(size);
  return new Response(new Uint8Array(png), {
    headers: {
      'Content-Type': 'image/png',
      'Cache-Control': 'public, max-age=31536000, immutable',
    },
  });
}
