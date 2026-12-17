const pad = (n: number) => String(n).padStart(2, '0');

/** Date locale du jour au format YYYY-MM-DD. */
export function todayISO(d = new Date()): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

function toDate(iso: string): Date {
  return new Date(iso.length === 10 ? `${iso}T00:00:00` : iso);
}

export function formatDate(iso?: string | null): string {
  if (!iso) return '—';
  return toDate(iso).toLocaleDateString('fr-FR', { day: '2-digit', month: 'short', year: 'numeric' });
}

export function formatDateShort(iso?: string | null): string {
  if (!iso) return '—';
  const d = toDate(iso);
  return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()}`;
}

export function formatDateLong(d = new Date()): string {
  return d.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
}

export function relativeTime(iso?: string | null): string {
  if (!iso) return 'jamais';
  const diff = (Date.now() - new Date(iso).getTime()) / 1000;
  if (diff < 45) return "à l'instant";
  if (diff < 3600) return `il y a ${Math.round(diff / 60)} min`;
  if (diff < 86400) return `il y a ${Math.round(diff / 3600)} h`;
  return `il y a ${Math.round(diff / 86400)} j`;
}

export function fullName(m: { nom: string; prenoms: string }): string {
  return `${m.nom} ${m.prenoms}`.trim();
}

export function initials(m: { nom: string; prenoms: string }): string {
  return `${m.prenoms?.[0] ?? ''}${m.nom?.[0] ?? ''}`.toUpperCase();
}

export function slugify(s: string): string {
  return s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');
}

export function percent(part: number, total: number): number {
  return total > 0 ? Math.round((part / total) * 100) : 0;
}
