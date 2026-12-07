import type { DossierBundle } from '../api';
import type { Exercice, EtatsFinanciers, PosteEtat } from './types';
import { calculerBalance } from './accounting';

type Cell = string | number | null;

/** Construit un classeur .xlsx (feuilles, en-têtes figés, largeurs, formats numériques) et le télécharge. */
async function telechargerClasseur(
  nomFichier: string,
  feuilles: Array<{ nom: string; colonnes: Array<{ titre: string; largeur: number; nombre?: boolean }>; lignes: Cell[][] }>
) {
  const ExcelJS = (await import('exceljs')).default;
  const wb = new ExcelJS.Workbook();
  wb.creator = 'COMPTA+';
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


/**
 * Liasse « e-bilan » : classeur .xlsx reprenant les états financiers de l'exercice
 * (identification, bilan actif/passif, compte de résultat, SIG, flux de trésorerie, contrôles).
 * Présentation de travail : elle n'a pas été validée par une administration fiscale.
 */
export async function exporterEBilan(bundle: DossierBundle, exercice: Exercice, etats: EtatsFinanciers): Promise<void> {
  const ExcelJS = (await import('exceljs')).default;
  const wb = new ExcelJS.Workbook();
  wb.creator = 'COMPTA+';
  wb.created = new Date();
  const d = bundle.dossier;
  const fr = (iso: string) => iso.split('-').reverse().join('/');
  const NAVY = 'FF082B4F';
  const GRIS = 'FFE9EFF5';

  const entete = (ws: import('exceljs').Worksheet, titre: string, nbCols: number) => {
    ws.addRow([titre]).font = { bold: true, size: 14, color: { argb: NAVY } };
    ws.addRow([`${d.nom} · exercice du ${fr(exercice.debut)} au ${fr(exercice.fin)} · ${d.deviseCode}`]).font = { color: { argb: 'FF4F6073' } };
    ws.addRow([]);
    ws.mergeCells(1, 1, 1, nbCols);
    ws.mergeCells(2, 1, 2, nbCols);
  };
  const titreCols = (ws: import('exceljs').Worksheet, cols: string[]) => {
    const r = ws.addRow(cols);
    r.font = { bold: true, color: { argb: 'FFFFFFFF' } };
    r.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: NAVY } };
    r.alignment = { vertical: 'middle', wrapText: true };
    return r;
  };
  const styleLigne = (r: import('exceljs').Row, p: { isHeader?: boolean; isSubtotal?: boolean; isTotal?: boolean }) => {
    if (p.isHeader || p.isSubtotal || p.isTotal) {
      r.font = { bold: true };
      r.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: GRIS } };
    }
  };
  const nombres = (ws: import('exceljs').Worksheet, debut: number) => {
    for (let c = debut; c <= ws.columnCount; c++) ws.getColumn(c).numFmt = '#,##0;[Red]-#,##0';
  };

  // 1. Identification
  const id = wb.addWorksheet('Identification');
  id.columns = [{ width: 34 }, { width: 50 }];
  entete(id, 'Fiche d’identification', 2);
  const infos: Array<[string, string]> = [
    ['Entité', d.nom],
    ['Référentiel', d.referentiel === 'syscebnl' ? 'SYSCEBNL' : 'SYSCOHADA révisé'],
    ['Régime', String(etats.regime)],
    ['Pays', d.pays],
    ['Numéro d’identification fiscale', d.nif ?? ''],
    ['Devise', d.deviseCode],
    ['Exercice', exercice.libelle],
    ['Début', fr(exercice.debut)],
    ['Fin', fr(exercice.fin)],
    ['Statut de l’exercice', String(exercice.statut)],
    ['Édité le', fr(new Date().toISOString().slice(0, 10))],
  ];
  infos.forEach(([k, v]) => { id.addRow([k, v]).getCell(1).font = { bold: true }; });
  id.addRow([]);
  id.addRow(['Mention']).font = { bold: true };
  const mention = id.addRow(['Présentation de travail issue de la comptabilité. Elle n’a pas été validée par une administration : vérifiez-la avant tout dépôt.']);
  mention.alignment = { wrapText: true, vertical: 'top' };
  id.mergeCells(mention.number, 1, mention.number, 2);
  mention.height = 48;

  // 2. Bilan actif
  const act = wb.addWorksheet('Bilan actif', { views: [{ state: 'frozen', ySplit: 4 }] });
  act.columns = [{ width: 7 }, { width: 52 }, { width: 16 }, { width: 16 }, { width: 16 }, { width: 16 }];
  entete(act, 'Bilan · Actif', 6);
  titreCols(act, ['Réf.', 'Libellé', 'Brut', 'Amort. / prov.', 'Net', 'Net N-1']);
  const poste = (ws: import('exceljs').Worksheet, p: PosteEtat, avecBrut: boolean) => {
    const r = avecBrut
      ? ws.addRow([p.ref, p.libelle, p.isHeader ? null : p.brut ?? null, p.isHeader ? null : p.amortProv ?? null, p.isHeader ? null : p.net, p.isHeader ? null : p.netPrecedent ?? null])
      : ws.addRow([p.ref, p.libelle, p.isHeader ? null : p.net, p.isHeader ? null : p.netPrecedent ?? null]);
    styleLigne(r, p);
  };
  etats.bilanActif.forEach((p) => poste(act, p, true));
  nombres(act, 3);

  // 3. Bilan passif
  const pas = wb.addWorksheet('Bilan passif', { views: [{ state: 'frozen', ySplit: 4 }] });
  pas.columns = [{ width: 7 }, { width: 58 }, { width: 16 }, { width: 16 }];
  entete(pas, 'Bilan · Passif', 4);
  titreCols(pas, ['Réf.', 'Libellé', 'Net', 'Net N-1']);
  etats.bilanPassif.forEach((p) => poste(pas, p, false));
  nombres(pas, 3);

  // 4. Compte de résultat
  const cr = wb.addWorksheet('Compte de résultat', { views: [{ state: 'frozen', ySplit: 4 }] });
  cr.columns = [{ width: 7 }, { width: 58 }, { width: 16 }, { width: 16 }];
  entete(cr, 'Compte de résultat', 4);
  titreCols(cr, ['Réf.', 'Libellé', 'Exercice N', 'Exercice N-1']);
  const sec = (t: string) => { const r = cr.addRow(['', t]); r.font = { bold: true, color: { argb: NAVY } }; };
  sec('Charges');
  etats.resultatCharges.forEach((p) => poste(cr, p, false));
  cr.addRow([]);
  sec('Produits');
  etats.resultatProduits.forEach((p) => poste(cr, p, false));
  nombres(cr, 3);

  // 5. SIG
  const sig = wb.addWorksheet('Soldes intermédiaires', { views: [{ state: 'frozen', ySplit: 4 }] });
  sig.columns = [{ width: 7 }, { width: 58 }, { width: 16 }, { width: 16 }];
  entete(sig, 'Soldes intermédiaires de gestion', 4);
  titreCols(sig, ['Réf.', 'Libellé', 'Exercice N', 'Exercice N-1']);
  etats.resultatSig.forEach((l) => styleLigne(sig.addRow([l.ref, l.libelle, l.net, l.netPrecedent ?? null]), { isSubtotal: l.isSubtotal }));
  nombres(sig, 3);

  // 6. Flux de trésorerie
  const tft = wb.addWorksheet('Flux de trésorerie', { views: [{ state: 'frozen', ySplit: 4 }] });
  tft.columns = [{ width: 7 }, { width: 58 }, { width: 16 }, { width: 16 }];
  entete(tft, 'Tableau des flux de trésorerie', 4);
  titreCols(tft, ['Réf.', 'Libellé', 'Exercice N', 'Exercice N-1']);
  etats.tftLignes.forEach((l) => {
    const x = l as unknown as { isHeader?: boolean; isSubtotal?: boolean; isTotal?: boolean; net?: number; netPrecedent?: number; montant?: number };
    const v = x.net ?? x.montant ?? null;
    styleLigne(tft.addRow([l.ref, l.libelle, x.isHeader ? null : v, x.isHeader ? null : x.netPrecedent ?? null]), x);
  });
  nombres(tft, 3);

  // 7. Contrôles
  const ct = wb.addWorksheet('Contrôles');
  ct.columns = [{ width: 54 }, { width: 18 }, { width: 18 }, { width: 14 }];
  entete(ct, 'Contrôles de cohérence', 4);
  titreCols(ct, ['Contrôle', 'Valeur A', 'Valeur B', 'Résultat']);
  const resBilan = etats.bilanPassif.find((p) => /résultat net/i.test(p.libelle) && !p.isHeader)?.net ?? null;
  const controles: Array<[string, number, number]> = [
    ['Total actif net = total passif', etats.totalActifNet, etats.totalPassif],
    ['Total produits − total charges = résultat net', etats.totalProduits - etats.totalCharges, etats.resultatNet],
    ...(resBilan !== null ? [['Résultat du bilan = résultat du compte de résultat', resBilan, etats.resultatNet] as [string, number, number]] : []),
    ['Trésorerie de clôture (flux) = trésorerie du bilan', etats.flux.tresorerieCloture, etats.flux.tresorerieReelleCloture],
  ];
  controles.forEach(([l, a, b]) => {
    const ok = Math.abs(a - b) < 1;
    const r = ct.addRow([l, a, b, ok ? 'Concordant' : 'Écart']);
    r.getCell(4).font = { bold: true, color: { argb: ok ? 'FF0D7A68' : 'FFF23436' } };
  });
  ct.getColumn(2).numFmt = '#,##0;[Red]-#,##0';
  ct.getColumn(3).numFmt = '#,##0;[Red]-#,##0';

  const buf = await wb.xlsx.writeBuffer();
  const blob = new Blob([buf], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `e-bilan-${d.nom.replace(/[^\w-]+/g, '-')}-${exercice.libelle.replace(/[^\w-]+/g, '-')}.xlsx`;
  a.click();
  URL.revokeObjectURL(url);
}
