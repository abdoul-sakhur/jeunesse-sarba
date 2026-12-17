import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import { ASSOCIATION_NAME, ROLE_TITLES } from './constants';
import { formatDateShort, fullName } from './format';
import { ALL_QUARTIERS, quartierLabel, sortForExport } from './pdf-helpers';
import type { LocalMember } from './types';

export { pdfFileName } from './pdf-helpers';

type RGB = [number, number, number];
const GREEN: RGB = [22, 91, 41];       // #165B29
const GREEN_DARK: RGB = [91, 168, 41]; // #5BA829 (liseré vert feuille du logo)
const CREAM: RGB = [244, 247, 244];    // #F4F7F4
const CREAM_BORDER: RGB = [220, 229, 220]; // #DCE5DC
const INK: RGB = [14, 36, 22];         // #0E2416
const MUTED: RGB = [75, 94, 82];       // #4B5E52

/**
 * Feuille d'émargement officielle A4 (portrait) :
 *  - en-tête vert #0FAE66 + bandeau crème #FEFAE0 (quartier, date, effectif)
 *  - tableau N° / Matricule / Nom & Prénoms / Téléphone / Profession / Rôle / Adhésion / Émargement
 *  - pied de page : pagination + mention de confidentialité
 */
export function buildQuartierPdf(
  members: LocalMember[],
  quartier: string,
  editedAt = new Date(),
  logoDataUrl?: string | null,
): jsPDF {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const W = doc.internal.pageSize.getWidth();
  const H = doc.internal.pageSize.getHeight();
  const M = 10;
  const isAll = quartier === ALL_QUARTIERS;
  const label = quartierLabel(quartier);
  const rows = sortForExport(members);
  const editedLabel = formatDateShort(editedAt.toISOString());

  /* ---------- En-tête page 1 ---------- */
  doc.setFillColor(...GREEN);
  doc.rect(0, 0, W, 30, 'F');
  doc.setFillColor(...GREEN_DARK);
  doc.rect(0, 30, W, 1.2, 'F');

  // Logo
  doc.setFillColor(255, 255, 255);
  doc.roundedRect(M, 7, 16, 16, 3, 3, 'F');
  if (logoDataUrl) {
    doc.addImage(logoDataUrl, 'JPEG', M + 0.8, 7.8, 14.4, 14.4);
  } else {
    doc.setTextColor(...GREEN);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.text('JS', M + 8, 17, { align: 'center' });
  }

  doc.setTextColor(255, 255, 255);
  doc.setFontSize(16);
  doc.text(ASSOCIATION_NAME.toUpperCase(), M + 21, 14);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.text("Feuille d'émargement officielle — Réunion de quartier", M + 21, 20.5);
  doc.setFontSize(8.5);
  doc.text(`Édité le ${editedLabel}`, W - M, 14, { align: 'right' });
  doc.text('Bureau exécutif', W - M, 20.5, { align: 'right' });

  // Bandeau crème
  doc.setFillColor(...CREAM);
  doc.setDrawColor(...CREAM_BORDER);
  doc.roundedRect(M, 36, W - 2 * M, 18, 2.5, 2.5, 'FD');

  const boxes: [string, string][] = [
    ['QUARTIER', label],
    ['EFFECTIF TOTAL', `${rows.length} membre${rows.length > 1 ? 's' : ''}`],
    ['DATE DE RÉUNION', '____ / ____ / ________'],
    ['LIEU', '______________________'],
  ];
  const boxW = (W - 2 * M) / boxes.length;
  boxes.forEach(([k, v], i) => {
    const x = M + 5 + i * boxW;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(6.8);
    doc.setTextColor(...MUTED);
    doc.text(k, x, 42.5);
    doc.setFontSize(i === 0 ? 10.5 : 9.5);
    doc.setTextColor(...INK);
    const value = doc.splitTextToSize(v, boxW - 8)[0] as string;
    doc.text(value, x, 49.5);
  });

  /* ---------- Tableau ---------- */
  const head = isAll
    ? ['N°', 'Matricule', 'Nom & Prénoms', 'Téléphone', 'Quartier', 'Rôle', 'Adhésion', 'Émargement / Signature']
    : ['N°', 'Matricule', 'Nom & Prénoms', 'Téléphone', 'Rôle', "Date d'adhésion", 'Émargement / Signature'];

  const body = rows.map((m, i) => {
    const base = [String(i + 1), m.member_code, fullName(m), m.telephone];
    const role = m.role_association === 'Membre' ? 'Membre' : ROLE_TITLES[m.role_association];
    return isAll
      ? [...base, m.quartier, role, formatDateShort(m.date_adhesion), '']
      : [...base, role, formatDateShort(m.date_adhesion), ''];
  });

  const widths = isAll ? [9, 24, 42, 28, 25, 20, 18, 24] : [10, 26, 48, 30, 24, 22, 30];
  const columnStyles: Record<number, { cellWidth: number; halign?: 'center' | 'left' | 'right'; fontStyle?: 'bold' | 'normal' }> = {};
  widths.forEach((w, i) => (columnStyles[i] = { cellWidth: w }));
  columnStyles[0].halign = 'center';
  columnStyles[2].fontStyle = 'bold';

  autoTable(doc, {
    head: [head],
    body: body.length ? body : [[{ content: 'Aucun membre recensé pour ce quartier.', colSpan: head.length, styles: { halign: 'center', textColor: MUTED } }]],
    startY: 60,
    margin: { top: 22, left: M, right: M, bottom: 18 },
    theme: 'grid',
    styles: {
      font: 'helvetica',
      fontSize: 7.4,
      textColor: INK,
      cellPadding: { top: 2.2, bottom: 2.2, left: 1.6, right: 1.6 },
      lineColor: CREAM_BORDER,
      lineWidth: 0.2,
      minCellHeight: 10,
      valign: 'middle',
      overflow: 'linebreak',
    },
    headStyles: { fillColor: GREEN, textColor: [255, 255, 255], fontStyle: 'bold', fontSize: 7.2, minCellHeight: 8 },
    alternateRowStyles: { fillColor: CREAM },
    bodyStyles: { fillColor: [255, 255, 255] },
    columnStyles,
    didDrawPage: (data) => {
      // En-tête compact sur les pages suivantes
      if (data.pageNumber > 1) {
        doc.setFillColor(...GREEN);
        doc.rect(0, 0, W, 14, 'F');
        doc.setTextColor(255, 255, 255);
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(9.5);
        doc.text(`${ASSOCIATION_NAME} — Émargement`, M, 9);
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(8.5);
        doc.text(`${label} · ${editedLabel}`, W - M, 9, { align: 'right' });
      }
    },
  });

  /* ---------- Bloc signatures ---------- */
  const finalY = (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? 60;
  let y = finalY + 10;
  if (y + 28 > H - 20) {
    doc.addPage();
    y = 26;
  }
  const colW = (W - 2 * M) / 2;
  ['Le Secrétaire Général', 'Le Président'].forEach((t, i) => {
    const x = M + i * colW;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.setTextColor(...INK);
    doc.text(t, x + colW / 2, y, { align: 'center' });
    doc.setDrawColor(...CREAM_BORDER);
    doc.setLineDashPattern([1, 1], 0);
    doc.line(x + 15, y + 20, x + colW - 15, y + 20);
    doc.setLineDashPattern([], 0);
  });

  /* ---------- Pied de page (toutes les pages) ---------- */
  const pages = doc.getNumberOfPages();
  for (let p = 1; p <= pages; p++) {
    doc.setPage(p);
    doc.setDrawColor(...GREEN);
    doc.setLineWidth(0.4);
    doc.line(M, H - 13, W - M, H - 13);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(6.6);
    doc.setTextColor(...MUTED);
    doc.text(
      'CONFIDENTIEL — Usage interne exclusif du bureau exécutif.',
      M,
      H - 8.5,
    );
    doc.text('Toute diffusion ou reproduction est interdite.', M, H - 5.5);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.5);
    doc.setTextColor(...INK);
    doc.text(`Page ${p} / ${pages}`, W - M, H - 7, { align: 'right' });
  }

  doc.setProperties({
    title: `${ASSOCIATION_NAME} — Émargement ${label}`,
    subject: "Feuille d'émargement",
    author: ASSOCIATION_NAME,
    creator: 'UNION DES JEUNES SARBA PWA',
  });
  return doc;
}
