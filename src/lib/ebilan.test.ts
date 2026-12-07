import test from 'node:test';
import assert from 'node:assert/strict';
import { calculerEtatsFinanciers } from './accounting';
import { exporterEBilan } from './excel';
import type { Compte, Ecriture, Exercice, Journal, LigneEcriture } from './types';

const c = (id: string, numero: string, libelle: string, classe: number, sens: 'debiteur' | 'crediteur'): Compte =>
  ({ id, dossierId: 'd1', numero, libelle, classe, sensNormal: sens, lettrable: false, personnalise: false, actif: true }) as Compte;
const comptes = [c('c101', '101', 'Capital', 1, 'crediteur'), c('c521', '521', 'Banque', 5, 'debiteur'), c('c601', '601', 'Achats', 6, 'debiteur'), c('c701', '701', 'Ventes', 7, 'crediteur')];
const journaux: Journal[] = [{ id: 'jOD', dossierId: 'd1', code: 'OD', libelle: 'OD', type: 'od', actif: true } as Journal];
const ex: Exercice = { id: 'ex1', dossierId: 'd1', libelle: 'Exercice 2026', debut: '2026-01-01', fin: '2026-12-31', statut: 'ouvert', reportsVerrouillesLe: null, clotureLe: null };
const e = (id: string, n: number): Ecriture =>
  ({ id, dossierId: 'd1', exerciceId: 'ex1', journalId: 'jOD', numero: n, datePiece: '2026-03-01', libelle: id, reference: id, statut: 'validee', origine: 'manuelle', creePar: 'u', validePar: 'u' }) as Ecriture;
const l = (id: string, ecr: string, cpt: string, debit: number, credit: number): LigneEcriture =>
  ({ id, dossierId: 'd1', ecritureId: ecr, compteId: cpt, tiersNom: null, libelle: null, debit, credit, lettrageCode: null, lettrageDate: null, pointee: false, pointeeLe: null, echeance: null }) as LigneEcriture;

test('la version e-bilan produit un classeur complet avec des contrôles concordants', async () => {
  const ecritures = [e('e1', 1), e('e2', 2), e('e3', 3)];
  const lignes = [l('1', 'e1', 'c521', 1000000, 0), l('2', 'e1', 'c101', 0, 1000000), l('3', 'e2', 'c601', 300000, 0), l('4', 'e2', 'c521', 0, 300000), l('5', 'e3', 'c521', 800000, 0), l('6', 'e3', 'c701', 0, 800000)];
  const etats = calculerEtatsFinanciers('normal', comptes, ecritures, lignes, 'ex1', journaux);
  const g = globalThis as any;
  const saved = { doc: g.document, cu: URL.createObjectURL, ru: URL.revokeObjectURL };
  let blob: Blob | null = null;
  let nom = '';
  g.document = { createElement: () => ({ click() {}, set href(_v: string) {}, set download(v: string) { nom = v; } }) };
  URL.createObjectURL = ((b: Blob) => { blob = b; return 'blob:x'; }) as typeof URL.createObjectURL;
  URL.revokeObjectURL = () => {};
  try {
    const bundle: any = { dossier: { id: 'd1', nom: 'Test SARL', referentiel: 'syscohada', regime: 'normal', pays: 'CI', deviseCode: 'XOF', nif: '123' } };
    await exporterEBilan(bundle, ex, etats);
  } finally {
    g.document = saved.doc; URL.createObjectURL = saved.cu; URL.revokeObjectURL = saved.ru;
  }
  assert.ok(blob);
  assert.match(nom, /^e-bilan-Test-SARL/);
  const ExcelJS = (await import('exceljs')).default;
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(await (blob as Blob).arrayBuffer());
  assert.deepEqual(wb.worksheets.map((w) => w.name), ['Identification', 'Bilan actif', 'Bilan passif', 'Compte de résultat', 'Soldes intermédiaires', 'Flux de trésorerie', 'Contrôles']);
  const verdicts: string[] = [];
  wb.getWorksheet('Contrôles')!.eachRow((r, i) => { if (i > 4) verdicts.push(String(r.getCell(4).value)); });
  assert.ok(verdicts.length >= 3, 'au moins 3 contrôles');
  assert.deepEqual([...new Set(verdicts)], ['Concordant'], verdicts.join(','));
  assert.equal(etats.resultatNet, 500000);
});
