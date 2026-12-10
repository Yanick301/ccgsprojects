import type { DossierBundle } from '../api';
import type { Exercice } from './types';
import { calculerBalance } from './accounting';

type Cell = string | number | null;

/** Construit un classeur .xlsx (feuilles, en-têtes figés, largeurs, formats numériques) et le télécharge. */
async function telechargerClasseur(
  nomFichier: string,
  feuilles: Array<{ nom: string; colonnes: Array<{ titre: string; largeur: number; nombre?: boolean }>; lignes: Cell[][] }>
) {
  const ExcelJS = (await import('exceljs')).default;
  const wb = new ExcelJS.Workbook();
  wb.creator = 'Entité';
  wb.created = new Date();
  for (const f of feuilles) {
    const ws = wb.addWorksheet(f.nom, { views: [{ state: 'frozen', ySplit: 1 }] });
    ws.columns = f.colonnes.map((c) => ({ header: c.titre, width: c.largeur, style: c.nombre ? { numFmt: '#,##0' } : {} }));
    ws.addRows(f.lignes);
    const head = ws.getRow(1);
    head.font = { bold: true, color: { argb: 'FFFFFFFF' } };
    head.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF082B4F' } };
    head.alignment = { vertical: 'middle' };
    ws.autoFilter = { from: { row: 1, column: 1 }, to: { row: 1, column: f.colonnes.length } };
  }
  const buf = await wb.xlsx.writeBuffer();
  const blob = new Blob([buf], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = nomFichier;
  a.click();
  URL.revokeObjectURL(url);
}

export type ExportExcelKind = 'ecritures' | 'balance' | 'plan' | 'complet';

export async function exporterExcel(
  bundle: DossierBundle,
  exercice: Exercice,
  kind: ExportExcelKind,
  inclureBrouillons: boolean
): Promise<void> {
  const comptes = new Map(bundle.comptes.map((c) => [c.id, c]));
  const journaux = new Map(bundle.journaux.map((j) => [j.id, j]));
  const ecr = bundle.ecritures
    .filter((e) => e.exerciceId === exercice.id && (inclureBrouillons || e.statut === 'validee'))
    .sort((a, b) => a.datePiece.localeCompare(b.datePiece) || (a.numero ?? 0) - (b.numero ?? 0));
  const ecrMap = new Map(ecr.map((e) => [e.id, e]));

  const feuEcritures = {
    nom: 'Écritures',
    colonnes: [
      { titre: 'Date', largeur: 12 }, { titre: 'Journal', largeur: 9 }, { titre: 'N° pièce', largeur: 14 },
      { titre: 'Compte', largeur: 11 }, { titre: 'Intitulé du compte', largeur: 34 }, { titre: 'Tiers', largeur: 24 },
      { titre: 'Libellé', largeur: 40 }, { titre: 'Débit', largeur: 15, nombre: true }, { titre: 'Crédit', largeur: 15, nombre: true },
      { titre: 'Statut', largeur: 11 },
    ],
    lignes: bundle.lignes
      .filter((l) => ecrMap.has(l.ecritureId))
      .map((l): Cell[] => {
        const e = ecrMap.get(l.ecritureId)!;
        const c = comptes.get(l.compteId);
        return [
          e.datePiece.split('-').reverse().join('/'), journaux.get(e.journalId)?.code ?? '', e.reference || `P-${e.numero ?? ''}`,
          c?.numero ?? '', c?.libelle ?? '', l.tiersNom ?? '', l.libelle || e.libelle, l.debit, l.credit,
          e.statut === 'validee' ? 'Validée' : 'Brouillon',
        ];
      }),
  };
  const bal = calculerBalance(bundle.comptes, bundle.ecritures, bundle.lignes, exercice.id, { inclureBrouillons, journaux: bundle.journaux });
  const feuBalance = {
    nom: 'Balance',
    colonnes: [
      { titre: 'Compte', largeur: 11 }, { titre: 'Intitulé', largeur: 38 },
      { titre: 'Ouverture débit', largeur: 16, nombre: true }, { titre: 'Ouverture crédit', largeur: 16, nombre: true },
      { titre: 'Mouvement débit', largeur: 16, nombre: true }, { titre: 'Mouvement crédit', largeur: 16, nombre: true },
      { titre: 'Solde débiteur', largeur: 16, nombre: true }, { titre: 'Solde créditeur', largeur: 16, nombre: true },
    ],
    lignes: bal.map((b): Cell[] => [b.numero, b.libelle, b.ouvertureDebit, b.ouvertureCredit, b.mouvementDebit, b.mouvementCredit, b.soldeDebiteur, b.soldeCrediteur]),
  };
  const feuPlan = {
    nom: 'Plan comptable',
    colonnes: [{ titre: 'Compte', largeur: 12 }, { titre: 'Intitulé', largeur: 48 }, { titre: 'Classe', largeur: 8 }, { titre: 'Lettrable', largeur: 10 }],
    lignes: [...bundle.comptes].sort((a, b) => a.numero.localeCompare(b.numero)).map((c): Cell[] => [c.numero, c.libelle, Number(c.numero[0]) || null, c.lettrable ? 'Oui' : 'Non']),
  };

  const jour = new Date().toISOString().slice(0, 10);
  const base = `${bundle.dossier.nom.replace(/[^\w-]+/g, '-')}-${exercice.libelle.replace(/[^\w-]+/g, '-')}`;
  if (kind === 'ecritures') return telechargerClasseur(`ecritures-${base}-${jour}.xlsx`, [feuEcritures]);
  if (kind === 'balance') return telechargerClasseur(`balance-${base}-${jour}.xlsx`, [feuBalance]);
  if (kind === 'plan') return telechargerClasseur(`plan-comptable-${base}-${jour}.xlsx`, [feuPlan]);
  return telechargerClasseur(`comptabilite-${base}-${jour}.xlsx`, [feuEcritures, feuBalance, feuPlan]);
}

/** Lit la première feuille d'un .xlsx et la convertit en texte délimité (;) pour les analyseurs d'import existants. */
export async function xlsxVersTexte(fichier: File): Promise<string> {
  const ExcelJS = (await import('exceljs')).default;
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(await fichier.arrayBuffer());
  const ws = wb.worksheets[0];
  if (!ws) throw new Error('Le classeur ne contient aucune feuille.');
  const lignes: string[] = [];
  ws.eachRow({ includeEmpty: false }, (row) => {
    const vals: string[] = [];
    const n = Math.max(row.cellCount, row.actualCellCount);
    for (let i = 1; i <= n; i++) {
      const v = row.getCell(i).value as unknown;
      let t = '';
      if (v instanceof Date) t = v.toISOString().slice(0, 10);
      else if (v && typeof v === 'object' && 'result' in (v as object)) t = String((v as { result: unknown }).result ?? '');
      else if (v && typeof v === 'object' && 'richText' in (v as object)) t = (v as { richText: Array<{ text: string }> }).richText.map((r) => r.text).join('');
      else if (v !== null && v !== undefined) t = String(v);
      vals.push('"' + t.replace(/"/g, '""').replace(/[\r\n]+/g, ' ') + '"');
    }
    lignes.push(vals.join(';'));
  });
  return lignes.join('\n');
}
