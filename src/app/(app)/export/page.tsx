'use client';

import { useMemo, useState } from 'react';
import { Download, ExternalLink, FileText, Loader2, MapPin, Users } from 'lucide-react';
import { useApp } from '@/components/providers/AppProvider';
import { useMembers } from '@/hooks/useMembers';
import { ASSOCIATION_NAME, ROLE_TITLES } from '@/lib/constants';
import { cn } from '@/lib/cn';
import { formatDateShort, fullName } from '@/lib/format';
import { ALL_QUARTIERS, quartierLabel, sortForExport } from '@/lib/pdf-helpers';
import { BrandLogo, Card, CardHeader, PageLoader, RestrictedNotice } from '@/components/ui';

export default function ExportPage() {
  const { session } = useApp();
  const { members, loading } = useMembers();
  const [quartier, setQuartier] = useState<string>(ALL_QUARTIERS);
  const [busy, setBusy] = useState<'download' | 'open' | null>(null);

  const quartiers = useMemo(() => {
    const map = new Map<string, number>();
    members.forEach((m) => map.set(m.quartier, (map.get(m.quartier) ?? 0) + 1));
    return Array.from(map).sort((a, b) => a[0].localeCompare(b[0], 'fr'));
  }, [members]);

  const rows = useMemo(
    () => sortForExport(members.filter((m) => quartier === ALL_QUARTIERS || m.quartier === quartier)),
    [members, quartier],
  );

  if (loading) return <PageLoader />;
  if (!session.isBureau) return <RestrictedNotice description="Les feuilles d’émargement sont réservées au bureau exécutif." />;

  const isAll = quartier === ALL_QUARTIERS;
  const label = quartierLabel(quartier);

  const generate = async (action: 'download' | 'open') => {
    setBusy(action);
    try {
      const { buildQuartierPdf, pdfFileName } = await import('@/lib/pdf');
      let logoDataUrl: string | null = null;
      try {
        const res = await fetch('/logo.jpg');
        if (res.ok) {
          const blob = await res.blob();
          logoDataUrl = await new Promise<string>((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = () => resolve(String(reader.result));
            reader.onerror = () => reject(reader.error);
            reader.readAsDataURL(blob);
          });
        }
      } catch {
        // Hors-ligne ou logo absent : repli automatique
      }
      const doc = buildQuartierPdf(rows, quartier, new Date(), logoDataUrl);
      if (action === 'download') doc.save(pdfFileName(quartier));
      else window.open(String(doc.output('bloburl')), '_blank', 'noopener');
    } catch (e) {
      window.alert(`Erreur de génération du PDF : ${e instanceof Error ? e.message : String(e)}`);
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="grid gap-5 xl:grid-cols-[340px_1fr]">
      {/* Paramètres */}
      <div className="space-y-5">
        <Card>
          <CardHeader title="Paramètres de l’export" subtitle="Feuille d’émargement A4" icon={<FileText className="h-4 w-4" />} />
          <div className="space-y-4 p-5">
            <div>
              <label className="label flex items-center gap-1.5"><MapPin className="h-3.5 w-3.5" /> Quartier</label>
              <select className="input" value={quartier} onChange={(e) => setQuartier(e.target.value)}>
                <option value={ALL_QUARTIERS}>Tous les quartiers ({members.length})</option>
                {quartiers.map(([q, n]) => (
                  <option key={q} value={q}>{q} ({n})</option>
                ))}
              </select>
            </div>
            <div className="rounded-xl bg-cream-light p-4">
              <p className="text-[10px] font-bold uppercase tracking-wide text-ink-muted">Effectif exporté</p>
              <p className="flex items-center gap-2 font-display text-3xl font-extrabold text-ink">
                <Users className="h-6 w-6 text-brand" /> {rows.length}
              </p>
              <p className="text-xs text-ink-muted">{label}</p>
            </div>
            <button className="btn-primary w-full" disabled={busy !== null} onClick={() => void generate('download')}>
              {busy === 'download' ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
              Télécharger le PDF
            </button>
            <button className="btn-secondary w-full" disabled={busy !== null} onClick={() => void generate('open')}>
              {busy === 'open' ? <Loader2 className="h-4 w-4 animate-spin" /> : <ExternalLink className="h-4 w-4" />}
              Ouvrir / imprimer
            </button>
            <p className="text-[11px] leading-relaxed text-ink-muted">
              Génération 100 % locale (fonctionne hors-ligne). Document confidentiel : usage interne du bureau uniquement.
            </p>
          </div>
        </Card>

        <Card className="p-5">
          <p className="mb-3 text-xs font-bold uppercase tracking-wide text-ink-muted">Export rapide par quartier</p>
          <div className="flex flex-wrap gap-1.5">
            {quartiers.map(([q, n]) => (
              <button key={q} onClick={() => setQuartier(q)} className={cn('chip', quartier === q && 'chip-active')}>
                {q} <span className="opacity-60">{n}</span>
              </button>
            ))}
          </div>
        </Card>
      </div>

      {/* Aperçu en direct */}
      <Card className="overflow-hidden">
        <CardHeader title="Aperçu en direct" subtitle="Rendu fidèle du document A4 généré" icon={<FileText className="h-4 w-4" />} />
        <div className="bg-[#E6ECE6] p-3 sm:p-6">
          <div className="mx-auto max-h-[78vh] max-w-[800px] overflow-auto rounded-lg bg-white shadow-frame scrollbar-thin">
            <div className="min-w-[640px]">
              {/* En-tête */}
              <div className="flex items-center justify-between border-b-4 border-brand-400 bg-brand px-6 py-4 text-white">
                <div className="flex items-center gap-3">
                  <BrandLogo size={42} className="rounded-lg ring-0" />
                  <div>
                    <p className="font-display text-base font-extrabold uppercase tracking-wide">{ASSOCIATION_NAME}</p>
                    <p className="text-[11px] text-white/85">Feuille d’émargement officielle — Réunion de quartier</p>
                  </div>
                </div>
                <div className="text-right text-[11px] text-white/90">
                  <p>Édité le {formatDateShort(new Date().toISOString())}</p>
                  <p>Bureau exécutif</p>
                </div>
              </div>
              {/* Bandeau crème */}
              <div className="mx-6 mt-4 grid grid-cols-4 gap-2 rounded-lg border border-cream-border bg-cream px-4 py-2.5">
                {[
                  ['Quartier', label],
                  ['Effectif total', `${rows.length} membre${rows.length > 1 ? 's' : ''}`],
                  ['Date de réunion', '__ / __ / ____'],
                  ['Lieu', '____________'],
                ].map(([k, v]) => (
                  <div key={k} className="min-w-0">
                    <p className="text-[8px] font-bold uppercase tracking-wide text-ink-muted">{k}</p>
                    <p className="truncate text-xs font-bold text-ink">{v}</p>
                  </div>
                ))}
              </div>
              {/* Tableau */}
              <div className="px-6 py-4">
                <table className="w-full border-collapse text-[10px]">
                  <thead>
                    <tr className="bg-brand text-left text-white">
                      {['N°', 'Matricule', 'Nom & Prénoms', 'Téléphone', ...(isAll ? ['Quartier'] : []), 'Rôle', 'Adhésion', 'Émargement / Signature'].map((h) => (
                        <th key={h} className="border border-brand-600 px-1.5 py-1.5 font-bold">{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((m, i) => (
                      <tr key={m.id} className={i % 2 === 1 ? 'bg-cream' : 'bg-white'}>
                        <td className="border border-cream-border px-1.5 py-2 text-center">{i + 1}</td>
                        <td className="border border-cream-border px-1.5 py-2">{m.member_code}</td>
                        <td className="border border-cream-border px-1.5 py-2 font-bold">{fullName(m)}</td>
                        <td className="whitespace-nowrap border border-cream-border px-1.5 py-2">{m.telephone}</td>
                        {isAll && <td className="border border-cream-border px-1.5 py-2">{m.quartier}</td>}
                        <td className="border border-cream-border px-1.5 py-2">{m.role_association === 'Membre' ? 'Membre' : ROLE_TITLES[m.role_association]}</td>
                        <td className="border border-cream-border px-1.5 py-2">{formatDateShort(m.date_adhesion)}</td>
                        <td className="w-28 border border-cream-border px-1.5 py-2" />
                      </tr>
                    ))}
                    {!rows.length && (
                      <tr>
                        <td colSpan={isAll ? 8 : 7} className="border border-cream-border px-2 py-6 text-center text-ink-muted">Aucun membre recensé pour ce quartier.</td>
                      </tr>
                    )}
                  </tbody>
                </table>
                <div className="mt-8 grid grid-cols-2 gap-8 text-center text-[10px] font-bold text-ink">
                  <div>Le Secrétaire Général<div className="mx-auto mt-10 w-40 border-b border-dashed border-cream-border" /></div>
                  <div>Le Président<div className="mx-auto mt-10 w-40 border-b border-dashed border-cream-border" /></div>
                </div>
              </div>
              {/* Pied de page */}
              <div className="mx-6 flex items-end justify-between border-t-2 border-brand py-2 text-[8.5px] text-ink-muted">
                <p>CONFIDENTIEL — Usage interne exclusif du bureau exécutif.</p>
                <p className="shrink-0 pl-4 font-bold text-ink">Page 1 / 1+</p>
              </div>
            </div>
          </div>
        </div>
      </Card>
    </div>
  );
}
