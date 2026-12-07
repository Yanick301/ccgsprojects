import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculerBalance,
  calculerBalanceAgee,
  calculerDashboardStats,
  calculerDeclarationTva,
  calculerEquilibre,
  calculerEtatsFinanciers,
  calculerGrandLivre,
  calculerTableauAmortissement,
  detecterAnomalies,
  formatMontant,
  genererFec,
} from './accounting';
import type { Compte, Ecriture, Exercice, Immobilisation, Journal, LigneEcriture } from './types';

const comptesSample: Compte[] = [
  { id: 'c101', dossierId: 'd1', numero: '101', libelle: 'Capital social', classe: 1, sensNormal: 'crediteur', lettrable: false, personnalise: false, actif: true },
  { id: 'c162', dossierId: 'd1', numero: '162', libelle: 'Emprunts et dettes auprès des établissements de crédit', classe: 1, sensNormal: 'crediteur', lettrable: false, personnalise: false, actif: true },
  { id: 'c245', dossierId: 'd1', numero: '245', libelle: 'Matériel de transport', classe: 2, sensNormal: 'debiteur', lettrable: false, personnalise: false, actif: true },
  { id: 'c2845', dossierId: 'd1', numero: '2845', libelle: 'Amortissements matériel de transport', classe: 2, sensNormal: 'crediteur', lettrable: false, personnalise: false, actif: true },
  { id: 'c401', dossierId: 'd1', numero: '401', libelle: 'Fournisseurs', classe: 4, sensNormal: 'crediteur', lettrable: true, personnalise: false, actif: true },
  { id: 'c411', dossierId: 'd1', numero: '411', libelle: 'Clients', classe: 4, sensNormal: 'debiteur', lettrable: true, personnalise: false, actif: true },
  { id: 'c4431', dossierId: 'd1', numero: '4431', libelle: 'TVA facturée sur ventes', classe: 4, sensNormal: 'crediteur', lettrable: false, personnalise: false, actif: true },
  { id: 'c4452', dossierId: 'd1', numero: '4452', libelle: 'TVA récupérable sur achats', classe: 4, sensNormal: 'debiteur', lettrable: false, personnalise: false, actif: true },
  { id: 'c485', dossierId: 'd1', numero: '485', libelle: "Créances sur cessions d'immobilisations", classe: 4, sensNormal: 'debiteur', lettrable: false, personnalise: false, actif: true },
  { id: 'c521', dossierId: 'd1', numero: '521', libelle: 'Banques locales', classe: 5, sensNormal: 'debiteur', lettrable: false, personnalise: false, actif: true },
  { id: 'c601', dossierId: 'd1', numero: '601', libelle: 'Achats de marchandises', classe: 6, sensNormal: 'debiteur', lettrable: false, personnalise: false, actif: true },
  { id: 'c661', dossierId: 'd1', numero: '661', libelle: 'Rémunérations directes versées au personnel', classe: 6, sensNormal: 'debiteur', lettrable: false, personnalise: false, actif: true },
  { id: 'c6813', dossierId: 'd1', numero: '6813', libelle: 'Dotations aux amortissements corporels', classe: 6, sensNormal: 'debiteur', lettrable: false, personnalise: false, actif: true },
  { id: 'c701', dossierId: 'd1', numero: '701', libelle: 'Ventes de marchandises', classe: 7, sensNormal: 'crediteur', lettrable: false, personnalise: false, actif: true },
  { id: 'c812', dossierId: 'd1', numero: '812', libelle: "Valeurs comptables des cessions d'immobilisations corporelles", classe: 8, sensNormal: 'debiteur', lettrable: false, personnalise: false, actif: true },
  { id: 'c822', dossierId: 'd1', numero: '822', libelle: "Produits des cessions d'immobilisations corporelles", classe: 8, sensNormal: 'crediteur', lettrable: false, personnalise: false, actif: true },
];

const journauxSample: Journal[] = [
  { id: 'jAN', dossierId: 'd1', code: 'AN', libelle: 'À-nouveaux', type: 'a_nouveaux', actif: true },
  { id: 'jAC', dossierId: 'd1', code: 'AC', libelle: 'Achats', type: 'achats', actif: true },
  { id: 'jVT', dossierId: 'd1', code: 'VT', libelle: 'Ventes', type: 'ventes', actif: true },
  { id: 'jOD', dossierId: 'd1', code: 'OD', libelle: 'Opérations diverses', type: 'od', actif: true },
];

const exerciceSample: Exercice = {
  id: 'ex1',
  dossierId: 'd1',
  libelle: 'Exercice 2026',
  debut: '2026-01-01',
  fin: '2026-12-31',
  statut: 'ouvert',
  reportsVerrouillesLe: null,
  clotureLe: null,
};

test('formatMontant formats XOF integers with thin spaces and proper minus sign', () => {
  assert.equal(formatMontant(5530000), '5\u202f530\u202f000');
  assert.equal(formatMontant(-125000), '−125\u202f000');
  assert.equal(formatMontant(0), '0');
});

test('calculerEquilibre rejects imbalanced or single-line entries and accepts balanced ones', () => {
  assert.equal(calculerEquilibre([{ compteId: 'c601', debit: 1000, credit: 0 }]).equilibre, false);
  assert.equal(
    calculerEquilibre([
      { compteId: 'c601', debit: 1000, credit: 0 },
      { compteId: 'c401', debit: 0, credit: 900 },
    ]).equilibre,
    false
  );
  assert.equal(
    calculerEquilibre([
      { compteId: 'c601', debit: 1000, credit: 100 },
      { compteId: 'c401', debit: 0, credit: 900 },
    ]).equilibre,
    false
  );
  const ok = calculerEquilibre([
    { compteId: 'c601', debit: 1000, credit: 0 },
    { compteId: 'c401', debit: 0, credit: 1000 },
  ]);
  assert.equal(ok.equilibre, true);
  assert.equal(ok.totalDebit, 1000);
});

test('OHADA Bilan Actif equals Bilan Passif, SIG cascade (XA..XI) and TFT ZH reconcile exactly', () => {
  const ecritures: Ecriture[] = [
    { id: 'e1', dossierId: 'd1', exerciceId: 'ex1', journalId: 'jAN', numero: 1, datePiece: '2026-01-01', libelle: 'Apport initial', reference: 'CAP-1', statut: 'validee', origine: 'manuelle', creePar: 'u1', validePar: 'u1', valideLe: '2026-01-01', createdAt: '', updatedAt: '' },
    { id: 'e2', dossierId: 'd1', exerciceId: 'ex1', journalId: 'jAC', numero: 1, datePiece: '2026-02-10', libelle: 'Achat marchandise', reference: 'FA-1', statut: 'validee', origine: 'manuelle', creePar: 'u1', validePar: 'u1', valideLe: '2026-02-10', createdAt: '', updatedAt: '' },
    { id: 'e3', dossierId: 'd1', exerciceId: 'ex1', journalId: 'jVT', numero: 1, datePiece: '2026-03-15', libelle: 'Vente client', reference: 'FV-1', statut: 'validee', origine: 'manuelle', creePar: 'u1', validePar: 'u1', valideLe: '2026-03-15', createdAt: '', updatedAt: '' },
    { id: 'e4', dossierId: 'd1', exerciceId: 'ex1', journalId: 'jOD', numero: 1, datePiece: '2026-04-01', libelle: 'Dotation amortissement', reference: 'AM-1', statut: 'validee', origine: 'amortissement', creePar: 'u1', validePar: 'u1', valideLe: '2026-04-01', createdAt: '', updatedAt: '' },
    { id: 'e5', dossierId: 'd1', exerciceId: 'ex1', journalId: 'jOD', numero: 2, datePiece: '2026-06-01', libelle: 'Emprunt & acquisition véhicule + cession partielle', reference: 'OD-2', statut: 'validee', origine: 'manuelle', creePar: 'u1', validePar: 'u1', valideLe: '2026-06-01', createdAt: '', updatedAt: '' },
  ];
  const lignes: LigneEcriture[] = [
    { id: 'l1', dossierId: 'd1', ecritureId: 'e1', compteId: 'c521', tiersNom: null, libelle: null, debit: 5000000, credit: 0, lettrageCode: null, lettrageDate: null, pointee: false, pointeeLe: null, echeance: null },
    { id: 'l2', dossierId: 'd1', ecritureId: 'e1', compteId: 'c245', tiersNom: null, libelle: null, debit: 3000000, credit: 0, lettrageCode: null, lettrageDate: null, pointee: false, pointeeLe: null, echeance: null },
    { id: 'l3', dossierId: 'd1', ecritureId: 'e1', compteId: 'c101', tiersNom: null, libelle: null, debit: 0, credit: 8000000, lettrageCode: null, lettrageDate: null, pointee: false, pointeeLe: null, echeance: null },
    { id: 'l4', dossierId: 'd1', ecritureId: 'e2', compteId: 'c601', tiersNom: null, libelle: null, debit: 1200000, credit: 0, lettrageCode: null, lettrageDate: null, pointee: false, pointeeLe: null, echeance: null },
    { id: 'l5', dossierId: 'd1', ecritureId: 'e2', compteId: 'c401', tiersNom: 'Fournisseur A', libelle: null, debit: 0, credit: 1200000, lettrageCode: null, lettrageDate: null, pointee: false, pointeeLe: null, echeance: '2026-03-10' },
    { id: 'l6', dossierId: 'd1', ecritureId: 'e3', compteId: 'c411', tiersNom: 'Client B', libelle: null, debit: 2500000, credit: 0, lettrageCode: null, lettrageDate: null, pointee: false, pointeeLe: null, echeance: '2026-04-15' },
    { id: 'l7', dossierId: 'd1', ecritureId: 'e3', compteId: 'c701', tiersNom: null, libelle: null, debit: 0, credit: 2500000, lettrageCode: null, lettrageDate: null, pointee: false, pointeeLe: null, echeance: null },
    { id: 'l8', dossierId: 'd1', ecritureId: 'e4', compteId: 'c6813', tiersNom: null, libelle: null, debit: 600000, credit: 0, lettrageCode: null, lettrageDate: null, pointee: false, pointeeLe: null, echeance: null },
    { id: 'l9', dossierId: 'd1', ecritureId: 'e4', compteId: 'c2845', tiersNom: null, libelle: null, debit: 0, credit: 600000, lettrageCode: null, lettrageDate: null, pointee: false, pointeeLe: null, echeance: null },
    // Loan 2M + new asset 1M + disposal of 500k (amort 200k, VNC 300k, sold 450k to 521)
    { id: 'l10', dossierId: 'd1', ecritureId: 'e5', compteId: 'c521', tiersNom: null, libelle: null, debit: 2000000, credit: 0, lettrageCode: null, lettrageDate: null, pointee: false, pointeeLe: null, echeance: null },
    { id: 'l11', dossierId: 'd1', ecritureId: 'e5', compteId: 'c162', tiersNom: null, libelle: null, debit: 0, credit: 2000000, lettrageCode: null, lettrageDate: null, pointee: false, pointeeLe: null, echeance: null },
    { id: 'l12', dossierId: 'd1', ecritureId: 'e5', compteId: 'c245', tiersNom: null, libelle: null, debit: 1000000, credit: 0, lettrageCode: null, lettrageDate: null, pointee: false, pointeeLe: null, echeance: null },
    { id: 'l13', dossierId: 'd1', ecritureId: 'e5', compteId: 'c521', tiersNom: null, libelle: null, debit: 0, credit: 1000000, lettrageCode: null, lettrageDate: null, pointee: false, pointeeLe: null, echeance: null },
    { id: 'l14', dossierId: 'd1', ecritureId: 'e5', compteId: 'c2845', tiersNom: null, libelle: null, debit: 200000, credit: 0, lettrageCode: null, lettrageDate: null, pointee: false, pointeeLe: null, echeance: null },
    { id: 'l15', dossierId: 'd1', ecritureId: 'e5', compteId: 'c812', tiersNom: null, libelle: null, debit: 300000, credit: 0, lettrageCode: null, lettrageDate: null, pointee: false, pointeeLe: null, echeance: null },
    { id: 'l16', dossierId: 'd1', ecritureId: 'e5', compteId: 'c245', tiersNom: null, libelle: null, debit: 0, credit: 500000, lettrageCode: null, lettrageDate: null, pointee: false, pointeeLe: null, echeance: null },
    { id: 'l17', dossierId: 'd1', ecritureId: 'e5', compteId: 'c521', tiersNom: null, libelle: null, debit: 450000, credit: 0, lettrageCode: null, lettrageDate: null, pointee: false, pointeeLe: null, echeance: null },
    { id: 'l18', dossierId: 'd1', ecritureId: 'e5', compteId: 'c822', tiersNom: null, libelle: null, debit: 0, credit: 450000, lettrageCode: null, lettrageDate: null, pointee: false, pointeeLe: null, echeance: null },
  ];

  const normal = calculerEtatsFinanciers('normal', comptesSample, ecritures, lignes, 'ex1', journauxSample);
  // Result = 2500000 - 1200000 - 600000 + 450000 - 300000 = 850000
  assert.equal(normal.resultatNet, 850000);
  assert.equal(normal.totalActifNet, normal.totalPassif);
  assert.equal(normal.equilibreBilan, true);
  // Check AUDCIF 2017 Bilan refs (no AX/AY/AC class 20)
  assert.equal(normal.bilanActif.some((p) => p.ref === 'BZ' && p.isTotal), true);
  assert.equal(normal.bilanActif.some((p) => p.ref === 'AX'), false);
  // Check SIG cascade
  const sigMap = new Map(normal.resultatSig.map((s) => [s.ref, s.net]));
  assert.equal(sigMap.get('XA'), 1300000); // Marge commerciale: 2.5M - 1.2M
  assert.equal(sigMap.get('XB'), 2500000); // CA
  assert.equal(sigMap.get('XE'), 700000);  // Résultat exploitation: 1.3M - 600k
  assert.equal(sigMap.get('XH'), 150000);  // Résultat HAO: 450k - 300k
  assert.equal(sigMap.get('XI'), 850000);  // Résultat net
  // Check TFT ZH === ZA + ZG === tresorerieReelleCloture
  const tftMap = new Map(normal.tftLignes.map((t) => [t.ref, t.net]));
  assert.equal(tftMap.get('ZA'), 5000000);
  assert.equal(tftMap.get('ZH'), normal.flux.tresorerieReelleCloture);
  assert.equal((tftMap.get('ZA') ?? 0) + (tftMap.get('ZG') ?? 0), tftMap.get('ZH'));

  const smt = calculerEtatsFinanciers('smt', comptesSample, ecritures, lignes, 'ex1', journauxSample);
  assert.equal(smt.totalActifNet, smt.totalPassif);
  assert.equal(smt.equilibreBilan, true);
  assert.equal(smt.bilanActif.some((p) => p.ref === 'SZ'), true);

  const stats = calculerDashboardStats(comptesSample, ecritures, lignes, 'ex1');
  assert.equal(stats.resultatProvisoire, 850000);
  assert.equal(stats.tresorerie, 6450000);
  assert.equal(stats.creancesClients, 2500000);
  assert.equal(stats.dettesFournisseurs, 1200000);

  const fec = genererFec(ecritures, lignes, comptesSample, journauxSample, exerciceSample);
  const fecLines = fec.split('\n');
  assert.equal(fecLines[0].split('\t').length, 18);
  assert.equal(fecLines.length, 19); // header + 18 lines

  const bal = calculerBalance(comptesSample, ecritures, lignes, 'ex1', { journaux: journauxSample });
  assert.equal(bal.reduce((s, b) => s + b.soldeDebiteur, 0), bal.reduce((s, b) => s + b.soldeCrediteur, 0));
});

test('SYSCEBNL Emplois-Ressources reconciles (GX === GY) and isolates Classe 9 CVN from Bilan and Résultat', () => {
  const comptesEbnl: Compte[] = [
    { id: 'e1011', dossierId: 'd2', numero: '1011', libelle: 'Dotation non consomptible', classe: 1, sensNormal: 'crediteur', lettrable: false, personnalise: false, actif: true },
    { id: 'e167', dossierId: 'd2', numero: '167', libelle: 'Fonds affectés aux projets', classe: 1, sensNormal: 'crediteur', lettrable: false, personnalise: false, actif: true },
    { id: 'e521', dossierId: 'd2', numero: '521', libelle: 'Banques projets', classe: 5, sensNormal: 'debiteur', lettrable: false, personnalise: false, actif: true },
    { id: 'e6281', dossierId: 'd2', numero: '6281', libelle: 'Frais de télécommunications', classe: 6, sensNormal: 'debiteur', lettrable: false, personnalise: false, actif: true },
    { id: 'e713', dossierId: 'd2', numero: '713', libelle: 'Subventions bailleurs', classe: 7, sensNormal: 'crediteur', lettrable: false, personnalise: false, actif: true },
    { id: 'e904', dossierId: 'd2', numero: '904', libelle: 'Bénévolat (emploi)', classe: 9, sensNormal: 'debiteur', lettrable: false, personnalise: false, actif: true },
    { id: 'e914', dossierId: 'd2', numero: '914', libelle: 'Bénévolat (ressource)', classe: 9, sensNormal: 'crediteur', lettrable: false, personnalise: false, actif: true },
  ];
  const jEbnl: Journal[] = [
    { id: 'ja', dossierId: 'd2', code: 'AN', libelle: 'AN', type: 'a_nouveaux', actif: true },
    { id: 'jb', dossierId: 'd2', code: 'BQ', libelle: 'BQ', type: 'banque', actif: true },
    { id: 'jo', dossierId: 'd2', code: 'OD', libelle: 'OD', type: 'od', actif: true },
  ];
  const ecris: Ecriture[] = [
    { id: 'x1', dossierId: 'd2', exerciceId: 'ex2', journalId: 'ja', numero: 1, datePiece: '2026-01-01', libelle: 'Ouverture', reference: 'AN-1', statut: 'validee', origine: 'manuelle', creePar: 'u', validePar: 'u', valideLe: '2026-01-01', createdAt: '', updatedAt: '' },
    { id: 'x2', dossierId: 'd2', exerciceId: 'ex2', journalId: 'jb', numero: 1, datePiece: '2026-02-10', libelle: 'Subvention & dépense', reference: 'BQ-1', statut: 'validee', origine: 'manuelle', creePar: 'u', validePar: 'u', valideLe: '2026-02-10', createdAt: '', updatedAt: '' },
    { id: 'x3', dossierId: 'd2', exerciceId: 'ex2', journalId: 'jo', numero: 1, datePiece: '2026-03-10', libelle: 'Valorisation bénévolat (cl. 9)', reference: 'CVN-1', statut: 'validee', origine: 'manuelle', creePar: 'u', validePar: 'u', valideLe: '2026-03-10', createdAt: '', updatedAt: '' },
  ];
  const ligs: LigneEcriture[] = [
    { id: 'xl1', dossierId: 'd2', ecritureId: 'x1', compteId: 'e521', tiersNom: null, libelle: null, debit: 4000000, credit: 0, lettrageCode: null, lettrageDate: null, pointee: false, pointeeLe: null, echeance: null },
    { id: 'xl2', dossierId: 'd2', ecritureId: 'x1', compteId: 'e1011', tiersNom: null, libelle: null, debit: 0, credit: 3000000, lettrageCode: null, lettrageDate: null, pointee: false, pointeeLe: null, echeance: null },
    { id: 'xl3', dossierId: 'd2', ecritureId: 'x1', compteId: 'e167', tiersNom: null, libelle: null, debit: 0, credit: 1000000, lettrageCode: null, lettrageDate: null, pointee: false, pointeeLe: null, echeance: null },
    { id: 'xl4', dossierId: 'd2', ecritureId: 'x2', compteId: 'e521', tiersNom: null, libelle: null, debit: 2000000, credit: 0, lettrageCode: null, lettrageDate: null, pointee: false, pointeeLe: null, echeance: null },
    { id: 'xl5', dossierId: 'd2', ecritureId: 'x2', compteId: 'e713', tiersNom: null, libelle: null, debit: 0, credit: 2000000, lettrageCode: null, lettrageDate: null, pointee: false, pointeeLe: null, echeance: null },
    { id: 'xl6', dossierId: 'd2', ecritureId: 'x2', compteId: 'e6281', tiersNom: null, libelle: null, debit: 500000, credit: 0, lettrageCode: null, lettrageDate: null, pointee: false, pointeeLe: null, echeance: null },
    { id: 'xl7', dossierId: 'd2', ecritureId: 'x2', compteId: 'e521', tiersNom: null, libelle: null, debit: 0, credit: 500000, lettrageCode: null, lettrageDate: null, pointee: false, pointeeLe: null, echeance: null },
    // Classe 9 CVN (must not touch Bilan or Resultat!)
    { id: 'xl8', dossierId: 'd2', ecritureId: 'x3', compteId: 'e904', tiersNom: null, libelle: null, debit: 1500000, credit: 0, lettrageCode: null, lettrageDate: null, pointee: false, pointeeLe: null, echeance: null },
    { id: 'xl9', dossierId: 'd2', ecritureId: 'x3', compteId: 'e914', tiersNom: null, libelle: null, debit: 0, credit: 1500000, lettrageCode: null, lettrageDate: null, pointee: false, pointeeLe: null, echeance: null },
  ];

  const etats = calculerEtatsFinanciers('normal', comptesEbnl, ecris, ligs, 'ex2', jEbnl, null, {
    referentiel: 'syscebnl',
    deviseCode: 'XOF',
  });
  assert.equal(etats.equilibreBilan, true);
  assert.equal(etats.resultatNet, 1500000); // 2M - 500k (class 9 excluded)
  assert.equal(etats.totalActifNet, 5500000);
  assert.ok(etats.syscebnl);
  assert.equal(etats.syscebnl.controleEquilibre, true);
  assert.equal(etats.syscebnl.encaisseNette, etats.syscebnl.fondsFin);
  assert.equal(etats.syscebnl.contributionsVolontaires.totalEmplois, 1500000);
  assert.equal(etats.syscebnl.contributionsVolontaires.totalRessources, 1500000);
  assert.equal(etats.syscebnl.contributionsVolontaires.equilibre, true);
  assert.equal(etats.notesAnnexes.note6Syscebnl?.cvnTotal, 1500000);
});

test('calculerDeclarationTva and calculerBalanceAgee compute VAT balance and aging buckets accurately', () => {
  const ecris: Ecriture[] = [
    { id: 'tv1', dossierId: 'd1', exerciceId: 'ex1', journalId: 'jVT', numero: 1, datePiece: '2026-04-01', libelle: 'Vente TTC', reference: 'FV-10', statut: 'validee', origine: 'manuelle', creePar: 'u', validePar: 'u', valideLe: '2026-04-01', createdAt: '', updatedAt: '' },
    { id: 'tv2', dossierId: 'd1', exerciceId: 'ex1', journalId: 'jAC', numero: 1, datePiece: '2026-02-01', libelle: 'Achat TTC', reference: 'FA-10', statut: 'validee', origine: 'manuelle', creePar: 'u', validePar: 'u', valideLe: '2026-02-01', createdAt: '', updatedAt: '' },
  ];
  const ligs: LigneEcriture[] = [
    { id: 'tl1', dossierId: 'd1', ecritureId: 'tv1', compteId: 'c411', tiersNom: 'Client Z', libelle: null, debit: 1180000, credit: 0, lettrageCode: null, lettrageDate: null, pointee: false, pointeeLe: null, echeance: '2026-05-01' },
    { id: 'tl2', dossierId: 'd1', ecritureId: 'tv1', compteId: 'c701', tiersNom: null, libelle: null, debit: 0, credit: 1000000, lettrageCode: null, lettrageDate: null, pointee: false, pointeeLe: null, echeance: null },
    { id: 'tl3', dossierId: 'd1', ecritureId: 'tv1', compteId: 'c4431', tiersNom: null, libelle: null, debit: 0, credit: 180000, lettrageCode: null, lettrageDate: null, pointee: false, pointeeLe: null, echeance: null },
    { id: 'tl4', dossierId: 'd1', ecritureId: 'tv2', compteId: 'c601', tiersNom: null, libelle: null, debit: 500000, credit: 0, lettrageCode: null, lettrageDate: null, pointee: false, pointeeLe: null, echeance: null },
    { id: 'tl5', dossierId: 'd1', ecritureId: 'tv2', compteId: 'c4452', tiersNom: null, libelle: null, debit: 90000, credit: 0, lettrageCode: null, lettrageDate: null, pointee: false, pointeeLe: null, echeance: null },
    { id: 'tl6', dossierId: 'd1', ecritureId: 'tv2', compteId: 'c401', tiersNom: 'Fournisseur Y', libelle: null, debit: 0, credit: 590000, lettrageCode: null, lettrageDate: null, pointee: false, pointeeLe: null, echeance: '2026-02-15' },
  ];

  const tva = calculerDeclarationTva(comptesSample, ecris, ligs, 'ex1');
  assert.equal(tva.tvaCollectee, 180000);
  assert.equal(tva.tvaDeductible, 90000);
  assert.equal(tva.tvaAPayer, 90000);
  assert.equal(tva.creditAReporter, 0);

  // Reference date 2026-06-30 => Client Z (due 2026-05-01, 60 days overdue -> j31_60), Fournisseur Y (due 2026-02-15, 135 days -> plus90)
  const agee = calculerBalanceAgee(comptesSample, ecris, ligs, 'ex1', '2026-06-30');
  assert.equal(agee.totauxClients.j31_60, 1180000);
  assert.equal(agee.totauxClients.total, 1180000);
  assert.equal(agee.totauxFournisseurs.plus90, 590000);
  assert.equal(agee.totauxFournisseurs.total, 590000);
});

test('calculerTableauAmortissement linear and degressive absorb remainder to zero VNC', () => {
  const immoLin: Immobilisation = {
    id: 'i1',
    dossierId: 'd1',
    categorie: 'Matériel',
    designation: 'Serveur',
    dateAcquisition: '2026-01-15',
    valeurOrigine: 1000000,
    valeurResiduelle: 0,
    dureeAnnees: 3,
    mode: 'lineaire',
    coeffDegressif: 1.5,
    compteImmoId: 'c245',
    compteAmortId: 'c2845',
    compteDotationId: 'c6813',
    statut: 'en_cours',
  };
  const planLin = calculerTableauAmortissement(immoLin);
  assert.equal(planLin.length, 3);
  assert.equal(planLin.reduce((s, l) => s + l.dotation, 0), 1000000);
  assert.equal(planLin[2].vnc, 0);

  const planDeg = calculerTableauAmortissement({ ...immoLin, mode: 'degressif', dureeAnnees: 5, coeffDegressif: 2 });
  assert.equal(planDeg.length, 5);
  assert.equal(planDeg.reduce((s, l) => s + l.dotation, 0), 1000000);
  assert.equal(planDeg[4].vnc, 0);
});

test('detecterAnomalies flags missing reference entries', () => {
  const ecritures: Ecriture[] = [
    { id: 'e1', dossierId: 'd1', exerciceId: 'ex1', journalId: 'jAC', numero: 1, datePiece: '2026-05-01', libelle: 'Achat sans ref', reference: null, statut: 'validee', origine: 'manuelle', creePar: 'u1', validePar: 'u1', valideLe: '2026-05-01', createdAt: '', updatedAt: '' },
  ];
  const lignes: LigneEcriture[] = [
    { id: 'l1', dossierId: 'd1', ecritureId: 'e1', compteId: 'c601', tiersNom: null, libelle: null, debit: 50000, credit: 0, lettrageCode: null, lettrageDate: null, pointee: false, pointeeLe: null, echeance: null },
    { id: 'l2', dossierId: 'd1', ecritureId: 'e1', compteId: 'c401', tiersNom: null, libelle: null, debit: 0, credit: 50000, lettrageCode: null, lettrageDate: null, pointee: false, pointeeLe: null, echeance: null },
  ];
  const anomalies = detecterAnomalies(ecritures, lignes, comptesSample, 'ex1');
  assert.equal(anomalies.some((a) => a.type === 'sans_reference'), true);
});

test('calculerGrandLivre supports prefix grouping, journal filter, a-nouveaux toggle, and counterpart resolution', () => {
  const ecritures: Ecriture[] = [
    { id: 'g1', dossierId: 'd1', exerciceId: 'ex1', journalId: 'jAN', numero: 1, datePiece: '2026-01-01', libelle: 'À-nouveau banque', reference: 'AN-1', statut: 'validee', origine: 'manuelle', creePar: 'u1', validePar: 'u1', valideLe: '2026-01-01', createdAt: '', updatedAt: '' },
    { id: 'g2', dossierId: 'd1', exerciceId: 'ex1', journalId: 'jVT', numero: 1, datePiece: '2026-02-15', libelle: 'Vente comptant', reference: 'FV-1', statut: 'validee', origine: 'manuelle', creePar: 'u1', validePar: 'u1', valideLe: '2026-02-15', createdAt: '', updatedAt: '' },
    { id: 'g3', dossierId: 'd1', exerciceId: 'ex1', journalId: 'jAC', numero: 1, datePiece: '2026-03-01', libelle: 'Achat marchandise', reference: 'FA-1', statut: 'validee', origine: 'manuelle', creePar: 'u1', validePar: 'u1', valideLe: '2026-03-01', createdAt: '', updatedAt: '' },
  ];
  const lignes: LigneEcriture[] = [
    { id: 'gl1', dossierId: 'd1', ecritureId: 'g1', compteId: 'c521', tiersNom: null, libelle: null, debit: 1000000, credit: 0, lettrageCode: null, lettrageDate: null, pointee: false, pointeeLe: null, echeance: null },
    { id: 'gl2', dossierId: 'd1', ecritureId: 'g1', compteId: 'c101', tiersNom: null, libelle: null, debit: 0, credit: 1000000, lettrageCode: null, lettrageDate: null, pointee: false, pointeeLe: null, echeance: null },
    { id: 'gl3', dossierId: 'd1', ecritureId: 'g2', compteId: 'c521', tiersNom: 'Client A', libelle: null, debit: 500000, credit: 0, lettrageCode: null, lettrageDate: null, pointee: false, pointeeLe: null, echeance: null },
    { id: 'gl4', dossierId: 'd1', ecritureId: 'g2', compteId: 'c701', tiersNom: null, libelle: null, debit: 0, credit: 500000, lettrageCode: null, lettrageDate: null, pointee: false, pointeeLe: null, echeance: null },
    { id: 'gl5', dossierId: 'd1', ecritureId: 'g3', compteId: 'c601', tiersNom: null, libelle: null, debit: 200000, credit: 0, lettrageCode: null, lettrageDate: null, pointee: false, pointeeLe: null, echeance: null },
    { id: 'gl6', dossierId: 'd1', ecritureId: 'g3', compteId: 'c401', tiersNom: 'Fournisseur X', libelle: null, debit: 0, credit: 200000, lettrageCode: null, lettrageDate: null, pointee: false, pointeeLe: null, echeance: null },
  ];

  // Prefix '52' matches 521 with AN included -> 2 rows, final soldeCumule = 1500000
  const withAn = calculerGrandLivre('', ecritures, lignes, journauxSample, 'ex1', {
    prefixeCompte: '52',
    comptes: comptesSample,
    inclureANouveaux: true,
  });
  assert.equal(withAn.length, 2);
  assert.equal(withAn[1].soldeCumule, 1500000);
  assert.equal(withAn[1].contrepartie, '701');

  // Exclude a-nouveaux -> 1 row (500000)
  const withoutAn = calculerGrandLivre('c521', ecritures, lignes, journauxSample, 'ex1', {
    comptes: comptesSample,
    inclureANouveaux: false,
  });
  assert.equal(withoutAn.length, 1);
  assert.equal(withoutAn[0].soldeCumule, 500000);

  // Filter by journal jVT
  const vtOnly = calculerGrandLivre('c521', ecritures, lignes, journauxSample, 'ex1', {
    journalId: 'jVT',
    comptes: comptesSample,
  });
  assert.equal(vtOnly.length, 1);
  assert.equal(vtOnly[0].journalCode, 'VT');
});
