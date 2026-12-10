import { VERSION_CGU } from '../src/lib/legal';
import crypto from 'node:crypto';
import { AsyncLocalStorage } from 'node:async_hooks';
import fs from 'node:fs';
import path from 'node:path';
import { creerJournauxParDefaut, type DatabaseState, type StoredUtilisateur } from './seed';
import { emptyState, scheduleFlush, writeLocalFile, initStore, flushNow, getSqlClient } from './store';
import { instancierPlanPourDossier } from './plans';
import {
  hashPassword,
  isAccountExpired,
  mapTypeComptabilite,
  profilAccepteRole,
  roleToProfil,
  verifyPassword,
} from './auth';
import {
  calculerBalance,
  calculerDeclarationTva,
  calculerEquilibre,
  calculerTableauAmortissement,
} from '../src/lib/accounting';
import type {
  BillingInvoice,
  BillingState,
  Compte,
  Dossier,
  Ecriture,
  Exercice,
  Immobilisation,
  LigneEcriture,
  ModeBudget,
  OrigineEcriture,
  ProfilConnexion,
  Referentiel,
  RegimeFiscal,
  RoleMembre,
  SubAccountSummary,
  TypeComptabiliteChoice,
  TypeDossier,
  TypeJournal,
  UserPreferences,
  UtilisateurCompte,
} from '../src/lib/types';

const acteurStore = new AsyncLocalStorage<string>();
/** Exécute `fn` en tant qu'utilisateur donné : la piste d'audit et les validations l'enregistrent. */
export function executerEnTantQue<T>(email: string, fn: () => T): T {
  return acteurStore.run(email, fn);
}
function acteur(): string {
  return acteurStore.getStore() ?? 'système';
}

let state: DatabaseState | null = null;

function uid(prefix: string): string {
  return `${prefix}-${crypto.randomUUID()}`;
}

function saveDb() {
  if (!state) return;
  if (getSqlClient()) scheduleFlush(() => state);
  else writeLocalFile(state);
}

/** À appeler une fois au démarrage : charge l'état depuis Postgres (ou fichier local). */
export async function chargerBase(): Promise<DatabaseState> {
  state = await initStore();
  return state;
}

export async function arreterBase() {
  if (state) await flushNow(() => state);
}

export function getDb(): DatabaseState {
  if (!state) throw new Error('Base non initialisée : appelez chargerBase() au démarrage.');
  return state;
}

export function resetDb(): DatabaseState {
  state = emptyState();
  saveDb();
  return state;
}

function logAudit(dossierId: string, utilisateur: string, action: string, objet: string, detail: string) {
  const db = getDb();
  db.audit.unshift({
    id: uid('aud'),
    dossierId,
    utilisateur,
    action,
    objet,
    detail,
    date: new Date().toISOString(),
  });
  if (db.audit.length > 500) db.audit.length = 500;
}

export function getDossierBundle(dossierId: string) {
  const db = getDb();
  const dossier = db.dossiers.find((d) => d.id === dossierId);
  if (!dossier) return null;
  return {
    dossier,
    exercices: db.exercices.filter((x) => x.dossierId === dossierId),
    comptes: db.comptes.filter((x) => x.dossierId === dossierId),
    journaux: db.journaux.filter((x) => x.dossierId === dossierId),
    ecritures: db.ecritures.filter((x) => x.dossierId === dossierId),
    lignes: db.lignes.filter((x) => x.dossierId === dossierId),
    pieces: db.pieces.filter((x) => x.dossierId === dossierId).map((p) => ({ ...p, contenuBase64: undefined })),
    immobilisations: db.immobilisations.filter((x) => x.dossierId === dossierId),
    projets: db.projets.filter((x) => x.dossierId === dossierId),
    financements: db.financements.filter((x) => x.dossierId === dossierId),
    sections: db.sections.filter((x) => x.dossierId === dossierId),
    ventilations: db.ventilations.filter((x) => x.dossierId === dossierId),
    budgets: db.budgets.filter((x) => x.dossierId === dossierId),
    comptesTresorerie: db.comptesTresorerie.filter((x) => x.dossierId === dossierId),
    lignesReleve: db.lignesReleve.filter((x) => x.dossierId === dossierId),
    membres: db.membres.filter((x) => x.dossierId === dossierId),
    audit: db.audit.filter((x) => x.dossierId === dossierId).slice(0, 100),
  };
}

export function creerDossier(input: {
  nom: string;
  type: TypeDossier;
  referentiel: Referentiel;
  regime: RegimeFiscal;
  pays: string;
  debut: string;
  fin: string;
  nif?: string;
  utilisateur?: string;
  ownerUserId?: string;
  utilisateurNom?: string;
}) {
  const db = getDb();
  if (!input.nom.trim()) throw new Error('Le nom du dossier est obligatoire.');
  if (input.debut >= input.fin) throw new Error("La date de fin d'exercice doit être postérieure au début.");

  const dossierId = uid('dossier');
  const exId = uid('ex');
  const dossier: Dossier = {
    id: dossierId,
    nom: input.nom.trim(),
    type: input.type,
    referentiel: input.referentiel,
    regime: input.regime,
    pays: input.pays || 'BJ',
    deviseCode: 'XOF',
    deviseDecimales: 0,
    nif: input.nif?.trim() || undefined,
    modeBudget: input.type === 'association' || input.type === 'projet' ? 'conventionnel' : 'aucun',
    intangibiliteApresValidation: true,
    identite: {},
    ownerUserId: input.ownerUserId,
    createdAt: new Date().toISOString(),
  };

  const exercice: Exercice = {
    id: exId,
    dossierId,
    libelle: `Exercice ${input.debut.slice(0, 4)}`,
    debut: input.debut,
    fin: input.fin,
    statut: 'ouvert',
    reportsVerrouillesLe: null,
    clotureLe: null,
  };

  const comptes = instancierPlanPourDossier(dossierId, input.referentiel);
  const journaux = creerJournauxParDefaut(dossierId);

  db.dossiers.push(dossier);
  db.exercices.push(exercice);
  db.comptes.push(...comptes);
  db.journaux.push(...journaux);
  db.membres.push({
    id: uid('mem'),
    dossierId,
    email: (input.utilisateur || acteur()).toLowerCase(),
    nom: input.utilisateurNom || 'Administrateur',
    role: 'admin',
    expireLe: null,
    createdAt: new Date().toISOString(),
  });
  logAudit(dossierId, input.utilisateur || acteur(), 'CREATION_DOSSIER', dossier.nom, `Référentiel ${input.referentiel.toUpperCase()} (${comptes.length} comptes).`);
  saveDb();
  return { dossier, exercice, comptesCount: comptes.length };
}

export function creerOuMettreAJourEcriture(input: {
  ecritureId?: string;
  dossierId: string;
  exerciceId: string;
  journalId: string;
  datePiece: string;
  libelle: string;
  reference: string | null;
  origine?: OrigineEcriture;
  valider?: boolean;
  utilisateur?: string;
  lignes: Array<{
    compteId: string;
    tiersNom?: string | null;
    libelle?: string | null;
    debit: number;
    credit: number;
    echeance?: string | null;
  }>;
}) {
  const db = getDb();
  const exercice = db.exercices.find((x) => x.id === input.exerciceId && x.dossierId === input.dossierId);
  if (!exercice) throw new Error('Exercice introuvable.');
  if (exercice.statut === 'clos') throw new Error('Exercice clos : saisie impossible.');
  if (input.datePiece < exercice.debut || input.datePiece > exercice.fin) {
    throw new Error(`La date (${input.datePiece}) doit être comprise dans l'exercice (${exercice.debut} au ${exercice.fin}).`);
  }

  const journal = db.journaux.find((j) => j.id === input.journalId && j.dossierId === input.dossierId);
  if (!journal) throw new Error('Journal introuvable.');
  if (journal.type === 'a_nouveaux' && exercice.reportsVerrouillesLe) {
    throw new Error('Les reports à nouveau de cet exercice sont verrouillés.');
  }
  if (!input.libelle.trim()) throw new Error("Le libellé de l'écriture est obligatoire.");

  const eq = calculerEquilibre(input.lignes);
  if (!eq.equilibre) throw new Error(eq.erreur || 'Écriture déséquilibrée.');

  const validAccounts = new Set(db.comptes.filter((c) => c.dossierId === input.dossierId && c.actif).map((c) => c.id));
  for (const l of input.lignes) {
    if (!validAccounts.has(l.compteId)) throw new Error('Un compte sélectionné est introuvable ou inactif.');
  }

  const now = new Date().toISOString();
  const user = input.utilisateur || acteur();

  if (input.ecritureId) {
    const existing = db.ecritures.find((e) => e.id === input.ecritureId && e.dossierId === input.dossierId);
    if (!existing) throw new Error('Écriture introuvable.');
    if (existing.statut === 'validee') {
      throw new Error('Une écriture validée est intangible et ne peut plus être modifiée (utilisez Extourner).');
    }
    existing.journalId = input.journalId;
    existing.datePiece = input.datePiece;
    existing.libelle = input.libelle.trim();
    existing.reference = input.reference?.trim() || null;
    existing.updatedAt = now;
    if (existing.statut === 'soumise') existing.statut = 'brouillon';

    db.lignes = db.lignes.filter((l) => l.ecritureId !== existing.id);
    input.lignes.forEach((l) => {
      db.lignes.push({
        id: uid('lig'),
        dossierId: input.dossierId,
        ecritureId: existing.id,
        compteId: l.compteId,
        tiersNom: l.tiersNom?.trim() || null,
        libelle: l.libelle?.trim() || null,
        debit: Math.round(l.debit || 0),
        credit: Math.round(l.credit || 0),
        lettrageCode: null,
        lettrageDate: null,
        pointee: false,
        pointeeLe: null,
        echeance: l.echeance || null,
      });
    });

    if (input.valider) {
      return validerEcriture(existing.id, user);
    }
    saveDb();
    return existing;
  }

  const eid = uid('ecr');
  const ecr: Ecriture = {
    id: eid,
    dossierId: input.dossierId,
    exerciceId: input.exerciceId,
    journalId: input.journalId,
    numero: null,
    datePiece: input.datePiece,
    libelle: input.libelle.trim(),
    reference: input.reference?.trim() || null,
    statut: 'brouillon',
    origine: input.origine ?? 'manuelle',
    creePar: user,
    validePar: null,
    valideLe: null,
    createdAt: now,
    updatedAt: now,
  };
  db.ecritures.push(ecr);

  input.lignes.forEach((l) => {
    db.lignes.push({
      id: uid('lig'),
      dossierId: input.dossierId,
      ecritureId: eid,
      compteId: l.compteId,
      tiersNom: l.tiersNom?.trim() || null,
      libelle: l.libelle?.trim() || null,
      debit: Math.round(l.debit || 0),
      credit: Math.round(l.credit || 0),
      lettrageCode: null,
      lettrageDate: null,
      pointee: false,
      pointeeLe: null,
      echeance: l.echeance || null,
    });
  });

  if (input.valider) {
    return validerEcriture(eid, user);
  }
  logAudit(input.dossierId, user, 'SAISIE_BROUILLON', ecr.libelle, `Montant ${eq.totalDebit}`);
  saveDb();
  return ecr;
}

export function validerEcriture(ecritureId: string, utilisateur = acteur()) {
  const db = getDb();
  const ecr = db.ecritures.find((e) => e.id === ecritureId);
  if (!ecr) throw new Error('Écriture introuvable.');
  if (ecr.statut === 'validee') return ecr;

  const ex = db.exercices.find((x) => x.id === ecr.exerciceId);
  if (!ex || ex.statut === 'clos') throw new Error('Exercice clos : validation impossible.');

  const ls = db.lignes.filter((l) => l.ecritureId === ecr.id);
  const eq = calculerEquilibre(ls);
  if (!eq.equilibre) throw new Error(eq.erreur || 'Écriture déséquilibrée.');

  const key = `${ecr.exerciceId}:${ecr.journalId}`;
  db.compteursPieces[key] = (db.compteursPieces[key] ?? 0) + 1;

  ecr.numero = db.compteursPieces[key];
  ecr.statut = 'validee';
  ecr.validePar = utilisateur;
  ecr.valideLe = new Date().toISOString();
  ecr.updatedAt = ecr.valideLe;

  logAudit(ecr.dossierId, utilisateur, 'VALIDATION_ECRITURE', `N° ${ecr.numero} — ${ecr.libelle}`, `Montant ${eq.totalDebit}`);
  saveDb();
  return ecr;
}

export function soumettreEcriture(ecritureId: string, utilisateur = acteur()) {
  const db = getDb();
  const ecr = db.ecritures.find((e) => e.id === ecritureId);
  if (!ecr) throw new Error('Écriture introuvable.');
  if (ecr.statut === 'validee') throw new Error('Déjà validée.');
  ecr.statut = 'soumise';
  ecr.updatedAt = new Date().toISOString();
  logAudit(ecr.dossierId, utilisateur, 'SOUMISSION_ECRITURE', ecr.libelle, 'Soumise pour validation.');
  saveDb();
  return ecr;
}

export function dupliquerEcriture(ecritureId: string, utilisateur = acteur()) {
  const db = getDb();
  const src = db.ecritures.find((e) => e.id === ecritureId);
  if (!src) throw new Error('Écriture introuvable.');
  const ex = db.exercices.find((x) => x.id === src.exerciceId);
  if (!ex || ex.statut === 'clos') throw new Error('Exercice clos : duplication impossible.');

  const ls = db.lignes.filter((l) => l.ecritureId === src.id);
  const now = new Date().toISOString();
  const copy: Ecriture = {
    id: uid('ecr'),
    dossierId: src.dossierId,
    exerciceId: src.exerciceId,
    journalId: src.journalId,
    numero: null,
    datePiece: src.datePiece,
    libelle: `${src.libelle} (copie)`,
    reference: null,
    statut: 'brouillon',
    origine: 'manuelle',
    creePar: utilisateur,
    validePar: null,
    valideLe: null,
    createdAt: now,
    updatedAt: now,
  };
  db.ecritures.push(copy);
  ls.forEach((l) => {
    db.lignes.push({
      id: uid('lig'),
      dossierId: l.dossierId,
      ecritureId: copy.id,
      compteId: l.compteId,
      tiersNom: l.tiersNom,
      libelle: l.libelle,
      debit: l.debit,
      credit: l.credit,
      lettrageCode: null,
      lettrageDate: null,
      pointee: false,
      pointeeLe: null,
      echeance: l.echeance,
    });
  });
  saveDb();
  return copy;
}

export function extournerEcriture(ecritureId: string, dateExtourne?: string, utilisateur = acteur()) {
  const db = getDb();
  const src = db.ecritures.find((e) => e.id === ecritureId);
  if (!src) throw new Error('Écriture introuvable.');
  if (src.statut !== 'validee') throw new Error("Seule une écriture validée peut être extournée.");
  const ex = db.exercices.find((x) => x.id === src.exerciceId);
  if (!ex || ex.statut === 'clos') throw new Error('Exercice clos : extourne impossible.');

  const ls = db.lignes.filter((l) => l.ecritureId === src.id);
  const targetDate = dateExtourne || src.datePiece;
  const inv = creerOuMettreAJourEcriture({
    dossierId: src.dossierId,
    exerciceId: src.exerciceId,
    journalId: src.journalId,
    datePiece: targetDate,
    libelle: `Extourne N° ${src.numero ?? ''} : ${src.libelle}`,
    reference: src.reference ? `EXT-${src.reference}` : null,
    valider: true,
    utilisateur,
    lignes: ls.map((l) => ({
      compteId: l.compteId,
      tiersNom: l.tiersNom,
      libelle: l.libelle,
      debit: l.credit,
      credit: l.debit,
    })),
  });
  return inv;
}

export function supprimerBrouillon(ecritureId: string) {
  const db = getDb();
  const ecr = db.ecritures.find((e) => e.id === ecritureId);
  if (!ecr) throw new Error('Écriture introuvable.');
  if (ecr.statut === 'validee') throw new Error('Une écriture validée ne peut pas être supprimée.');
  db.ecritures = db.ecritures.filter((e) => e.id !== ecritureId);
  db.lignes = db.lignes.filter((l) => l.ecritureId !== ecritureId);
  db.pieces = db.pieces.filter((p) => p.ecritureId !== ecritureId);
  saveDb();
}

export function creerComptePersonnalise(input: { dossierId: string; numero: string; libelle: string; lettrable?: boolean }) {
  const db = getDb();
  const num = input.numero.trim();
  if (!/^[1-9][0-9]{1,7}$/.test(num)) {
    throw new Error('Le numéro de compte doit commencer par 1 à 9 et contenir 2 à 8 chiffres.');
  }
  if (!input.libelle.trim()) throw new Error('Le libellé du compte est obligatoire.');
  if (db.comptes.some((c) => c.dossierId === input.dossierId && c.numero === num)) {
    throw new Error(`Le compte ${num} existe déjà dans ce dossier.`);
  }
  const classe = Number(num[0]);
  const sensNormal: 'debiteur' | 'crediteur' = classe === 1 || classe === 7 || num.startsWith('40') ? 'crediteur' : 'debiteur';
  const c: Compte = {
    id: uid('cpt'),
    dossierId: input.dossierId,
    numero: num,
    libelle: input.libelle.trim(),
    classe,
    sensNormal,
    lettrable: input.lettrable ?? (num.startsWith('40') || num.startsWith('41')),
    personnalise: true,
    actif: true,
  };
  db.comptes.push(c);
  logAudit(input.dossierId, acteur(), 'CREATION_COMPTE', `${c.numero} ${c.libelle}`, 'Compte personnalisé');
  saveDb();
  return c;
}

export function renumeroterCompte(compteId: string, nouveauNumero: string) {
  const db = getDb();
  const c = db.comptes.find((x) => x.id === compteId);
  if (!c) throw new Error('Compte introuvable.');
  const num = nouveauNumero.trim();
  if (!/^[1-9][0-9]{1,7}$/.test(num)) throw new Error('Numéro invalide.');
  if (Number(num[0]) !== c.classe) throw new Error('Le changement de classe est interdit lors de la renumérotation.');
  if (db.comptes.some((x) => x.dossierId === c.dossierId && x.numero === num && x.id !== c.id)) {
    throw new Error(`Le numéro ${num} existe déjà.`);
  }
  const usedInClosed = db.lignes.some((l) => {
    if (l.compteId !== c.id) return false;
    const e = db.ecritures.find((ec) => ec.id === l.ecritureId);
    const ex = e ? db.exercices.find((x) => x.id === e.exerciceId) : null;
    return ex?.statut === 'clos';
  });
  if (usedInClosed) throw new Error('Renumérotation refusée : ce compte est mouvementé dans un exercice clos.');

  const ancien = c.numero;
  c.numero = num;
  logAudit(c.dossierId, acteur(), 'RENUMEROTATION', `${ancien} → ${num}`, c.libelle);
  saveDb();
  return c;
}

export function lettrerLignes(dossierId: string, compteId: string, ligneIds: string[]) {
  const db = getDb();
  if (ligneIds.length < 2) throw new Error('Sélectionnez au moins 2 lignes à lettrer.');
  const selected = db.lignes.filter((l) => ligneIds.includes(l.id) && l.dossierId === dossierId);
  if (selected.length !== ligneIds.length) throw new Error('Certaines lignes sont introuvables.');
  if (selected.some((l) => l.compteId !== compteId)) throw new Error('Toutes les lignes doivent appartenir au même compte.');
  const net = selected.reduce((s, l) => s + l.debit - l.credit, 0);
  if (net !== 0) throw new Error('Les lignes sélectionnées ne se soldent pas à zéro.');

  const existingCodes = new Set(
    db.lignes.filter((l) => l.dossierId === dossierId && l.compteId === compteId && l.lettrageCode).map((l) => l.lettrageCode!)
  );
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  let code = 'AA';
  for (let i = 0; i < 26 * 26; i++) {
    const cand = alphabet[Math.floor(i / 26)] + alphabet[i % 26];
    if (!existingCodes.has(cand)) {
      code = cand;
      break;
    }
  }
  const today = new Date().toISOString().slice(0, 10);
  selected.forEach((l) => {
    l.lettrageCode = code;
    l.lettrageDate = today;
  });
  saveDb();
  return code;
}

export function delettrerCode(dossierId: string, compteId: string, code: string) {
  const db = getDb();
  db.lignes.forEach((l) => {
    if (l.dossierId === dossierId && l.compteId === compteId && l.lettrageCode === code) {
      l.lettrageCode = null;
      l.lettrageDate = null;
    }
  });
  saveDb();
}

export function genererDotationsExercice(dossierId: string, exerciceId: string) {
  const db = getDb();
  const ex = db.exercices.find((x) => x.id === exerciceId && x.dossierId === dossierId);
  if (!ex || ex.statut === 'clos') throw new Error('Exercice clos ou introuvable.');
  const odJournal = db.journaux.find((j) => j.dossierId === dossierId && j.code === 'OD') ?? db.journaux.find((j) => j.dossierId === dossierId);
  if (!odJournal) throw new Error('Journal OD introuvable.');

  const anneeEx = Number(ex.debut.slice(0, 4));
  const immos = db.immobilisations.filter((i) => i.dossierId === dossierId && i.statut === 'en_cours');
  const linesToCreate: Array<{ compteId: string; debit: number; credit: number; libelle: string }> = [];

  for (const immo of immos) {
    const plan = calculerTableauAmortissement(immo);
    const ligneAn = plan.find((p) => p.annee === anneeEx);
    if (!ligneAn || ligneAn.dotation <= 0) continue;
    linesToCreate.push(
      { compteId: immo.compteDotationId, debit: ligneAn.dotation, credit: 0, libelle: `Dotation ${anneeEx} — ${immo.designation}` },
      { compteId: immo.compteAmortId, debit: 0, credit: ligneAn.dotation, libelle: `Amort. ${anneeEx} — ${immo.designation}` }
    );
  }

  if (linesToCreate.length === 0) {
    throw new Error(`Aucune dotation à générer pour l'exercice ${anneeEx}.`);
  }

  return creerOuMettreAJourEcriture({
    dossierId,
    exerciceId,
    journalId: odJournal.id,
    datePiece: ex.fin,
    libelle: `Dotations aux amortissements ${anneeEx}`,
    reference: `DOT-${anneeEx}`,
    origine: 'amortissement',
    valider: false,
    lignes: linesToCreate,
  });
}

export function cloturerExercice(dossierId: string, exerciceId: string, finSuivant: string) {
  const db = getDb();
  const ex = db.exercices.find((x) => x.id === exerciceId && x.dossierId === dossierId);
  if (!ex) throw new Error('Exercice introuvable.');
  if (ex.statut === 'clos') throw new Error('Cet exercice est déjà clôturé.');

  const brouillons = db.ecritures.filter((e) => e.exerciceId === exerciceId && e.statut !== 'validee');
  if (brouillons.length > 0) {
    throw new Error(`Impossible de clôturer : ${brouillons.length} écriture(s) non validée(s) subsistent.`);
  }

  const comptes = db.comptes.filter((c) => c.dossierId === dossierId);
  const ecritures = db.ecritures.filter((e) => e.dossierId === dossierId);
  const lignes = db.lignes.filter((l) => l.dossierId === dossierId);
  const journaux = db.journaux.filter((j) => j.dossierId === dossierId);

  const bal = calculerBalance(comptes, ecritures, lignes, exerciceId, { journaux });

  // Compute net profit for result carryforward (131 or 139)
  let produits = 0;
  let charges = 0;
  for (const b of bal) {
    if (b.classe === 7 || b.numero.startsWith('82') || b.numero.startsWith('84') || b.numero.startsWith('86') || b.numero.startsWith('88')) {
      produits += b.soldeCrediteur - b.soldeDebiteur;
    } else if (b.classe === 6 || b.classe === 8) {
      charges += b.soldeDebiteur - b.soldeCrediteur;
    }
  }
  const resultat = produits - charges;

  ex.statut = 'clos';
  ex.clotureLe = new Date().toISOString();

  // Create next exercise
  const debutSuivDate = new Date(`${ex.fin}T00:00:00Z`);
  debutSuivDate.setUTCDate(debutSuivDate.getUTCDate() + 1);
  const debutSuiv = debutSuivDate.toISOString().slice(0, 10);

  const nextEx: Exercice = {
    id: uid('ex'),
    dossierId,
    libelle: `Exercice ${debutSuiv.slice(0, 4)}`,
    debut: debutSuiv,
    fin: finSuivant,
    statut: 'ouvert',
    reportsVerrouillesLe: null,
    clotureLe: null,
  };
  db.exercices.push(nextEx);

  // Build Opening Balances (À-nouveaux) for balance sheet classes 1..5 + result 131/139
  const journalAN = journaux.find((j) => j.type === 'a_nouveaux') ?? journaux[0];
  const anLines: Array<{ compteId: string; debit: number; credit: number }> = [];
  for (const b of bal) {
    if (b.classe >= 1 && b.classe <= 5) {
      if (b.soldeDebiteur > 0) anLines.push({ compteId: b.compteId, debit: b.soldeDebiteur, credit: 0 });
      if (b.soldeCrediteur > 0) anLines.push({ compteId: b.compteId, debit: 0, credit: b.soldeCrediteur });
    }
  }

  if (resultat !== 0) {
    const resNum = resultat > 0 ? '131' : '139';
    const cRes = comptes.find((c) => c.numero === resNum) ?? comptes.find((c) => c.numero.startsWith('13'));
    if (cRes) {
      if (resultat > 0) anLines.push({ compteId: cRes.id, debit: 0, credit: resultat });
      else anLines.push({ compteId: cRes.id, debit: Math.abs(resultat), credit: 0 });
    }
  }

  if (anLines.length >= 2 && journalAN) {
    creerOuMettreAJourEcriture({
      dossierId,
      exerciceId: nextEx.id,
      journalId: journalAN.id,
      datePiece: nextEx.debut,
      libelle: `À-nouveaux reportés de ${ex.libelle}`,
      reference: `AN-${ex.debut.slice(0, 4)}`,
      origine: 'cloture',
      valider: true,
      lignes: anLines,
    });
  }

  logAudit(dossierId, acteur(), 'CLOTURE_EXERCICE', ex.libelle, `Exercice clos ; ${nextEx.libelle} ouvert avec reports.`);
  saveDb();
  return { exerciceClos: ex, nouvelExercice: nextEx };
}

export function creerJournal(dossierId: string, code: string, libelle: string, type: TypeJournal) {
  const db = getDb();
  const c = code.trim().toUpperCase();
  if (!/^[A-Z0-9]{1,6}$/.test(c)) throw new Error('Le code journal doit contenir 1 à 6 caractères alphanumériques.');
  if (!libelle.trim()) throw new Error('Le libellé du journal est obligatoire.');
  if (db.journaux.some((j) => j.dossierId === dossierId && j.code === c)) {
    throw new Error(`Le code journal ${c} existe déjà dans ce dossier.`);
  }
  const j = { id: uid('j'), dossierId, code: c, libelle: libelle.trim(), type, actif: true };
  db.journaux.push(j);
  saveDb();
  return j;
}

export function modifierParametresDossier(
  dossierId: string,
  patch: Partial<Pick<Dossier, 'nom' | 'nif' | 'deviseCode' | 'regime' | 'modeBudget' | 'intangibiliteApresValidation' | 'identite'>>
) {
  const db = getDb();
  const d = db.dossiers.find((x) => x.id === dossierId);
  if (!d) throw new Error('Dossier introuvable.');
  if (patch.nom !== undefined && patch.nom.trim()) d.nom = patch.nom.trim();
  if (patch.nif !== undefined) d.nif = patch.nif?.trim() || undefined;
  if (patch.deviseCode !== undefined && patch.deviseCode.trim()) d.deviseCode = patch.deviseCode.trim().toUpperCase();
  if (patch.identite && typeof patch.identite === 'object') {
    const propre: Record<string, string | boolean> = {};
    for (const [k, v] of Object.entries(patch.identite as Record<string, unknown>)) {
      if (typeof v === 'boolean') propre[k] = v;
      else if (typeof v === 'string' && v.trim()) propre[k] = v.trim().slice(0, 300);
    }
    d.identite = propre as Dossier['identite'];
  }
  if (patch.regime !== undefined) d.regime = patch.regime;
  if (patch.modeBudget !== undefined) d.modeBudget = patch.modeBudget;
  if (patch.intangibiliteApresValidation !== undefined) d.intangibiliteApresValidation = patch.intangibiliteApresValidation;
  saveDb();
  return d;
}

export function ajouterMembre(dossierId: string, email: string, nom: string, role: RoleMembre, expireLe: string | null) {
  const db = getDb();
  if (!email.trim() || !email.includes('@')) throw new Error('Adresse e-mail valide requise.');
  if (role === 'inspection' && !expireLe) throw new Error("Une date d'expiration est obligatoire pour le rôle inspection.");
  const mem = {
    id: uid('mem'),
    dossierId,
    email: email.trim().toLowerCase(),
    nom: nom.trim() || email.trim(),
    role,
    expireLe: expireLe || null,
    createdAt: new Date().toISOString(),
  };
  db.membres.push(mem);
  logAudit(dossierId, acteur(), 'INVITATION_MEMBRE', mem.email, `Rôle ${role}`);
  saveDb();
  return mem;
}

export function modifierCompte(compteId: string, patch: { libelle?: string; actif?: boolean; lettrable?: boolean }) {
  const db = getDb();
  const c = db.comptes.find((x) => x.id === compteId);
  if (!c) throw new Error('Compte introuvable.');
  if (patch.libelle !== undefined && patch.libelle.trim()) c.libelle = patch.libelle.trim();
  if (patch.actif !== undefined) c.actif = patch.actif;
  if (patch.lettrable !== undefined) c.lettrable = patch.lettrable;
  logAudit(c.dossierId, acteur(), 'MODIFICATION_COMPTE', `${c.numero} ${c.libelle}`, `Actif: ${c.actif ? 'oui' : 'non'}`);
  saveDb();
  return c;
}

export function importerPlanComptes(dossierId: string, rows: Array<{ numero: string; libelle: string; lettrable?: boolean }>) {
  const db = getDb();
  let ajoutes = 0;
  let ignores = 0;
  for (const r of rows) {
    const num = (r.numero ?? '').trim();
    const lib = (r.libelle ?? '').trim();
    if (!/^[1-9][0-9]{1,7}$/.test(num) || !lib) {
      ignores++;
      continue;
    }
    if (db.comptes.some((c) => c.dossierId === dossierId && c.numero === num)) {
      ignores++;
      continue;
    }
    const classe = Number(num[0]);
    const sensNormal: 'debiteur' | 'crediteur' = classe === 1 || classe === 7 || num.startsWith('40') ? 'crediteur' : 'debiteur';
    db.comptes.push({
      id: uid('cpt'),
      dossierId,
      numero: num,
      libelle: lib,
      classe,
      sensNormal,
      lettrable: r.lettrable ?? (num.startsWith('40') || num.startsWith('41')),
      personnalise: true,
      actif: true,
    });
    ajoutes++;
  }
  logAudit(dossierId, acteur(), 'IMPORT_PLAN', `${ajoutes} compte(s) ajouté(s)`, `${ignores} ignoré(s)`);
  saveDb();
  return { ajoutes, ignores };
}

export function modifierJournal(journalId: string, patch: { libelle?: string; actif?: boolean }) {
  const db = getDb();
  const j = db.journaux.find((x) => x.id === journalId);
  if (!j) throw new Error('Journal introuvable.');
  if (patch.libelle !== undefined && patch.libelle.trim()) j.libelle = patch.libelle.trim();
  if (patch.actif !== undefined) j.actif = patch.actif;
  saveDb();
  return j;
}

export function pointerLigne(dossierId: string, ligneId: string, pointee: boolean) {
  const db = getDb();
  const l = db.lignes.find((x) => x.id === ligneId && x.dossierId === dossierId);
  if (!l) throw new Error('Ligne introuvable.');
  const c = db.comptes.find((x) => x.id === l.compteId);
  if (!c || c.classe !== 5) throw new Error('Seuls les comptes de trésorerie (classe 5) peuvent être pointés.');
  l.pointee = pointee;
  l.pointeeLe = pointee ? new Date().toISOString().slice(0, 10) : null;
  saveDb();
  return l;
}

export function creerCompteTresorerie(input: {
  dossierId: string;
  compteId: string;
  journalId: string;
  type: 'banque' | 'caisse';
  nom: string;
  referenceIban: string;
}) {
  const db = getDb();
  if (!input.nom.trim()) throw new Error('Nom du compte de trésorerie obligatoire.');
  const item = {
    id: uid('tr'),
    dossierId: input.dossierId,
    compteId: input.compteId,
    journalId: input.journalId,
    type: input.type,
    nom: input.nom.trim(),
    referenceIban: input.referenceIban.trim(),
  };
  db.comptesTresorerie.push(item);
  saveDb();
  return item;
}

export function importerLignesReleve(
  dossierId: string,
  compteTresorerieId: string,
  lignes: Array<{ dateOperation: string; libelle: string; montant: number }>
) {
  const db = getDb();
  const tr = db.comptesTresorerie.find((x) => x.id === compteTresorerieId && x.dossierId === dossierId);
  if (!tr) throw new Error('Compte de trésorerie introuvable.');

  const existingEmpreintes = new Set(
    db.lignesReleve.filter((r) => r.dossierId === dossierId && r.compteTresorerieId === compteTresorerieId).map((r) => r.empreinte)
  );
  let ajoutes = 0;
  let doublons = 0;
  for (const l of lignes) {
    const date = (l.dateOperation ?? '').slice(0, 10);
    const lib = (l.libelle ?? '').trim();
    const montant = Math.round(l.montant || 0);
    if (!date || !lib || montant === 0) continue;
    const empreinte = `${date}|${montant}|${lib.toLowerCase()}`;
    if (existingEmpreintes.has(empreinte)) {
      doublons++;
      continue;
    }
    existingEmpreintes.add(empreinte);
    db.lignesReleve.push({
      id: uid('rel'),
      dossierId,
      compteTresorerieId,
      dateOperation: date,
      libelle: lib,
      montant,
      empreinte,
      rapprocheeLigneId: null,
    });
    ajoutes++;
  }
  logAudit(dossierId, acteur(), 'IMPORT_RELEVE', tr.nom, `${ajoutes} opération(s) importée(s), ${doublons} doublon(s)`);
  saveDb();
  return { ajoutes, doublons };
}

export function rapprocherLigneReleve(dossierId: string, releveId: string, ligneId: string) {
  const db = getDb();
  const rel = db.lignesReleve.find((r) => r.id === releveId && r.dossierId === dossierId);
  if (!rel) throw new Error('Opération de relevé introuvable.');
  if (rel.rapprocheeLigneId) throw new Error('Cette opération de relevé est déjà rapprochée.');
  const tr = db.comptesTresorerie.find((t) => t.id === rel.compteTresorerieId);
  const lig = db.lignes.find((l) => l.id === ligneId && l.dossierId === dossierId);
  if (!lig || !tr) throw new Error('Ligne comptable introuvable.');
  if (lig.compteId !== tr.compteId) throw new Error('La ligne comptable doit appartenir au même compte de trésorerie.');
  if (db.lignesReleve.some((r) => r.rapprocheeLigneId === ligneId)) {
    throw new Error('Cette ligne comptable est déjà rapprochée à une autre opération.');
  }
  const sensCompta = lig.debit - lig.credit;
  if (sensCompta !== rel.montant) {
    throw new Error(`Écart de montant ou de sens entre le relevé (${rel.montant}) et l'écriture (${sensCompta}).`);
  }
  rel.rapprocheeLigneId = lig.id;
  lig.pointee = true;
  lig.pointeeLe = new Date().toISOString().slice(0, 10);
  saveDb();
  return rel;
}

export function annulerRapprochement(dossierId: string, releveId: string) {
  const db = getDb();
  const rel = db.lignesReleve.find((r) => r.id === releveId && r.dossierId === dossierId);
  if (!rel) throw new Error('Opération introuvable.');
  if (rel.rapprocheeLigneId) {
    const lig = db.lignes.find((l) => l.id === rel.rapprocheeLigneId);
    if (lig) {
      lig.pointee = false;
      lig.pointeeLe = null;
    }
    rel.rapprocheeLigneId = null;
  }
  saveDb();
  return rel;
}

export function creerImmobilisation(input: {
  dossierId: string;
  categorie: string;
  designation: string;
  dateAcquisition: string;
  valeurOrigine: number;
  valeurResiduelle?: number;
  dureeAnnees: number;
  mode: 'lineaire' | 'degressif';
  coeffDegressif?: number;
  compteImmoId: string;
  compteAmortId?: string;
  compteDotationId?: string;
}) {
  const db = getDb();
  if (!input.designation.trim()) throw new Error("La désignation de l'immobilisation est obligatoire.");
  if (input.valeurOrigine <= 0) throw new Error("La valeur d'origine doit être positive.");
  const comptesDossier = db.comptes.filter((c) => c.dossierId === input.dossierId);
  const cImmo = comptesDossier.find((c) => c.id === input.compteImmoId);
  if (!cImmo) throw new Error("Compte d'immobilisation introuvable.");

  // Derive 28x and 681x automatically if not provided
  let cAmort = input.compteAmortId ? comptesDossier.find((c) => c.id === input.compteAmortId) : undefined;
  if (!cAmort && cImmo.numero.startsWith('2')) {
    const targetAmort = `28${cImmo.numero.slice(1)}`;
    cAmort =
      comptesDossier.find((c) => c.numero === targetAmort) ??
      comptesDossier.find((c) => c.numero.startsWith(targetAmort.slice(0, 3))) ??
      comptesDossier.find((c) => c.numero.startsWith('28'));
  }
  const cDot =
    (input.compteDotationId ? comptesDossier.find((c) => c.id === input.compteDotationId) : undefined) ??
    comptesDossier.find((c) => c.numero === (cImmo.numero.startsWith('21') ? '6812' : '6813')) ??
    comptesDossier.find((c) => c.numero.startsWith('681'));

  if (!cAmort || !cDot) throw new Error("Comptes d'amortissement (28x) ou de dotation (681x) introuvables.");

  const immo: Immobilisation = {
    id: uid('immo'),
    dossierId: input.dossierId,
    categorie: input.categorie || 'Matériel',
    designation: input.designation.trim(),
    dateAcquisition: input.dateAcquisition,
    valeurOrigine: Math.round(input.valeurOrigine),
    valeurResiduelle: Math.round(input.valeurResiduelle ?? 0),
    dureeAnnees: Math.max(1, Math.round(input.dureeAnnees)),
    mode: input.mode,
    coeffDegressif: input.coeffDegressif ?? (input.dureeAnnees <= 4 ? 1.5 : input.dureeAnnees <= 6 ? 2 : 2.5),
    compteImmoId: cImmo.id,
    compteAmortId: cAmort.id,
    compteDotationId: cDot.id,
    statut: 'en_cours',
  };
  db.immobilisations.push(immo);
  logAudit(input.dossierId, acteur(), 'CREATION_IMMO', immo.designation, `${immo.valeurOrigine} XOF`);
  saveDb();
  return immo;
}

export function cederImmobilisation(
  dossierId: string,
  immoId: string,
  opts: {
    dateCession: string;
    prixCession: number;
    exerciceId?: string;
    tauxTva?: number;
    compteReglementId?: string;
    complementDotation?: number;
    genererEcriture?: boolean;
    valider?: boolean;
  }
) {
  const db = getDb();
  const immo = db.immobilisations.find((i) => i.id === immoId && i.dossierId === dossierId);
  if (!immo) throw new Error('Immobilisation introuvable.');
  if (immo.statut === 'cedee') throw new Error('Cette immobilisation est déjà marquée comme cédée.');
  const dateCession = (opts.dateCession || '').slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateCession)) throw new Error('Date de cession invalide.');
  const prixHt = Math.max(0, Math.round(opts.prixCession || 0));
  const tauxTva = Math.max(0, Number(opts.tauxTva ?? 0));
  const complementDotation = Math.max(0, Math.round(opts.complementDotation ?? 0));

  let ecriture: Ecriture | undefined;

  if (opts.genererEcriture !== false) {
    const ex =
      (opts.exerciceId ? db.exercices.find((x) => x.id === opts.exerciceId && x.dossierId === dossierId) : undefined) ??
      db.exercices.find((x) => x.dossierId === dossierId && x.statut === 'ouvert' && dateCession >= x.debut && dateCession <= x.fin) ??
      db.exercices.find((x) => x.dossierId === dossierId && x.statut === 'ouvert');
    if (!ex || ex.statut === 'clos') {
      throw new Error("Aucun exercice ouvert ne correspond à la date de cession pour générer l'OD.");
    }
    const odJournal =
      db.journaux.find((j) => j.dossierId === dossierId && j.code === 'OD') ??
      db.journaux.find((j) => j.dossierId === dossierId);
    if (!odJournal) throw new Error('Journal OD introuvable.');

    const comptesDossier = db.comptes.filter((c) => c.dossierId === dossierId && c.actif);
    const cImmo = comptesDossier.find((c) => c.id === immo.compteImmoId);
    const cAmort = comptesDossier.find((c) => c.id === immo.compteAmortId);
    const cDot = comptesDossier.find((c) => c.id === immo.compteDotationId);
    if (!cImmo || !cAmort || !cDot) {
      throw new Error("Comptes d'immobilisation/amortissement introuvables pour générer l'OD.");
    }

    const isIncorp = cImmo.numero.startsWith('21') || cImmo.numero.startsWith('20');
    const isFin = cImmo.numero.startsWith('26') || cImmo.numero.startsWith('27');
    const cVnc =
      comptesDossier.find((c) => c.numero === (isIncorp ? '811' : isFin ? '816' : '812')) ??
      comptesDossier.find((c) => c.numero.startsWith('81'));
    const cProd =
      comptesDossier.find((c) => c.numero === (isIncorp ? '821' : isFin ? '826' : '822')) ??
      comptesDossier.find((c) => c.numero.startsWith('82'));
    const cRegl =
      (opts.compteReglementId ? comptesDossier.find((c) => c.id === opts.compteReglementId) : undefined) ??
      comptesDossier.find((c) => c.numero === '485') ??
      comptesDossier.find((c) => c.numero.startsWith('485')) ??
      comptesDossier.find((c) => c.numero === '521');
    const cTva =
      comptesDossier.find((c) => c.numero === '4431') ??
      comptesDossier.find((c) => c.numero === '4432') ??
      comptesDossier.find((c) => c.numero.startsWith('443'));

    if (!cVnc || !cProd || !cRegl) {
      throw new Error('Comptes SYSCOHADA 81x, 82x ou 485/521 introuvables dans le plan.');
    }

    const plan = calculerTableauAmortissement(immo);
    const anneeCession = Number(dateCession.slice(0, 4));
    const cumulAnterieur = plan.filter((p) => p.annee < anneeCession).reduce((s, p) => s + p.dotation, 0);
    const cumulTotal = Math.min(immo.valeurOrigine, Math.max(0, cumulAnterieur + complementDotation));
    const vnc = Math.max(0, immo.valeurOrigine - cumulTotal);

    const lignesOd: Array<{ compteId: string; debit: number; credit: number; libelle: string }> = [];

    if (complementDotation > 0) {
      lignesOd.push(
        { compteId: cDot.id, debit: complementDotation, credit: 0, libelle: `Dotation complémentaire — ${immo.designation}` },
        { compteId: cAmort.id, debit: 0, credit: complementDotation, libelle: `Amort. complémentaire — ${immo.designation}` }
      );
    }

    if (cumulTotal > 0) {
      lignesOd.push({ compteId: cAmort.id, debit: cumulTotal, credit: 0, libelle: `Sortie amortissements cumulés — ${immo.designation}` });
    }
    if (vnc > 0) {
      lignesOd.push({ compteId: cVnc.id, debit: vnc, credit: 0, libelle: `Valeur nette comptable cédée (81x) — ${immo.designation}` });
    }
    lignesOd.push({ compteId: cImmo.id, debit: 0, credit: immo.valeurOrigine, libelle: `Sortie d'actif brut — ${immo.designation}` });

    if (prixHt > 0) {
      const tvaMontant = Math.round((prixHt * tauxTva) / 100);
      const ttc = prixHt + (cTva ? tvaMontant : 0);
      lignesOd.push(
        { compteId: cRegl.id, debit: ttc, credit: 0, libelle: `Créance / encaissement cession — ${immo.designation}` },
        { compteId: cProd.id, debit: 0, credit: prixHt, libelle: `Produit de cession HAO (82x) — ${immo.designation}` }
      );
      if (tvaMontant > 0 && cTva) {
        lignesOd.push({ compteId: cTva.id, debit: 0, credit: tvaMontant, libelle: `TVA facturée sur cession (${tauxTva}%)` });
      }
    }

    ecriture = creerOuMettreAJourEcriture({
      dossierId,
      exerciceId: ex.id,
      journalId: odJournal.id,
      datePiece: dateCession,
      libelle: `Cession immobilisation — ${immo.designation}`,
      reference: `CES-${immo.id.slice(-4).toUpperCase()}`,
      origine: 'manuelle',
      valider: Boolean(opts.valider),
      lignes: lignesOd,
    });
  }

  immo.statut = 'cedee';
  immo.dateCession = dateCession;
  immo.prixCession = prixHt;
  logAudit(
    dossierId,
    acteur(),
    'CESSION_IMMO',
    immo.designation,
    `Prix HT ${immo.prixCession}${ecriture ? ' · OD générée' : ''}`
  );
  saveDb();
  return { immobilisation: immo, ecriture };
}

export function genererLiquidationTva(dossierId: string, exerciceId: string, dateFin?: string) {
  const db = getDb();
  const ex = db.exercices.find((x) => x.id === exerciceId && x.dossierId === dossierId);
  if (!ex || ex.statut === 'clos') throw new Error('Exercice clos ou introuvable.');
  const odJournal =
    db.journaux.find((j) => j.dossierId === dossierId && j.code === 'OD') ??
    db.journaux.find((j) => j.dossierId === dossierId);
  if (!odJournal) throw new Error('Journal OD introuvable.');

  const comptesDossier = db.comptes.filter((c) => c.dossierId === dossierId);
  const ecrituresDossier = db.ecritures.filter((e) => e.dossierId === dossierId);
  const lignesDossier = db.lignes.filter((l) => l.dossierId === dossierId);
  const decl = calculerDeclarationTva(comptesDossier, ecrituresDossier, lignesDossier, exerciceId, undefined, dateFin);

  if (decl.tvaCollectee === 0 && decl.tvaDeductible === 0 && decl.creditAnterieur === 0) {
    throw new Error('Aucun mouvement de TVA (443* / 445*) à liquider sur la période.');
  }

  const c4441 = comptesDossier.find((c) => c.numero === '4441') ?? comptesDossier.find((c) => c.numero.startsWith('444'));
  const c4449 = comptesDossier.find((c) => c.numero === '4449') ?? c4441;
  if (!c4441) throw new Error('Compte 4441 (État, TVA due) introuvable dans le plan comptable.');

  const lignesOd: Array<{ compteId: string; debit: number; credit: number; libelle: string }> = [];

  for (const col of decl.detailsCollectee) {
    if (col.montant > 0) {
      lignesOd.push({ compteId: col.compteId, debit: col.montant, credit: 0, libelle: `Solde TVA collectée (${col.numero})` });
    } else if (col.montant < 0) {
      lignesOd.push({ compteId: col.compteId, debit: 0, credit: Math.abs(col.montant), libelle: `Régul. TVA collectée (${col.numero})` });
    }
  }

  for (const ded of decl.detailsDeductible) {
    if (ded.montant > 0) {
      lignesOd.push({ compteId: ded.compteId, debit: 0, credit: ded.montant, libelle: `Solde TVA déductible (${ded.numero})` });
    } else if (ded.montant < 0) {
      lignesOd.push({ compteId: ded.compteId, debit: Math.abs(ded.montant), credit: 0, libelle: `Régul. TVA déductible (${ded.numero})` });
    }
  }

  if (decl.creditAnterieur > 0 && c4449) {
    lignesOd.push({ compteId: c4449.id, debit: 0, credit: decl.creditAnterieur, libelle: 'Imputation crédit de TVA antérieur (4449)' });
  }

  if (decl.tvaAPayer > 0) {
    lignesOd.push({ compteId: c4441.id, debit: 0, credit: decl.tvaAPayer, libelle: 'TVA nette à payer (4441)' });
  } else if (decl.creditAReporter > 0 && c4449) {
    lignesOd.push({ compteId: c4449.id, debit: decl.creditAReporter, credit: 0, libelle: 'Crédit de TVA à reporter (4449)' });
  }

  if (lignesOd.length < 2) {
    throw new Error('La liquidation aboutit à un solde nul sans écriture nécessaire.');
  }

  const targetDate = dateFin && dateFin >= ex.debut && dateFin <= ex.fin ? dateFin : ex.fin;
  return creerOuMettreAJourEcriture({
    dossierId,
    exerciceId,
    journalId: odJournal.id,
    datePiece: targetDate,
    libelle: `Liquidation TVA au ${targetDate}`,
    reference: `TVA-${targetDate.slice(0, 7)}`,
    origine: 'manuelle',
    valider: false,
    lignes: lignesOd,
  });
}

export function creerProjet(input: { dossierId: string; code: string; nom: string; bailleur: string; debut: string; fin: string }) {
  const db = getDb();
  if (!input.code.trim() || !input.nom.trim()) throw new Error('Code et nom du projet obligatoires.');
  const p = {
    id: uid('proj'),
    dossierId: input.dossierId,
    code: input.code.trim().toUpperCase(),
    nom: input.nom.trim(),
    bailleur: input.bailleur.trim() || 'Fonds propres',
    debut: input.debut,
    fin: input.fin,
    statut: 'actif' as const,
  };
  db.projets.push(p);
  saveDb();
  return p;
}

export function creerFinancement(input: { dossierId: string; projetId: string; bailleur: string; reference: string; montantAccorde: number }) {
  const db = getDb();
  const f = {
    id: uid('fin'),
    dossierId: input.dossierId,
    projetId: input.projetId,
    bailleur: input.bailleur.trim(),
    reference: input.reference.trim(),
    montantAccorde: Math.round(input.montantAccorde || 0),
  };
  db.financements.push(f);
  saveDb();
  return f;
}

export function creerSection(input: { dossierId: string; projetId: string | null; code: string; libelle: string }) {
  const db = getDb();
  if (!input.code.trim() || !input.libelle.trim()) throw new Error('Code et libellé de section obligatoires.');
  const s = {
    id: uid('sec'),
    dossierId: input.dossierId,
    projetId: input.projetId || null,
    code: input.code.trim().toUpperCase(),
    libelle: input.libelle.trim(),
  };
  db.sections.push(s);
  saveDb();
  return s;
}

export function enregistrerLigneBudget(input: { dossierId: string; exerciceId: string; projetId: string | null; compteId: string; montant: number }) {
  const db = getDb();
  const existing = db.budgets.find(
    (b) =>
      b.dossierId === input.dossierId &&
      b.exerciceId === input.exerciceId &&
      (b.projetId ?? null) === (input.projetId || null) &&
      b.compteId === input.compteId
  );
  if (existing) {
    existing.montant = Math.round(input.montant || 0);
    saveDb();
    return existing;
  }
  const b = {
    id: uid('bud'),
    dossierId: input.dossierId,
    exerciceId: input.exerciceId,
    projetId: input.projetId || null,
    compteId: input.compteId,
    montant: Math.round(input.montant || 0),
  };
  db.budgets.push(b);
  saveDb();
  return b;
}

export function enregistrerVentilations(
  dossierId: string,
  ligneId: string,
  items: Array<{ sectionId: string; montant: number }>
) {
  const db = getDb();
  const lig = db.lignes.find((l) => l.id === ligneId && l.dossierId === dossierId);
  if (!lig) throw new Error('Ligne comptable introuvable.');
  const maxLigne = lig.debit + lig.credit;
  const totalVent = items.reduce((s, it) => s + Math.round(it.montant || 0), 0);
  if (totalVent > maxLigne) {
    throw new Error(`Sur-imputation interdite : total ventilé (${totalVent}) > montant de la ligne (${maxLigne}).`);
  }
  db.ventilations = db.ventilations.filter((v) => v.ligneId !== ligneId);
  for (const it of items) {
    if (it.montant <= 0) continue;
    db.ventilations.push({
      id: uid('vent'),
      dossierId,
      ligneId,
      sectionId: it.sectionId,
      montant: Math.round(it.montant),
    });
  }
  saveDb();
  return db.ventilations.filter((v) => v.ligneId === ligneId);
}

export function ajouterPieceJointe(input: {
  dossierId: string;
  ecritureId: string;
  nomFichier: string;
  typeMime: string;
  tailleOctets: number;
  contenuBase64: string;
  creePar?: string;
}) {
  const db = getDb();
  const allowedMimes = [
    'application/pdf',
    'image/jpeg',
    'image/png',
    'image/webp',
    'text/csv',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  ];
  if (input.tailleOctets > 20 * 1024 * 1024) {
    throw new Error('Fichier trop volumineux (maximum 20 Mo).');
  }
  if (!allowedMimes.includes(input.typeMime) && !input.typeMime.startsWith('image/') && !input.typeMime.startsWith('text/')) {
    throw new Error(`Type de fichier non pris en charge (${input.typeMime}).`);
  }
  const p = {
    id: uid('pj'),
    dossierId: input.dossierId,
    ecritureId: input.ecritureId,
    nomFichier: input.nomFichier,
    typeMime: input.typeMime,
    tailleOctets: input.tailleOctets,
    contenuBase64: input.contenuBase64,
    creePar: input.creePar || acteur(),
    createdAt: new Date().toISOString(),
  };
  db.pieces.push(p);
  logAudit(input.dossierId, p.creePar, 'AJOUT_PIECE', p.nomFichier, `${Math.round(p.tailleOctets / 1024)} Ko`);
  saveDb();
  return { ...p, contenuBase64: undefined };
}

export function getPieceJointeContenu(dossierId: string, pieceId: string) {
  const db = getDb();
  return db.pieces.find((p) => p.id === pieceId && p.dossierId === dossierId) ?? null;
}

export function supprimerPieceJointe(dossierId: string, pieceId: string) {
  const db = getDb();
  const p = db.pieces.find((x) => x.id === pieceId && x.dossierId === dossierId);
  if (!p) throw new Error('Pièce introuvable.');
  db.pieces = db.pieces.filter((x) => x.id !== pieceId);
  logAudit(dossierId, acteur(), 'RETRAIT_PIECE', p.nomFichier, 'Supprimée');
  saveDb();
}

export function verrouillerReports(dossierId: string, exerciceId: string, verrouiller: boolean) {
  const db = getDb();
  const ex = db.exercices.find((x) => x.id === exerciceId && x.dossierId === dossierId);
  if (!ex) throw new Error('Exercice introuvable.');
  ex.reportsVerrouillesLe = verrouiller ? new Date().toISOString() : null;
  logAudit(dossierId, acteur(), verrouiller ? 'VERROUILLAGE_AN' : 'DEVERROUILLAGE_AN', ex.libelle, 'Journal À-nouveaux');
  saveDb();
  return ex;
}

export function modifierMembre(dossierId: string, membreId: string, patch: { role?: RoleMembre; expireLe?: string | null }) {
  const db = getDb();
  const m = db.membres.find((x) => x.id === membreId && x.dossierId === dossierId);
  if (!m) throw new Error('Membre introuvable.');
  if (patch.role) {
    if (patch.role === 'inspection' && !(patch.expireLe ?? m.expireLe)) {
      throw new Error("Une date d'expiration est obligatoire pour le rôle inspection.");
    }
    m.role = patch.role;
  }
  if (patch.expireLe !== undefined) m.expireLe = patch.expireLe;
  saveDb();
  return m;
}

export function supprimerMembre(dossierId: string, membreId: string) {
  const db = getDb();
  db.membres = db.membres.filter((x) => !(x.id === membreId && x.dossierId === dossierId));
  saveDb();
}

export function importerEcrituresEnLot(
  dossierId: string,
  exerciceId: string,
  entries: Array<{
    journalCode: string;
    datePiece: string;
    libelle: string;
    reference?: string | null;
    lignes: Array<{
      compteNumero: string;
      compteLibelle?: string;
      tiersNom?: string | null;
      libelle?: string | null;
      debit: number;
      credit: number;
      echeance?: string | null;
    }>;
  }>,
  options?: { creerComptesManquants?: boolean; mappingJournaux?: Record<string, string> }
) {
  const db = getDb();
  const ex = db.exercices.find((x) => x.id === exerciceId && x.dossierId === dossierId);
  if (!ex || ex.statut === 'clos') throw new Error('Exercice clos ou introuvable.');

  const comptesMap = new Map(db.comptes.filter((c) => c.dossierId === dossierId).map((c) => [c.numero, c]));
  const dossierJournaux = db.journaux.filter((j) => j.dossierId === dossierId);
  const journauxMap = new Map(dossierJournaux.map((j) => [j.code.toUpperCase(), j]));

  let importees = 0;
  let comptesCrees = 0;

  for (const item of entries) {
    const code = (options?.mappingJournaux?.[item.journalCode] ?? item.journalCode).toUpperCase();
    const journal =
      journauxMap.get(code) ??
      (code === 'AN' ? dossierJournaux.find((j) => j.type === 'a_nouveaux') : undefined) ??
      journauxMap.get('OD');
    if (!journal) throw new Error(`Code journal inconnu : ${code}`);

    const resolvedLines: Array<{
      compteId: string;
      tiersNom?: string | null;
      libelle?: string | null;
      debit: number;
      credit: number;
      echeance?: string | null;
    }> = [];
    for (const l of item.lignes) {
      let c = comptesMap.get(l.compteNumero.trim());
      if (!c && options?.creerComptesManquants) {
        c = creerComptePersonnalise({
          dossierId,
          numero: l.compteNumero.trim(),
          libelle: l.compteLibelle?.trim() || `Compte importé ${l.compteNumero.trim()}`,
        });
        comptesMap.set(c.numero, c);
        comptesCrees++;
      }
      if (!c) throw new Error(`Compte inconnu : ${l.compteNumero}`);
      resolvedLines.push({
        compteId: c.id,
        tiersNom: l.tiersNom ?? null,
        libelle: l.libelle ?? null,
        debit: Math.round(l.debit || 0),
        credit: Math.round(l.credit || 0),
        echeance: l.echeance ?? null,
      });
    }

    creerOuMettreAJourEcriture({
      dossierId,
      exerciceId,
      journalId: journal.id,
      datePiece: item.datePiece,
      libelle: item.libelle,
      reference: item.reference ?? null,
      origine: 'import',
      valider: false,
      lignes: resolvedLines,
    });
    importees++;
  }

  logAudit(dossierId, acteur(), 'IMPORT_ECRITURES', `${importees} écriture(s) importée(s) en brouillon`, `${comptesCrees} compte(s) créé(s)`);
  saveDb();
  return { importees, comptesCrees };
}

export function calculerConsolidation(sources: Array<{ dossierId: string; pourcentage: number }>) {
  const db = getDb();
  const lignesCumul = new Map<
    string,
    { numero: string; libelle: string; classe: number; totalDebit: number; totalCredit: number; soldeDebiteur: number; soldeCrediteur: number }
  >();
  const alertes: string[] = [];
  const devises = new Set<string>();
  const refs = new Set<string>();

  const detailsSources: Array<{
    dossierId: string;
    nom: string;
    referentiel: string;
    devise: string;
    exerciceLibelle: string;
    pourcentage: number;
    brouillonsCount: number;
  }> = [];

  for (const src of sources) {
    const bundle = getDossierBundle(src.dossierId);
    if (!bundle) continue;
    const pct = Math.max(0, Math.min(100, src.pourcentage)) / 100;
    const ex = bundle.exercices[bundle.exercices.length - 1];
    if (!ex) continue;

    devises.add(bundle.dossier.deviseCode);
    refs.add(bundle.dossier.referentiel);

    const brouillons = bundle.ecritures.filter((e) => e.exerciceId === ex.id && e.statut !== 'validee').length;
    if (brouillons > 0) {
      alertes.push(`${bundle.dossier.nom} comporte ${brouillons} brouillon(s) non inclus dans le cumul.`);
    }

    detailsSources.push({
      dossierId: bundle.dossier.id,
      nom: bundle.dossier.nom,
      referentiel: bundle.dossier.referentiel,
      devise: bundle.dossier.deviseCode,
      exerciceLibelle: ex.libelle,
      pourcentage: src.pourcentage,
      brouillonsCount: brouillons,
    });

    const bal = calculerBalance(bundle.comptes, bundle.ecritures, bundle.lignes, ex.id, { journaux: bundle.journaux });
    for (const b of bal) {
      const prev = lignesCumul.get(b.numero) ?? {
        numero: b.numero,
        libelle: b.libelle,
        classe: b.classe,
        totalDebit: 0,
        totalCredit: 0,
        soldeDebiteur: 0,
        soldeCrediteur: 0,
      };
      prev.totalDebit += Math.round(b.totalDebit * pct);
      prev.totalCredit += Math.round(b.totalCredit * pct);
      lignesCumul.set(b.numero, prev);
    }
  }

  if (devises.size > 1) alertes.push('Attention : les dossiers sélectionnés utilisent des devises différentes.');
  if (refs.size > 1) alertes.push('Attention : référentiels mixtes (SYSCOHADA et SYSCEBNL) dans le périmètre.');

  const balance = Array.from(lignesCumul.values())
    .map((r) => {
      const diff = r.totalDebit - r.totalCredit;
      return {
        ...r,
        soldeDebiteur: diff > 0 ? diff : 0,
        soldeCrediteur: diff < 0 ? -diff : 0,
      };
    })
    .sort((a, b) => a.numero.localeCompare(b.numero));

  return { sources: detailsSources, alertes, balance };
}

export function sanitizeUser(u: StoredUtilisateur): UtilisateurCompte {
  const { passwordHash: _pw, ...safe } = u;
  return safe;
}

export function findUserById(userId: string): StoredUtilisateur | null {
  const db = getDb();
  return db.utilisateurs.find((u) => u.id === userId) ?? null;
}

export function registerAdminAccount(input: {
  nom: string;
  structureNom: string;
  email: string;
  password: string;
  typeComptabilite: TypeComptabiliteChoice;
  pays?: string;
  regime?: RegimeFiscal;
  debut?: string;
  fin?: string;
  nif?: string;
  acceptCgu?: boolean;
}) {
  const db = getDb();
  if (input.acceptCgu !== true) throw new Error('L’acceptation des conditions d’utilisation est obligatoire.');
  const email = (input.email || '').trim().toLowerCase();
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new Error('Adresse e-mail professionnelle valide requise.');
  }
  if (db.utilisateurs.some((u) => u.email.toLowerCase() === email)) {
    throw new Error('Un compte existe déjà avec cette adresse e-mail. Connectez-vous ou utilisez un autre e-mail.');
  }
  if (!input.nom.trim()) throw new Error('Votre nom complet est obligatoire.');
  if (!input.structureNom.trim()) throw new Error("Le nom de l'entité ou du cabinet est obligatoire.");

  const passwordHash = hashPassword(input.password);
  const mapped = mapTypeComptabilite(input.typeComptabilite);
  const userId = uid('usr');
  const now = new Date().toISOString();

  const stored: StoredUtilisateur = {
    id: userId,
    email,
    nom: input.nom.trim(),
    structureNom: input.structureNom.trim(),
    profil: 'admin',
    roleDefaut: 'admin',
    actif: true,
    expireLe: null,
    ownerAdminId: null,
    passwordHash,
    cguAcceptees: `${VERSION_CGU}@${now}`,
    createdAt: now,
  };
  db.utilisateurs.push(stored);

  const year = new Date().getFullYear();
  const debut = input.debut || `${year}-01-01`;
  const fin = input.fin || `${year}-12-31`;

  const created = creerDossier({
    nom: input.structureNom.trim(),
    type: mapped.type,
    referentiel: mapped.referentiel,
    regime: input.regime || 'normal',
    pays: (input.pays || 'BJ').toUpperCase(),
    debut,
    fin,
    nif: input.nif,
    utilisateur: email,
    ownerUserId: userId,
    utilisateurNom: stored.nom,
  });

  saveDb();
  return {
    user: sanitizeUser(stored),
    dossier: created.dossier,
    exercice: created.exercice,
  };
}

export function loginWithCredentials(input: {
  email: string;
  password: string;
  profil?: ProfilConnexion;
}): UtilisateurCompte {
  const db = getDb();
  const email = (input.email || '').trim().toLowerCase();
  const user = db.utilisateurs.find((u) => u.email.toLowerCase() === email);
  if (!user) {
    throw new Error('Aucun compte trouvé pour cette adresse e-mail.');
  }
  if (!verifyPassword(input.password || '', user.passwordHash)) {
    throw new Error('Mot de passe incorrect.');
  }
  if (!user.actif) {
    throw new Error("Ce compte a été suspendu par l'administrateur.");
  }
  if (isAccountExpired(user.expireLe)) {
    throw new Error(`Ce compte temporaire a expiré le ${user.expireLe}.`);
  }
  if (input.profil && !profilAccepteRole(input.profil, user.roleDefaut)) {
    throw new Error(
      `Ce compte (${user.roleDefaut.toUpperCase()}) ne correspond pas au mode « ${input.profil} ».`
    );
  }
  return sanitizeUser(user);
}

export function getUserRoleForDossier(user: StoredUtilisateur, dossierId: string): RoleMembre | null {
  const db = getDb();
  if (!user.actif || isAccountExpired(user.expireLe)) return null;
  const dossier = db.dossiers.find((d) => d.id === dossierId);
  if (!dossier) return null;
  if (dossier.ownerUserId && dossier.ownerUserId === user.id) return 'admin';
  const mem = db.membres.find(
    (m) => m.dossierId === dossierId && m.email.toLowerCase() === user.email.toLowerCase()
  );
  if (!mem) return null;
  if (isAccountExpired(mem.expireLe)) return null;
  return mem.role;
}

export function listDossiersForUser(user: StoredUtilisateur) {
  const db = getDb();
  return db.dossiers
    .filter((d) => getUserRoleForDossier(user, d.id) !== null)
    .map((d) => {
      const exs = db.exercices.filter((x) => x.dossierId === d.id);
      const activeEx = exs[exs.length - 1] ?? null;
      return {
        ...d,
        roleUtilisateur: getUserRoleForDossier(user, d.id),
        exerciceCourant: activeEx,
        comptesCount: db.comptes.filter((c) => c.dossierId === d.id).length,
        ecrituresCount: db.ecritures.filter((e) => e.dossierId === d.id).length,
      };
    });
}

export function listSubAccountsForAdmin(adminUser: StoredUtilisateur): SubAccountSummary[] {
  const db = getDb();
  const adminDossierIds = new Set(
    db.dossiers
      .filter((d) => getUserRoleForDossier(adminUser, d.id) === 'admin')
      .map((d) => d.id)
  );
  return db.utilisateurs
    .filter((u) => u.id !== adminUser.id && u.ownerAdminId === adminUser.id)
    .map((u) => {
      const dossierIds = db.membres
        .filter(
          (m) =>
            m.email.toLowerCase() === u.email.toLowerCase() && adminDossierIds.has(m.dossierId)
        )
        .map((m) => m.dossierId);
      return {
        ...sanitizeUser(u),
        dossierIds,
      };
    });
}

export function createSubAccount(
  adminUser: StoredUtilisateur,
  input: {
    nom: string;
    email: string;
    password: string;
    role: RoleMembre;
    expireLe?: string | null;
    dossierIds?: string[];
  }
): SubAccountSummary {
  const db = getDb();
  if (adminUser.roleDefaut !== 'admin') {
    throw new Error("Seul un compte d'Administration peut créer des sous-comptes.");
  }
  const email = (input.email || '').trim().toLowerCase();
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new Error('Adresse e-mail valide requise pour le sous-compte.');
  }
  if (!input.nom.trim()) throw new Error('Le nom complet du collaborateur/inspecteur est requis.');
  if (input.role === 'inspection' && !input.expireLe) {
    throw new Error("Une date d'expiration est obligatoire pour un sous-compte Inspection.");
  }
  if (db.utilisateurs.some((u) => u.email.toLowerCase() === email)) {
    throw new Error('Un compte existe déjà avec cette adresse e-mail.');
  }

  const passwordHash = hashPassword(input.password);
  const ownedDossiers = db.dossiers
    .filter((d) => getUserRoleForDossier(adminUser, d.id) === 'admin')
    .map((d) => d.id);
  const targetDossierIds = (
    input.dossierIds && input.dossierIds.length > 0 ? input.dossierIds : ownedDossiers
  ).filter((id) => ownedDossiers.includes(id));

  if (targetDossierIds.length === 0) {
    throw new Error('Sélectionnez au moins un dossier autorisé pour ce sous-compte.');
  }

  const subId = uid('usr');
  const now = new Date().toISOString();
  const stored: StoredUtilisateur = {
    id: subId,
    email,
    nom: input.nom.trim(),
    structureNom: adminUser.structureNom,
    profil: roleToProfil(input.role),
    roleDefaut: input.role,
    actif: true,
    expireLe: input.role === 'inspection' ? input.expireLe || null : input.expireLe || null,
    ownerAdminId: adminUser.id,
    passwordHash,
    createdAt: now,
  };
  db.utilisateurs.push(stored);

  for (const did of targetDossierIds) {
    const existingMem = db.membres.find(
      (m) => m.dossierId === did && m.email.toLowerCase() === email
    );
    if (existingMem) {
      existingMem.nom = stored.nom;
      existingMem.role = input.role;
      existingMem.expireLe = stored.expireLe;
    } else {
      db.membres.push({
        id: uid('mem'),
        dossierId: did,
        email,
        nom: stored.nom,
        role: input.role,
        expireLe: stored.expireLe,
        createdAt: now,
      });
    }
    logAudit(did, adminUser.email, 'CREATION_SOUS_COMPTE', email, `Rôle ${input.role}`);
  }

  saveDb();
  return { ...sanitizeUser(stored), dossierIds: targetDossierIds };
}

export function updateSubAccount(
  adminUser: StoredUtilisateur,
  subId: string,
  patch: {
    actif?: boolean;
    role?: RoleMembre;
    expireLe?: string | null;
    password?: string;
    dossierIds?: string[];
  }
): SubAccountSummary {
  const db = getDb();
  const sub = db.utilisateurs.find((u) => u.id === subId && u.ownerAdminId === adminUser.id);
  if (!sub) throw new Error('Sous-compte introuvable.');

  if (patch.actif !== undefined) sub.actif = patch.actif;
  if (patch.role) {
    if (patch.role === 'inspection' && !(patch.expireLe ?? sub.expireLe)) {
      throw new Error("Une date d'expiration est obligatoire pour le rôle inspection.");
    }
    sub.roleDefaut = patch.role;
    sub.profil = roleToProfil(patch.role);
  }
  if (patch.expireLe !== undefined) sub.expireLe = patch.expireLe || null;
  if (patch.password && patch.password.trim()) {
    sub.passwordHash = hashPassword(patch.password.trim());
  }

  const ownedDossiers = db.dossiers
    .filter((d) => getUserRoleForDossier(adminUser, d.id) === 'admin')
    .map((d) => d.id);

  if (patch.dossierIds) {
    const targetSet = new Set(patch.dossierIds.filter((id) => ownedDossiers.includes(id)));
    db.membres = db.membres.filter(
      (m) => !(m.email.toLowerCase() === sub.email.toLowerCase() && ownedDossiers.includes(m.dossierId) && !targetSet.has(m.dossierId))
    );
    for (const did of targetSet) {
      const m = db.membres.find(
        (x) => x.dossierId === did && x.email.toLowerCase() === sub.email.toLowerCase()
      );
      if (m) {
        m.role = sub.roleDefaut;
        m.expireLe = sub.expireLe;
      } else {
        db.membres.push({
          id: uid('mem'),
          dossierId: did,
          email: sub.email,
          nom: sub.nom,
          role: sub.roleDefaut,
          expireLe: sub.expireLe,
          createdAt: new Date().toISOString(),
        });
      }
    }
  } else {
    db.membres.forEach((m) => {
      if (m.email.toLowerCase() === sub.email.toLowerCase() && ownedDossiers.includes(m.dossierId)) {
        m.role = sub.roleDefaut;
        m.expireLe = sub.expireLe;
      }
    });
  }

  const dossierIds = db.membres
    .filter((m) => m.email.toLowerCase() === sub.email.toLowerCase() && ownedDossiers.includes(m.dossierId))
    .map((m) => m.dossierId);

  saveDb();
  return { ...sanitizeUser(sub), dossierIds };
}

export function deleteSubAccount(adminUser: StoredUtilisateur, subId: string) {
  const db = getDb();
  const sub = db.utilisateurs.find((u) => u.id === subId && u.ownerAdminId === adminUser.id);
  if (!sub) throw new Error('Sous-compte introuvable.');
  const ownedDossiers = new Set(
    db.dossiers
      .filter((d) => getUserRoleForDossier(adminUser, d.id) === 'admin')
      .map((d) => d.id)
  );
  db.membres = db.membres.filter(
    (m) => !(m.email.toLowerCase() === sub.email.toLowerCase() && ownedDossiers.has(m.dossierId))
  );
  db.utilisateurs = db.utilisateurs.filter((u) => u.id !== subId);
  saveDb();
}

export function requestPasswordReset(emailRaw: string) {
  const db = getDb();
  const email = (emailRaw || '').trim().toLowerCase();
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new Error('Veuillez saisir une adresse e-mail valide.');
  }
  const user = db.utilisateurs.find((u) => u.email.toLowerCase() === email);
  const expiresAtVide = new Date(Date.now() + 15 * 60 * 1000).toISOString();
  if (!user || !user.actif) {
    return { sent: true, expiresAt: expiresAtVide, code: null as string | null, email };
  }
  const code = String(crypto.randomInt(100000, 1000000));
  const codeHash = crypto.createHash('sha256').update(code).digest('hex');
  const expiresAt = new Date(Date.now() + 15 * 60 * 1000).toISOString();
  db.passwordResets = (db.passwordResets ?? []).filter((r) => r.userId !== user.id);
  db.passwordResets.push({
    id: uid('rst'),
    userId: user.id,
    email,
    codeHash,
    expiresAt,
    usedAt: null,
  });
  saveDb();
  return { sent: true, expiresAt, code: code as string | null, email };
}

export function confirmPasswordReset(input: { email: string; code: string; newPassword: string }) {
  const db = getDb();
  const email = (input.email || '').trim().toLowerCase();
  const code = (input.code || '').trim();
  if (!email || !code) throw new Error('Adresse e-mail et code de vérification requis.');

  const user = db.utilisateurs.find((u) => u.email.toLowerCase() === email);
  if (!user) throw new Error('Compte introuvable.');

  const codeHash = crypto.createHash('sha256').update(code).digest('hex');
  const entry = (db.passwordResets ?? []).find(
    (r) => r.userId === user.id && r.codeHash === codeHash && !r.usedAt
  );
  if (!entry) throw new Error('Code de vérification invalide.');
  if (entry.expiresAt < new Date().toISOString()) {
    throw new Error('Ce code a expiré. Demandez un nouveau code.');
  }

  user.passwordHash = hashPassword(input.newPassword);
  entry.usedAt = new Date().toISOString();
  saveDb();
  return sanitizeUser(user);
}

export function updateUserProfile(
  userId: string,
  patch: { nom?: string; structureNom?: string; preferences?: Partial<UserPreferences> }
) {
  const db = getDb();
  const user = db.utilisateurs.find((u) => u.id === userId);
  if (!user) throw new Error('Utilisateur introuvable.');
  if (patch.nom !== undefined && patch.nom.trim()) {
    user.nom = patch.nom.trim();
  }
  if (patch.structureNom !== undefined && patch.structureNom.trim()) {
    user.structureNom = patch.structureNom.trim();
  }
  if (patch.preferences) {
    user.preferences = {
      alertTva: patch.preferences.alertTva ?? user.preferences?.alertTva ?? true,
      alertBrouillons: patch.preferences.alertBrouillons ?? user.preferences?.alertBrouillons ?? true,
      alertCloture: patch.preferences.alertCloture ?? user.preferences?.alertCloture ?? false,
    };
  }
  saveDb();
  return sanitizeUser(user);
}

const PLAN_PRICES_FCFA: Record<BillingState['planId'], { nom: string; mensuel: number; annuel: number; storageLimitGb: number }> = {
  essentiel: { nom: 'Essentiel', mensuel: 18000, annuel: 15000, storageLimitGb: 5 },
  cabinet: { nom: 'Cabinet & ONG', mensuel: 45000, annuel: 38000, storageLimitGb: 20 },
  'multi-entites': { nom: 'Multi-Entités & Audit', mensuel: 95000, annuel: 80000, storageLimitGb: 100 },
};

function resolveBillingOwnerId(user: StoredUtilisateur): string {
  return user.ownerAdminId || user.id;
}

export function getBillingSummary(user: StoredUtilisateur): BillingState {
  const db = getDb();
  const ownerId = resolveBillingOwnerId(user);
  if (!db.billingByOwner) db.billingByOwner = {};

  const ownerDossierIds = new Set(
    db.dossiers.filter((d) => d.ownerUserId === ownerId || false).map((d) => d.id)
  );
  const totalBytes = db.pieces
    .filter((p) => ownerDossierIds.has(p.dossierId))
    .reduce((acc, p) => acc + (p.tailleOctets || 0), 0);
  const realMb = Math.round((totalBytes / (1024 * 1024)) * 100) / 100;

  let existing = db.billingByOwner[ownerId];
  if (!existing) {
    existing = {
      ownerUserId: ownerId,
      planId: 'cabinet',
      cadence: 'mensuel',
      titulaire: user.structureNom || user.nom,
      emailFacturation: user.email,
      referencePaiement: '',
      storageUsedMb: realMb,
      storageLimitGb: 20,
      invoices: [
        {
          id: uid('fac'),
          reference: `FAC-${new Date().getFullYear()}-001`,
          date: new Date().toISOString().slice(0, 10),
          formule: 'Cabinet & ONG',
          cadence: 'mensuel',
          montantFcfa: 45000,
          statut: 'reglee',
        },
      ],
      updatedAt: new Date().toISOString(),
    };
    db.billingByOwner[ownerId] = existing;
    saveDb();
  }
  const meta = PLAN_PRICES_FCFA[existing.planId] ?? PLAN_PRICES_FCFA.cabinet;
  return {
    ...existing,
    storageUsedMb: Math.max(realMb, realMb),
    storageLimitGb: meta.storageLimitGb,
  };
}

export function updateBillingConfig(
  user: StoredUtilisateur,
  patch: {
    planId?: BillingState['planId'];
    cadence?: BillingState['cadence'];
    titulaire?: string;
    emailFacturation?: string;
    referencePaiement?: string;
    genererQuittance?: boolean;
  }
): BillingState {
  if (user.roleDefaut !== 'admin') {
    throw new Error("La gestion de l'abonnement est réservée au compte d'Administration.");
  }
  const db = getDb();
  const current = getBillingSummary(user);
  const ownerId = current.ownerUserId;

  const nextPlan = patch.planId ?? current.planId;
  const nextCadence = patch.cadence ?? current.cadence;
  const meta = PLAN_PRICES_FCFA[nextPlan];
  if (!meta) throw new Error('Formule tarifaire inconnue.');

  const planChanged = patch.planId !== undefined && patch.planId !== current.planId;
  const invoices: BillingInvoice[] = [...current.invoices];
  if (planChanged || patch.genererQuittance) {
    const num = invoices.length + 1;
    const montant = nextCadence === 'mensuel' ? meta.mensuel : meta.annuel * 12;
    invoices.unshift({
      id: uid('fac'),
      reference: `FAC-${new Date().getFullYear()}-${String(num).padStart(3, '0')}`,
      date: new Date().toISOString().slice(0, 10),
      formule: meta.nom,
      cadence: nextCadence,
      montantFcfa: montant,
      statut: 'reglee',
    });
  }

  const updated: BillingState = {
    ...current,
    planId: nextPlan,
    cadence: nextCadence,
    titulaire: patch.titulaire !== undefined ? patch.titulaire.trim() : current.titulaire,
    emailFacturation: patch.emailFacturation !== undefined ? patch.emailFacturation.trim() : current.emailFacturation,
    referencePaiement: patch.referencePaiement !== undefined ? patch.referencePaiement.trim() : current.referencePaiement,
    storageLimitGb: meta.storageLimitGb,
    invoices: invoices.slice(0, 24),
    updatedAt: new Date().toISOString(),
  };
  db.billingByOwner![ownerId] = updated;
  saveDb();
  return updated;
}

export function getBillingInvoice(user: StoredUtilisateur, invoiceId: string) {
  const summary = getBillingSummary(user);
  const invoice = summary.invoices.find((i) => i.id === invoiceId);
  return invoice ? { summary, invoice } : null;
}

export { saveDb };

