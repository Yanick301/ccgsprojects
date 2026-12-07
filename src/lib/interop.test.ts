import test from 'node:test';
import assert from 'node:assert/strict';
import {
  analyserFichierBalance,
  analyserFichierEcritures,
  analyserFichierPlan,
  genererExportBalanceLogiciel,
  genererExportHypersoftEcritures,
  genererExportPerfectoEcritures,
  genererExportSageEcritures,
  genererModeleCsv,
  normaliserDateImport,
  parserMontantImport,
  suggererMappingJournaux,
} from './interop';
import { calculerBalance } from './accounting';
import type { Compte, Ecriture, Exercice, Journal, LigneEcriture } from './types';

test('normaliserDateImport and parserMontantImport parse French & software formats cleanly', () => {
  assert.equal(normaliserDateImport('10/11/2026'), '2026-11-10');
  assert.equal(normaliserDateImport('2026-11-10'), '2026-11-10');
  assert.equal(normaliserDateImport('20261110'), '2026-11-10');
  assert.equal(normaliserDateImport('101126'), '2026-11-10');
  assert.equal(parserMontantImport('1 500 000'), 1500000);
  assert.equal(parserMontantImport('88\u202f500,00 FCFA'), 88500);
  assert.equal(parserMontantImport('(45000)'), -45000);
});

test('analyserFichierEcritures parses Hypersoft CSV with French dates & journal mapping', () => {
  const csv = genererModeleCsv('hypersoft');
  const res = analyserFichierEcritures(csv, {
    journalMapping: { AC: 'AC' },
  });
  assert.equal(res.formatDetecte, 'hypersoft');
  assert.equal(res.entries.length, 1);
  assert.equal(res.entries[0].datePiece, '2026-11-10');
  assert.equal(res.entries[0].equilibre, true);
  assert.equal(res.entries[0].totalDebit, 88500);
  assert.equal(res.entries[0].totalCredit, 88500);
  assert.equal(res.entries[0].lignes[2].tiersNom, 'Papeterie Cotonou');
  assert.equal(res.entries[0].lignes[2].echeance, '2026-12-10');
});

test('analyserFichierEcritures parses Perfecto CSV with Compte de Tiers & maps VT -> VE', () => {
  const csv = genererModeleCsv('perfecto');
  const jMap = suggererMappingJournaux(['VT'], ['AC', 'VE', 'BQ', 'OD', 'AN']);
  assert.equal(jMap.VT, 'VE');

  const res = analyserFichierEcritures(csv, { journalMapping: jMap });
  assert.equal(res.formatDetecte, 'perfecto');
  assert.equal(res.entries.length, 1);
  assert.equal(res.entries[0].journalCode, 'VE');
  assert.equal(res.entries[0].reference, 'FAC-PF-204');
  assert.equal(res.entries[0].lignes[0].tiersNom, 'CLI-GOLFE');
  assert.equal(res.entries[0].equilibre, true);
  assert.equal(res.entries[0].totalDebit, 236000);
});

test('analyserFichierEcritures parses Sage 100 TSV with Sens D/C & DDMMYY dates', () => {
  const tsv = [
    'CodeJournal\tDate\tNumPiece\tCompteGeneral\tCompteTiers\tLibelle\tSens\tMontant',
    'HA\t151126\tF-01\t6011\t\tAchat marchandises\tD\t500000',
    'HA\t151126\tF-01\t4011\tFRN-OUEST\tAchat marchandises\tC\t500000',
  ].join('\n');

  const jMap = suggererMappingJournaux(['HA'], ['AC', 'VE', 'BQ', 'OD']);
  const res = analyserFichierEcritures(tsv, { journalMapping: jMap });
  assert.equal(res.formatDetecte, 'sage');
  assert.equal(res.entries[0].journalCode, 'AC');
  assert.equal(res.entries[0].datePiece, '2026-11-15');
  assert.equal(res.entries[0].totalDebit, 500000);
  assert.equal(res.entries[0].totalCredit, 500000);
  assert.equal(res.entries[0].equilibre, true);
});

test('analyserFichierBalance & analyserFichierPlan parse opening balances & charts accurately', () => {
  const bal = analyserFichierBalance(genererModeleCsv('balance'));
  assert.equal(bal.rows.length, 3);
  assert.equal(bal.totalDebit, 5000000);
  assert.equal(bal.totalCredit, 5000000);
  assert.equal(bal.equilibre, true);

  const plan = analyserFichierPlan(genererModeleCsv('plan'));
  assert.equal(plan.rows.length, 3);
  assert.equal(plan.rows[0].lettrable, true);
  assert.equal(plan.rows[2].lettrable, false);
});

test('Bidirectional exports (Hypersoft, Perfecto, Sage, Balance) round-trip cleanly', () => {
  const comptes: Compte[] = [
    { id: 'c411', dossierId: 'd1', numero: '411', libelle: 'Clients', classe: 4, sensNormal: 'debiteur', lettrable: true, personnalise: false, actif: true },
    { id: 'c701', dossierId: 'd1', numero: '701', libelle: 'Ventes', classe: 7, sensNormal: 'crediteur', lettrable: false, personnalise: false, actif: true },
  ];
  const journaux: Journal[] = [
    { id: 'jve', dossierId: 'd1', code: 'VE', libelle: 'Ventes', type: 'ventes', actif: true },
  ];
  const ex: Exercice = {
    id: 'ex1',
    dossierId: 'd1',
    libelle: 'Exercice 2026',
    debut: '2026-01-01',
    fin: '2026-12-31',
    statut: 'ouvert',
    reportsVerrouillesLe: null,
    clotureLe: null,
  };
  const ecritures: Ecriture[] = [
    {
      id: 'e1',
      dossierId: 'd1',
      exerciceId: 'ex1',
      journalId: 'jve',
      numero: 1,
      datePiece: '2026-05-12',
      libelle: 'Vente client Golfe',
      reference: 'FAC-12',
      origine: 'manuelle',
      statut: 'validee',
      creePar: 'test',
      validePar: 'test',
      createdAt: '2026-05-12T00:00:00Z',
      updatedAt: '2026-05-12T00:00:00Z',
      valideLe: '2026-05-12T00:00:00Z',
    },
  ];
  const lignes: LigneEcriture[] = [
    { id: 'l1', dossierId: 'd1', ecritureId: 'e1', compteId: 'c411', tiersNom: 'Golfe SA', libelle: 'Facture 12', debit: 1200000, credit: 0, lettrageCode: null, lettrageDate: null, pointee: false, pointeeLe: null, echeance: '2026-06-12' },
    { id: 'l2', dossierId: 'd1', ecritureId: 'e1', compteId: 'c701', tiersNom: null, libelle: 'Vente marchandises', debit: 0, credit: 1200000, lettrageCode: null, lettrageDate: null, pointee: false, pointeeLe: null, echeance: null },
  ];

  const expHs = genererExportHypersoftEcritures(ecritures, lignes, comptes, journaux, ex);
  const reHs = analyserFichierEcritures(expHs);
  assert.equal(reHs.formatDetecte, 'hypersoft');
  assert.equal(reHs.entries[0].totalDebit, 1200000);
  assert.equal(reHs.entries[0].lignes[0].echeance, '2026-06-12');

  const expPf = genererExportPerfectoEcritures(ecritures, lignes, comptes, journaux, ex);
  const rePf = analyserFichierEcritures(expPf);
  assert.equal(rePf.formatDetecte, 'perfecto');
  assert.equal(rePf.entries[0].lignes[0].tiersNom, 'Golfe SA');

  const expSage = genererExportSageEcritures(ecritures, lignes, comptes, journaux, ex);
  const reSage = analyserFichierEcritures(expSage);
  assert.equal(reSage.formatDetecte, 'sage');
  assert.equal(reSage.entries[0].totalCredit, 1200000);

  const bal = calculerBalance(comptes, ecritures, lignes, 'ex1', { journaux });
  const balHs = genererExportBalanceLogiciel('hypersoft', bal);
  const reBal = analyserFichierBalance(balHs);
  assert.equal(reBal.equilibre, true);
  assert.equal(reBal.totalDebit, 1200000);
});
