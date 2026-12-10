import test from 'node:test';
import assert from 'node:assert/strict';
import JSZip from 'jszip';
import { genererEBilan } from './ebilan';
import type { Compte, Ecriture, Exercice, Journal, LigneEcriture } from '../src/lib/types';
import { calculerEtatsFinanciers } from '../src/lib/accounting';

const c = (id: string, numero: string, libelle: string, classe: number, sens: 'debiteur' | 'crediteur'): Compte =>
  ({ id, dossierId: 'd1', numero, libelle, classe, sensNormal: sens, lettrable: false, personnalise: false, actif: true }) as Compte;
const comptes = [c('c101', '101', 'Capital', 1, 'crediteur'), c('c521', '521', 'Banque', 5, 'debiteur'), c('c601', '601', 'Achats', 6, 'debiteur'), c('c701', '701', 'Ventes', 7, 'crediteur')];
const journaux: Journal[] = [{ id: 'jOD', dossierId: 'd1', code: 'OD', libelle: 'OD', type: 'od', actif: true } as Journal];
const ex: Exercice = { id: 'ex1', dossierId: 'd1', libelle: 'Exercice 2026', debut: '2026-01-01', fin: '2026-12-31', statut: 'ouvert', reportsVerrouillesLe: null, clotureLe: null };
const e = (id: string, n: number): Ecriture =>
  ({ id, dossierId: 'd1', exerciceId: 'ex1', journalId: 'jOD', numero: n, datePiece: '2026-03-01', libelle: id, reference: id, statut: 'validee', origine: 'manuelle', creePar: 'u', validePar: 'u' }) as Ecriture;
const l = (id: string, ecr: string, cpt: string, debit: number, credit: number): LigneEcriture =>
  ({ id, dossierId: 'd1', ecritureId: ecr, compteId: cpt, tiersNom: null, libelle: null, debit, credit, lettrageCode: null, lettrageDate: null, pointee: false, pointeeLe: null, echeance: null }) as LigneEcriture;

test('la liasse e-bilan remplit le modèle officiel avec les états du dossier', async () => {
  const ecritures = [e('e1', 1), e('e2', 2), e('e3', 3)];
  const lignes = [l('1', 'e1', 'c521', 1000000, 0), l('2', 'e1', 'c101', 0, 1000000), l('3', 'e2', 'c601', 300000, 0), l('4', 'e2', 'c521', 0, 300000), l('5', 'e3', 'c521', 800000, 0), l('6', 'e3', 'c701', 0, 800000)];
  const etats = calculerEtatsFinanciers('normal', comptes, ecritures, lignes, 'ex1', journaux);
  const bundle: any = {
    dossier: { id: 'd1', nom: "SARL L'Étoile & Fils", referentiel: 'syscohada', regime: 'normal', pays: 'BJ', deviseCode: 'XOF', nif: '3202112851106', identite: { sigle: 'ETOILE', adresse: 'Rue 12', ville: 'Cotonou', activite: 'Commerce' } },
    exercices: [ex], comptes, ecritures, lignes, journaux, immobilisations: [],
  };
  const buf = await genererEBilan({ bundle, exercice: ex, etats });
  const zip = await JSZip.loadAsync(buf);
  // le modèle garde sa macro et son type de fichier
  assert.ok(zip.file('xl/vbaProject.bin'), 'macro conservée');
  assert.match(await zip.file('[Content_Types].xml')!.async('string'), /macroEnabled/);
  const wb = await zip.file('xl/workbook.xml')!.async('string');
  assert.match(wb, /<definedName name="_nSo"[^>]*>"SARL L'Étoile &amp; Fils"</);
  assert.match(wb, /fullCalcOnLoad="1"/);

  // lecture avec exceljs : valeurs des cases
  const ExcelJS = (await import('exceljs')).default;
  const w = new ExcelJS.Workbook();
  await w.xlsx.load(buf as any);
  const val = (f: string, a: string) => { const v = w.getWorksheet(f)!.getCell(a).value as any; return v && typeof v === 'object' && 'result' in v ? v.result : v; };
  assert.equal(val('GARDE', 'D22'), "SARL L'Étoile & Fils");
  assert.equal(val('GARDE', 'D30'), '3202112851106');
  assert.equal(val('RESULTAT', 'I11'), 800000);          // TA ventes
  assert.equal(val('RESULTAT', 'I12'), -300000);         // RA achats de marchandises (601)
  assert.equal(val('PASSIF', 'H11'), 1000000);           // CA capital
  assert.equal(val('BILAN', 'M11'), 1000000);
  assert.equal(val('BILAN', 'F36'), 1500000);            // BS banque brut
  assert.equal(val('ACTIF', 'F36'), 1500000);
  // les chiffres de l'exemple du modèle ne subsistent nulle part
  for (const [f, a] of [['PASSIF', 'H17'], ['BILAN', 'M17'], ['NOTE 6', 'E9'], ['NOTE 11', 'E9']]) assert.ok([0, null, undefined, ''].includes(val(f, a) as any), `${f}!${a} = ${val(f, a)}`);
  assert.equal(etats.resultatNet, 500000);
});

test('les notes 6, 7 et 21 sont calculées depuis la balance', async () => {
  const cs = [c('c101', '101', 'Capital', 1, 'crediteur'), c('c311', '311', 'Marchandises', 3, 'debiteur'), c('c411', '4111', 'Clients', 4, 'debiteur'), c('c4192', '4192', 'Avances groupe', 4, 'crediteur'), c('c491', '491', 'Dépréciations clients', 4, 'crediteur'), c('c701', '701', 'Ventes', 7, 'crediteur'), c('c706', '706', 'Services', 7, 'crediteur')];
  const ecritures = [e('e1', 1), e('e2', 2)];
  const lignes = [
    l('1', 'e1', 'c311', 500000, 0), l('2', 'e1', 'c411', 300000, 0), l('3', 'e1', 'c4192', 0, 40000), l('4', 'e1', 'c491', 0, 20000), l('5', 'e1', 'c101', 0, 740000),
    l('6', 'e2', 'c411', 1000000, 0), l('7', 'e2', 'c701', 0, 700000), l('8', 'e2', 'c706', 0, 300000),
  ];
  const etats = calculerEtatsFinanciers('normal', cs, ecritures, lignes, 'ex1', journaux);
  const bundle: any = { dossier: { id: 'd1', nom: 'Test', referentiel: 'syscohada', regime: 'normal', pays: 'BJ', deviseCode: 'XOF', identite: {} }, exercices: [ex], comptes: cs, ecritures, lignes, journaux, immobilisations: [] };
  const buf = await genererEBilan({ bundle, exercice: ex, etats });
  const ExcelJS = (await import('exceljs')).default;
  const w = new ExcelJS.Workbook();
  await w.xlsx.load(buf as any);
  const val = (f: string, a: string) => w.getWorksheet(f)!.getCell(a).value as any;
  assert.equal(val('NOTE 6', 'E9'), 500000);     // marchandises
  assert.equal(val('NOTE 6', 'G9'), 0);          // pas d'exercice précédent
  assert.equal(val('NOTE 7', 'E9'), 1300000);    // clients
  assert.equal(val('NOTE 7', 'E18'), -20000);    // dépréciations en négatif
  assert.equal(val('NOTE 7', 'E21'), 40000);     // avances groupe
  assert.equal(val('NOTE 21', 'F9').formula, 'RESULTAT!I18'); // la note 21 est reliée au compte de résultat par le modèle
});
