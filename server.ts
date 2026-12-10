import 'dotenv/config';
import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer as createViteServer } from 'vite';
import {
  ajouterMembre,
  ajouterPieceJointe,
  annulerRapprochement,
  calculerConsolidation,
  cederImmobilisation,
  cloturerExercice,
  confirmPasswordReset,
  createSubAccount,
  creerComptePersonnalise,
  creerCompteTresorerie,
  creerDossier,
  creerFinancement,
  creerImmobilisation,
  creerJournal,
  creerOuMettreAJourEcriture,
  creerProjet,
  creerSection,
  deleteSubAccount,
  delettrerCode,
  dupliquerEcriture,
  enregistrerLigneBudget,
  enregistrerVentilations,
  extournerEcriture,
  findUserById,
  genererDotationsExercice,
  genererLiquidationTva,
  getBillingInvoice,
  getBillingSummary,
  getDb,
  getDossierBundle,
  getPieceJointeContenu,
  getUserRoleForDossier,
  importerEcrituresEnLot,
  importerLignesReleve,
  importerPlanComptes,
  lettrerLignes,
  listDossiersForUser,
  listSubAccountsForAdmin,
  chargerBase,
  arreterBase,
  executerEnTantQue,
  loginWithCredentials,
  modifierCompte,
  modifierJournal,
  modifierMembre,
  modifierParametresDossier,
  pointerLigne,
  rapprocherLigneReleve,
  registerAdminAccount,
  renumeroterCompte,
  requestPasswordReset,
  resetDb,
  sanitizeUser,
  saveDb,
  soumettreEcriture,
  supprimerBrouillon,
  supprimerMembre,
  supprimerPieceJointe,
  updateBillingConfig,
  updateSubAccount,
  updateUserProfile,
  validerEcriture,
  verrouillerReports,
} from './server/db';
import {
  canManageAdmin,
  canValidateEcritures,
  canWriteEcritures,
  createSessionToken,
  verifySessionToken,
} from './server/auth';
import type { StoredUtilisateur } from './server/seed';
import type { ProfilConnexion, RoleMembre } from './src/lib/types';
import { genererFacturePdf, genererPdfDocument } from './server/pdf';
import { getSupabaseConfig, verifySupabaseConnection } from './server/supabase';
import { envoyerMail, demarrerFileMail, smtpConfigure } from './server/mail';
import { storeMode, storeLastError } from './server/store';
import { genererEBilan } from './server/ebilan';
import {
  calculerBalance,
  calculerBalancePrincipaux,
  calculerGrandLivre,
  genererFec,
  suggererComptesParRegles,
  calculerEtatsFinanciers,
} from './src/lib/accounting';
import {
  genererExportBalanceLogiciel,
  genererExportHypersoftEcritures,
  genererExportPerfectoEcritures,
  genererExportSageEcritures,
} from './src/lib/interop';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT || 3000);

interface AuthenticatedRequest extends express.Request {
  authUser?: StoredUtilisateur;
  dossierRole?: RoleMembre;
}

function handleError(res: express.Response, err: unknown, status = 400) {
  const message = err instanceof Error ? err.message : 'Erreur serveur inattendue.';
  res.status(status).json({ error: message });
}

function extractBearerUser(req: express.Request): StoredUtilisateur | null {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) return null;
  const token = header.slice(7).trim();
  const payload = verifySessionToken(token);
  if (!payload) return null;
  const user = findUserById(payload.userId);
  if (!user || !user.actif) return null;
  return user;
}

function requireAuth(req: AuthenticatedRequest, res: express.Response, next: express.NextFunction) {
  const user = extractBearerUser(req);
  if (!user) {
    return res.status(401).json({ error: 'Session expirée ou non authentifiée. Veuillez vous connecter.' });
  }
  req.authUser = user;
  executerEnTantQue(user.email, () => next());
}

/** Limite les tentatives sur les routes sensibles (connexion, code de réinitialisation). */
const tentatives = new Map<string, { n: number; debut: number }>();
function limiter(max: number, fenetreMs: number) {
  return (req: express.Request, res: express.Response, next: express.NextFunction) => {
    const cle = `${req.path}|${req.ip}|${String(req.body?.email ?? '').toLowerCase()}`;
    const now = Date.now();
    const t = tentatives.get(cle);
    if (!t || now - t.debut > fenetreMs) {
      tentatives.set(cle, { n: 1, debut: now });
      return next();
    }
    t.n += 1;
    if (t.n > max) {
      return res.status(429).json({ error: 'Trop de tentatives. Patientez quelques minutes avant de réessayer.' });
    }
    next();
  };
}

function requireDossierAccess(level: 'read' | 'write' | 'validate' | 'admin') {
  return (req: AuthenticatedRequest, res: express.Response, next: express.NextFunction) => {
    const user = req.authUser;
    if (!user) return res.status(401).json({ error: 'Authentification requise.' });
    const role = getUserRoleForDossier(user, req.params.id);
    if (!role) {
      return res.status(403).json({ error: 'Accès refusé ou expiré pour ce dossier.' });
    }
    if (level === 'write' && !canWriteEcritures(role)) {
      return res.status(403).json({ error: 'Votre profil (Inspection / Lecture seule) ne permet pas la modification.' });
    }
    if (level === 'validate' && !canValidateEcritures(role)) {
      return res.status(403).json({ error: 'Seul un profil Valideur ou Administration peut effectuer cette opération.' });
    }
    if (level === 'admin' && !canManageAdmin(role)) {
      return res.status(403).json({ error: "Action réservée au compte d'Administration." });
    }
    req.dossierRole = role;
    next();
  };
}

function csvCell(v: string | number | null | undefined): string {
  const s = String(v ?? '');
  if (/[;"\n\r]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
  return s;
}

function nomFichierEntite(nomDossier: string, suffixe: string, ext: string): string {
  const base = nomDossier.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^A-Za-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'entite';
  return `${base}-${suffixe}.${ext}`;
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '25mb' }));

  await chargerBase();
  demarrerFileMail();

  // Authentification & Inscription
  app.post('/api/auth/register', limiter(10, 15 * 60_000), (req, res) => {
    try {
      const { user, dossier, exercice } = registerAdminAccount(req.body);
      const token = createSessionToken({ userId: user.id, email: user.email, profil: user.profil });
      void envoyerMail(user.email, 'bienvenue', { nom: user.nom, structure: user.structureNom, email: user.email, url: process.env.APP_URL || '' });
      res.status(201).json({ token, user, dossier, exercice });
    } catch (err) {
      handleError(res, err);
    }
  });

  app.post('/api/auth/login', limiter(10, 15 * 60_000), (req, res) => {
    try {
      const user = loginWithCredentials({
        email: req.body?.email ?? '',
        password: req.body?.password ?? '',
        profil: req.body?.profil as ProfilConnexion | undefined,
      });
      const token = createSessionToken({ userId: user.id, email: user.email, profil: user.profil });
      res.json({ token, user });
    } catch (err) {
      handleError(res, err, 401);
    }
  });

  app.get('/api/health', async (req, res) => {
    const supa = getSupabaseConfig();
    const check = req.query.checkSupabase === '1' ? await verifySupabaseConnection() : null;
    res.json({
      ok: true,
      service: 'COMPTA+',
      stockage: storeMode(),
      erreurStockage: storeLastError(),
      courrierConfigure: smtpConfigure(),
      supabaseConfigured: Boolean(supa),
      supabase: check,
    });
  });

  app.get('/api/auth/me', requireAuth, (req: AuthenticatedRequest, res) => {
    res.json({ user: sanitizeUser(req.authUser!) });
  });

  app.patch('/api/auth/me', requireAuth, (req: AuthenticatedRequest, res) => {
    try {
      const user = updateUserProfile(req.authUser!.id, req.body ?? {});
      res.json({ user });
    } catch (err) {
      handleError(res, err);
    }
  });

  app.post('/api/auth/forgot', limiter(5, 15 * 60_000), (req, res) => {
    try {
      const result = requestPasswordReset(req.body?.email ?? '');
      if (result.code) void envoyerMail(result.email, 'code_reinitialisation', { code: result.code });
      // Réponse identique que le compte existe ou non (pas d'énumération) ; le code n'est jamais renvoyé.
      res.json({ sent: true, expiresAt: result.expiresAt });
    } catch (err) {
      handleError(res, err);
    }
  });

  app.post('/api/auth/reset', limiter(8, 15 * 60_000), (req, res) => {
    try {
      const user = confirmPasswordReset({
        email: req.body?.email ?? '',
        code: req.body?.code ?? '',
        newPassword: req.body?.newPassword ?? '',
      });
      const token = createSessionToken({ userId: user.id, email: user.email, profil: user.profil });
      res.json({ token, user });
    } catch (err) {
      handleError(res, err);
    }
  });

  app.post('/api/auth/logout', (_req, res) => {
    res.json({ ok: true });
  });

  // Abonnement & facturation
  app.get('/api/billing', requireAuth, (req: AuthenticatedRequest, res) => {
    try {
      res.json({ billing: getBillingSummary(req.authUser!) });
    } catch (err) {
      handleError(res, err);
    }
  });

  app.put('/api/billing', requireAuth, (req: AuthenticatedRequest, res) => {
    try {
      const billing = updateBillingConfig(req.authUser!, req.body ?? {});
      res.json({ billing });
    } catch (err) {
      handleError(res, err);
    }
  });

  app.get('/api/billing/invoices/:fid/pdf', requireAuth, async (req: AuthenticatedRequest, res) => {
    try {
      const found = getBillingInvoice(req.authUser!, req.params.fid);
      if (!found) return res.status(404).json({ error: 'Quittance introuvable.' });
      const pdfBytes = await genererFacturePdf({
        ...found.invoice,
        titulaire: found.summary.titulaire,
        emailFacturation: found.summary.emailFacturation,
      });
      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader('Content-Disposition', `attachment; filename="${found.invoice.reference}.pdf"`);
      res.send(Buffer.from(pdfBytes));
    } catch (err) {
      handleError(res, err, 500);
    }
  });

  // Gestion des sous-comptes (réservée au compte d'Administration)
  app.get('/api/subaccounts', requireAuth, (req: AuthenticatedRequest, res) => {
    if (req.authUser!.roleDefaut !== 'admin') {
      return res.status(403).json({ error: "Action réservée au compte d'Administration." });
    }
    res.json({ subaccounts: listSubAccountsForAdmin(req.authUser!) });
  });

  app.post('/api/subaccounts', requireAuth, (req: AuthenticatedRequest, res) => {
    try {
      const subaccount = createSubAccount(req.authUser!, req.body);
      void envoyerMail(subaccount.email, 'acces_sous_compte', {
        nom: subaccount.nom,
        admin: req.authUser!.nom,
        role: subaccount.roleDefaut,
        email: subaccount.email,
        expire: subaccount.expireLe ?? '',
        url: process.env.APP_URL || '',
      });
      res.status(201).json({ subaccount });
    } catch (err) {
      handleError(res, err);
    }
  });

  app.patch('/api/subaccounts/:sid', requireAuth, (req: AuthenticatedRequest, res) => {
    try {
      const subaccount = updateSubAccount(req.authUser!, req.params.sid, req.body);
      res.json({ subaccount });
    } catch (err) {
      handleError(res, err);
    }
  });

  app.delete('/api/subaccounts/:sid', requireAuth, (req: AuthenticatedRequest, res) => {
    try {
      deleteSubAccount(req.authUser!, req.params.sid);
      res.json({ ok: true });
    } catch (err) {
      handleError(res, err);
    }
  });

  // Dossiers (scopés selon les droits de l'utilisateur)
  app.get('/api/dossiers', requireAuth, (req: AuthenticatedRequest, res) => {
    const list = listDossiersForUser(req.authUser!);
    res.json({ dossiers: list });
  });

  app.post('/api/dossiers', requireAuth, (req: AuthenticatedRequest, res) => {
    try {
      if (req.authUser!.roleDefaut !== 'admin') {
        return res.status(403).json({ error: "Seul un compte d'Administration peut créer une nouvelle comptabilité." });
      }
      const result = creerDossier({
        ...req.body,
        utilisateur: req.authUser!.email,
        ownerUserId: req.authUser!.id,
        utilisateurNom: req.authUser!.nom,
      });
      res.status(201).json(result);
    } catch (err) {
      handleError(res, err);
    }
  });

  app.get('/api/dossiers/:id', requireAuth, requireDossierAccess('read'), (req: AuthenticatedRequest, res) => {
    const bundle = getDossierBundle(req.params.id);
    if (!bundle) return res.status(404).json({ error: 'Dossier introuvable.' });
    res.json({ ...bundle, roleUtilisateur: req.dossierRole });
  });

  app.patch('/api/dossiers/:id', requireAuth, requireDossierAccess('admin'), (req, res) => {
    try {
      const d = modifierParametresDossier(req.params.id, req.body);
      res.json({ dossier: d });
    } catch (err) {
      handleError(res, err);
    }
  });

  // Ecritures
  app.post('/api/dossiers/:id/ecritures', requireAuth, requireDossierAccess('write'), (req: AuthenticatedRequest, res) => {
    try {
      const wantValidate = Boolean(req.body?.valider);
      if (wantValidate && !canValidateEcritures(req.dossierRole!)) {
        return res.status(403).json({ error: 'Votre rôle Collaboration Saisie permet uniquement de créer des brouillons ou soumettre pour validation.' });
      }
      const ecr = creerOuMettreAJourEcriture({ ...req.body, dossierId: req.params.id, utilisateur: req.authUser!.email });
      res.status(201).json({ ecriture: ecr });
    } catch (err) {
      handleError(res, err);
    }
  });

  app.put('/api/dossiers/:id/ecritures/:eid', requireAuth, requireDossierAccess('write'), (req: AuthenticatedRequest, res) => {
    try {
      const wantValidate = Boolean(req.body?.valider);
      if (wantValidate && !canValidateEcritures(req.dossierRole!)) {
        return res.status(403).json({ error: 'Votre rôle Collaboration Saisie ne permet pas la validation définitive.' });
      }
      const ecr = creerOuMettreAJourEcriture({
        ...req.body,
        dossierId: req.params.id,
        ecritureId: req.params.eid,
        utilisateur: req.authUser!.email,
      });
      res.json({ ecriture: ecr });
    } catch (err) {
      handleError(res, err);
    }
  });

  app.post('/api/dossiers/:id/ecritures/:eid/soumettre', requireAuth, requireDossierAccess('write'), (req: AuthenticatedRequest, res) => {
    try {
      const ecr = soumettreEcriture(req.params.eid, req.authUser!.email);
      res.json({ ecriture: ecr });
    } catch (err) {
      handleError(res, err);
    }
  });

  app.post('/api/dossiers/:id/ecritures/:eid/valider', requireAuth, requireDossierAccess('validate'), (req: AuthenticatedRequest, res) => {
    try {
      const ecr = validerEcriture(req.params.eid, req.authUser!.email);
      res.json({ ecriture: ecr });
    } catch (err) {
      handleError(res, err);
    }
  });

  app.post('/api/dossiers/:id/ecritures/:eid/dupliquer', requireAuth, requireDossierAccess('write'), (req: AuthenticatedRequest, res) => {
    try {
      const ecr = dupliquerEcriture(req.params.eid, req.authUser!.email);
      res.status(201).json({ ecriture: ecr });
    } catch (err) {
      handleError(res, err);
    }
  });

  app.post('/api/dossiers/:id/ecritures/:eid/extourner', requireAuth, requireDossierAccess('validate'), (req: AuthenticatedRequest, res) => {
    try {
      const ecr = extournerEcriture(req.params.eid, req.body?.dateExtourne, req.authUser!.email);
      res.status(201).json({ ecriture: ecr });
    } catch (err) {
      handleError(res, err);
    }
  });

  app.delete('/api/dossiers/:id/ecritures/:eid', requireAuth, requireDossierAccess('write'), (req, res) => {
    try {
      supprimerBrouillon(req.params.eid);
      res.json({ ok: true });
    } catch (err) {
      handleError(res, err);
    }
  });

  app.post('/api/dossiers/:id/imports/ecritures', requireAuth, requireDossierAccess('write'), (req, res) => {
    try {
      const { exerciceId, entries, options } = req.body;
      const result = importerEcrituresEnLot(req.params.id, exerciceId, entries, options);
      res.status(201).json(result);
    } catch (err) {
      handleError(res, err);
    }
  });

  // Plan comptable
  app.post('/api/dossiers/:id/comptes', requireAuth, requireDossierAccess('write'), (req, res) => {
    try {
      const compte = creerComptePersonnalise({ ...req.body, dossierId: req.params.id });
      res.status(201).json({ compte });
    } catch (err) {
      handleError(res, err);
    }
  });

  app.patch('/api/dossiers/:id/comptes/:cid', requireAuth, requireDossierAccess('write'), (req, res) => {
    try {
      const compte = modifierCompte(req.params.cid, req.body);
      res.json({ compte });
    } catch (err) {
      handleError(res, err);
    }
  });

  app.post('/api/dossiers/:id/comptes/:cid/renumeroter', requireAuth, requireDossierAccess('admin'), (req, res) => {
    try {
      const compte = renumeroterCompte(req.params.cid, req.body.nouveauNumero);
      res.json({ compte });
    } catch (err) {
      handleError(res, err);
    }
  });

  app.post('/api/dossiers/:id/imports/plan', requireAuth, requireDossierAccess('write'), (req, res) => {
    try {
      const result = importerPlanComptes(req.params.id, req.body.rows ?? []);
      res.status(201).json(result);
    } catch (err) {
      handleError(res, err);
    }
  });

  // Journaux
  app.post('/api/dossiers/:id/journaux', requireAuth, requireDossierAccess('admin'), (req, res) => {
    try {
      const journal = creerJournal(req.params.id, req.body.code, req.body.libelle, req.body.type);
      res.status(201).json({ journal });
    } catch (err) {
      handleError(res, err);
    }
  });

  app.patch('/api/dossiers/:id/journaux/:jid', requireAuth, requireDossierAccess('admin'), (req, res) => {
    try {
      const journal = modifierJournal(req.params.jid, req.body);
      res.json({ journal });
    } catch (err) {
      handleError(res, err);
    }
  });

  // Lettrage & Pointage
  app.post('/api/dossiers/:id/lettrages', requireAuth, requireDossierAccess('write'), (req, res) => {
    try {
      const code = lettrerLignes(req.params.id, req.body.compteId, req.body.ligneIds);
      res.status(201).json({ code });
    } catch (err) {
      handleError(res, err);
    }
  });

  app.delete('/api/dossiers/:id/lettrages', requireAuth, requireDossierAccess('write'), (req, res) => {
    try {
      delettrerCode(req.params.id, req.body.compteId, req.body.code);
      res.json({ ok: true });
    } catch (err) {
      handleError(res, err);
    }
  });

  app.post('/api/dossiers/:id/lignes/:lid/pointer', requireAuth, requireDossierAccess('write'), (req, res) => {
    try {
      const ligne = pointerLigne(req.params.id, req.params.lid, Boolean(req.body.pointee));
      res.json({ ligne });
    } catch (err) {
      handleError(res, err);
    }
  });

  // Trésorerie & Rapprochement bancaire
  app.post('/api/dossiers/:id/tresorerie', requireAuth, requireDossierAccess('admin'), (req, res) => {
    try {
      const compteTresorerie = creerCompteTresorerie({ ...req.body, dossierId: req.params.id });
      res.status(201).json({ compteTresorerie });
    } catch (err) {
      handleError(res, err);
    }
  });

  app.post('/api/dossiers/:id/tresorerie/:tid/releves', requireAuth, requireDossierAccess('write'), (req, res) => {
    try {
      const result = importerLignesReleve(req.params.id, req.params.tid, req.body.lignes ?? []);
      res.status(201).json(result);
    } catch (err) {
      handleError(res, err);
    }
  });

  app.post('/api/dossiers/:id/rapprochements', requireAuth, requireDossierAccess('write'), (req, res) => {
    try {
      const ligneReleve = rapprocherLigneReleve(req.params.id, req.body.releveId, req.body.ligneId);
      res.status(201).json({ ligneReleve });
    } catch (err) {
      handleError(res, err);
    }
  });

  app.delete('/api/dossiers/:id/rapprochements/:rid', requireAuth, requireDossierAccess('write'), (req, res) => {
    try {
      const ligneReleve = annulerRapprochement(req.params.id, req.params.rid);
      res.json({ ligneReleve });
    } catch (err) {
      handleError(res, err);
    }
  });

  // Immobilisations & amortissements
  app.post('/api/dossiers/:id/immobilisations', requireAuth, requireDossierAccess('write'), (req, res) => {
    try {
      const immobilisation = creerImmobilisation({ ...req.body, dossierId: req.params.id });
      res.status(201).json({ immobilisation });
    } catch (err) {
      handleError(res, err);
    }
  });

  app.post('/api/dossiers/:id/immobilisations/:iid/ceder', requireAuth, requireDossierAccess('validate'), (req, res) => {
    try {
      const result = cederImmobilisation(req.params.id, req.params.iid, {
        dateCession: req.body.dateCession,
        prixCession: req.body.prixCession,
        exerciceId: req.body.exerciceId,
        tauxTva: req.body.tauxTva,
        compteReglementId: req.body.compteReglementId,
        complementDotation: req.body.complementDotation,
        genererEcriture: req.body.genererEcriture,
        valider: req.body.valider,
      });
      res.json(result);
    } catch (err) {
      handleError(res, err);
    }
  });

  app.post('/api/dossiers/:id/amortissements/generer', requireAuth, requireDossierAccess('validate'), (req, res) => {
    try {
      const ecriture = genererDotationsExercice(req.params.id, req.body.exerciceId);
      res.status(201).json({ ecriture });
    } catch (err) {
      handleError(res, err);
    }
  });

  app.post('/api/dossiers/:id/tva/liquidation', requireAuth, requireDossierAccess('validate'), (req, res) => {
    try {
      const ecriture = genererLiquidationTva(req.params.id, req.body.exerciceId, req.body.dateFin);
      res.status(201).json({ ecriture });
    } catch (err) {
      handleError(res, err);
    }
  });

  // Budgets, projets & analytique
  app.post('/api/dossiers/:id/projets', requireAuth, requireDossierAccess('write'), (req, res) => {
    try {
      const projet = creerProjet({ ...req.body, dossierId: req.params.id });
      res.status(201).json({ projet });
    } catch (err) {
      handleError(res, err);
    }
  });

  app.post('/api/dossiers/:id/financements', requireAuth, requireDossierAccess('write'), (req, res) => {
    try {
      const financement = creerFinancement({ ...req.body, dossierId: req.params.id });
      res.status(201).json({ financement });
    } catch (err) {
      handleError(res, err);
    }
  });

  app.post('/api/dossiers/:id/sections', requireAuth, requireDossierAccess('write'), (req, res) => {
    try {
      const section = creerSection({ ...req.body, dossierId: req.params.id });
      res.status(201).json({ section });
    } catch (err) {
      handleError(res, err);
    }
  });

  app.put('/api/dossiers/:id/budgets', requireAuth, requireDossierAccess('write'), (req, res) => {
    try {
      const budget = enregistrerLigneBudget({ ...req.body, dossierId: req.params.id });
      res.json({ budget });
    } catch (err) {
      handleError(res, err);
    }
  });

  app.put('/api/dossiers/:id/lignes/:lid/ventilations', requireAuth, requireDossierAccess('write'), (req, res) => {
    try {
      const ventilations = enregistrerVentilations(req.params.id, req.params.lid, req.body.items ?? []);
      res.json({ ventilations });
    } catch (err) {
      handleError(res, err);
    }
  });

  // Pièces jointes
  app.post('/api/dossiers/:id/pieces', requireAuth, requireDossierAccess('write'), (req: AuthenticatedRequest, res) => {
    try {
      const piece = ajouterPieceJointe({ ...req.body, dossierId: req.params.id, creePar: req.authUser!.email });
      res.status(201).json({ piece });
    } catch (err) {
      handleError(res, err);
    }
  });

  app.get('/api/dossiers/:id/pieces/:pid/download', requireAuth, requireDossierAccess('read'), (req, res) => {
    const p = getPieceJointeContenu(req.params.id, req.params.pid);
    if (!p || !p.contenuBase64) return res.status(404).json({ error: 'Pièce introuvable.' });
    const raw = p.contenuBase64.includes(',') ? p.contenuBase64.split(',')[1] : p.contenuBase64;
    const buf = Buffer.from(raw, 'base64');
    res.setHeader('Content-Type', p.typeMime || 'application/octet-stream');
    res.setHeader('Content-Disposition', `attachment; filename="${encodeURIComponent(p.nomFichier)}"`);
    res.send(buf);
  });

  app.delete('/api/dossiers/:id/pieces/:pid', requireAuth, requireDossierAccess('write'), (req, res) => {
    try {
      supprimerPieceJointe(req.params.id, req.params.pid);
      res.json({ ok: true });
    } catch (err) {
      handleError(res, err);
    }
  });

  // Clôture & Reports
  app.post('/api/dossiers/:id/exercices/:exId/cloturer', requireAuth, requireDossierAccess('admin'), (req, res) => {
    try {
      const result = cloturerExercice(req.params.id, req.params.exId, req.body.finSuivant);
      res.json(result);
    } catch (err) {
      handleError(res, err);
    }
  });

  app.post('/api/dossiers/:id/exercices/:exId/verrouiller-reports', requireAuth, requireDossierAccess('admin'), (req, res) => {
    try {
      const exercice = verrouillerReports(req.params.id, req.params.exId, Boolean(req.body.verrouiller));
      res.json({ exercice });
    } catch (err) {
      handleError(res, err);
    }
  });

  // Membres & accès
  app.post('/api/dossiers/:id/membres', requireAuth, requireDossierAccess('admin'), (req, res) => {
    try {
      const membre = ajouterMembre(req.params.id, req.body.email, req.body.nom, req.body.role, req.body.expireLe ?? null);
      void envoyerMail(membre.email, 'acces_dossier', {
        dossier: getDossierBundle(req.params.id)?.dossier?.nom ?? 'COMPTA+',
        role: membre.role,
        expire: membre.expireLe ?? '',
        url: process.env.APP_URL || '',
      });
      res.status(201).json({ membre });
    } catch (err) {
      handleError(res, err);
    }
  });

  app.patch('/api/dossiers/:id/membres/:mid', requireAuth, requireDossierAccess('admin'), (req, res) => {
    try {
      const membre = modifierMembre(req.params.id, req.params.mid, req.body);
      res.json({ membre });
    } catch (err) {
      handleError(res, err);
    }
  });

  app.delete('/api/dossiers/:id/membres/:mid', requireAuth, requireDossierAccess('admin'), (req, res) => {
    try {
      supprimerMembre(req.params.id, req.params.mid);
      res.json({ ok: true });
    } catch (err) {
      handleError(res, err);
    }
  });

  // Exports (CSV, FEC, PDF)
  app.get('/api/dossiers/:id/export/:type', requireAuth, requireDossierAccess('read'), async (req, res) => {
    try {
      const bundle = getDossierBundle(req.params.id);
      if (!bundle) return res.status(404).json({ error: 'Dossier introuvable.' });

      const exId = (req.query.exerciceId as string | undefined) ?? bundle.exercices[bundle.exercices.length - 1]?.id;
      const ex = bundle.exercices.find((x) => x.id === exId) ?? bundle.exercices[bundle.exercices.length - 1];
      if (!ex) return res.status(400).json({ error: 'Exercice introuvable.' });

      const format = (req.query.format as string | undefined) || 'pdf';
      const exportType = req.params.type;

      if (exportType === 'fec') {
        const txt = genererFec(bundle.ecritures, bundle.lignes, bundle.comptes, bundle.journaux, ex);
        res.setHeader('Content-Type', 'text/tab-separated-values; charset=utf-8');
        res.setHeader('Content-Disposition', `attachment; filename="${nomFichierEntite(bundle.dossier.nom, `FEC-${ex.debut.slice(0, 4)}`, 'txt')}"`);
        return res.send('\uFEFF' + txt);
      }

      const inclureBrouillons = req.query.inclureBrouillons === '1' || req.query.inclureBrouillons === 'true';

      if (exportType === 'ebilan') {
        if (bundle.dossier.referentiel !== 'syscohada' || bundle.dossier.regime !== 'normal') {
          return res.status(400).json({ error: 'La liasse e-bilan disponible correspond au Système normal SYSCOHADA. Ce dossier utilise un autre référentiel ou régime.' });
        }
        const idx = bundle.exercices.findIndex((x) => x.id === ex.id);
        const prev = idx > 0 ? bundle.exercices[idx - 1] : null;
        const etats = calculerEtatsFinanciers(bundle.dossier.regime, bundle.comptes, bundle.ecritures, bundle.lignes, ex.id, bundle.journaux, prev?.id, {
          referentiel: bundle.dossier.referentiel,
          deviseCode: bundle.dossier.deviseCode,
          immobilisations: bundle.immobilisations,
        });
        const fichier = await genererEBilan({ bundle, exercice: ex, etats });
        const nom = bundle.dossier.nom.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^A-Za-z0-9]+/g, '-').replace(/^-|-$/g, '');
        res.setHeader('Content-Type', 'application/vnd.ms-excel.sheet.macroEnabled.12');
        res.setHeader('Content-Disposition', `attachment; filename="${nomFichierEntite(bundle.dossier.nom, `liasse-${ex.fin.slice(0, 4)}`, 'xlsm')}"`);
        return res.send(fichier);
      }

      if (exportType === 'hypersoft') {
        const csv = genererExportHypersoftEcritures(bundle.ecritures, bundle.lignes, bundle.comptes, bundle.journaux, ex, { inclureBrouillons });
        res.setHeader('Content-Type', 'text/csv; charset=utf-8');
        res.setHeader('Content-Disposition', `attachment; filename="${nomFichierEntite(bundle.dossier.nom, `hypersoft-ecritures-${ex.debut.slice(0, 4)}`, 'csv')}"`);
        return res.send('\uFEFF' + csv);
      }

      if (exportType === 'hypersoft-balance') {
        const bal = calculerBalance(bundle.comptes, bundle.ecritures, bundle.lignes, ex.id, { journaux: bundle.journaux, inclureBrouillons });
        const csv = genererExportBalanceLogiciel('hypersoft', bal);
        res.setHeader('Content-Type', 'text/csv; charset=utf-8');
        res.setHeader('Content-Disposition', `attachment; filename="${nomFichierEntite(bundle.dossier.nom, `hypersoft-balance-${ex.debut.slice(0, 4)}`, 'csv')}"`);
        return res.send('\uFEFF' + csv);
      }

      if (exportType === 'perfecto') {
        const csv = genererExportPerfectoEcritures(bundle.ecritures, bundle.lignes, bundle.comptes, bundle.journaux, ex, { inclureBrouillons });
        res.setHeader('Content-Type', 'text/csv; charset=utf-8');
        res.setHeader('Content-Disposition', `attachment; filename="${nomFichierEntite(bundle.dossier.nom, `perfecto-ecritures-${ex.debut.slice(0, 4)}`, 'csv')}"`);
        return res.send('\uFEFF' + csv);
      }

      if (exportType === 'perfecto-balance') {
        const bal = calculerBalance(bundle.comptes, bundle.ecritures, bundle.lignes, ex.id, { journaux: bundle.journaux, inclureBrouillons });
        const csv = genererExportBalanceLogiciel('perfecto', bal);
        res.setHeader('Content-Type', 'text/csv; charset=utf-8');
        res.setHeader('Content-Disposition', `attachment; filename="${nomFichierEntite(bundle.dossier.nom, `perfecto-balance-${ex.debut.slice(0, 4)}`, 'csv')}"`);
        return res.send('\uFEFF' + csv);
      }

      if (exportType === 'sage') {
        const txt = genererExportSageEcritures(bundle.ecritures, bundle.lignes, bundle.comptes, bundle.journaux, ex, { inclureBrouillons });
        res.setHeader('Content-Type', 'text/tab-separated-values; charset=utf-8');
        res.setHeader('Content-Disposition', `attachment; filename="${nomFichierEntite(bundle.dossier.nom, `sage100-ecritures-${ex.debut.slice(0, 4)}`, 'txt')}"`);
        return res.send('\uFEFF' + txt);
      }

      if (format === 'csv') {
        const bal = calculerBalance(bundle.comptes, bundle.ecritures, bundle.lignes, ex.id, { journaux: bundle.journaux });
        if (exportType === 'balance') {
          const rows = [
            ['Compte', 'Libelle', 'OuvDebit', 'OuvCredit', 'MvtDebit', 'MvtCredit', 'SoldeDebiteur', 'SoldeCrediteur'].join(';'),
            ...bal.map((b) =>
              [b.numero, csvCell(b.libelle), b.ouvertureDebit, b.ouvertureCredit, b.mouvementDebit, b.mouvementCredit, b.soldeDebiteur, b.soldeCrediteur].join(';')
            ),
          ];
          res.setHeader('Content-Type', 'text/csv; charset=utf-8');
          res.setHeader('Content-Disposition', `attachment; filename="${nomFichierEntite(bundle.dossier.nom, `balance-${ex.debut.slice(0, 4)}`, 'csv')}"`);
          return res.send('\uFEFF' + rows.join('\n'));
        }
        if (exportType === 'principaux') {
          const princ = calculerBalancePrincipaux(bal);
          const rows = [
            ['Racine', 'NbComptes', 'TotalDebit', 'TotalCredit', 'SoldeDebiteur', 'SoldeCrediteur'].join(';'),
            ...princ.map((p) => [p.racine, p.nbComptes, p.totalDebit, p.totalCredit, p.soldeDebiteur, p.soldeCrediteur].join(';')),
          ];
          res.setHeader('Content-Type', 'text/csv; charset=utf-8');
          res.setHeader('Content-Disposition', `attachment; filename="${nomFichierEntite(bundle.dossier.nom, `balance-principaux-${ex.debut.slice(0, 4)}`, 'csv')}"`);
          return res.send('\uFEFF' + rows.join('\n'));
        }
        if (exportType === 'grand-livre') {
          const compteId = (req.query.compteId as string | undefined) || bundle.comptes[0]?.id;
          const mvts = calculerGrandLivre(compteId, bundle.ecritures, bundle.lignes, bundle.journaux, ex.id, {
            sections: bundle.sections,
            ventilations: bundle.ventilations,
          });
          const rows = [
            ['Date', 'Journal', 'Piece', 'Reference', 'Libelle', 'Debit', 'Credit', 'SoldeCumule', 'Lettrage'].join(';'),
            ...mvts.map((m) =>
              [m.datePiece, m.journalCode, m.numeroPiece ?? '', csvCell(m.reference), csvCell(m.libelleEcriture), m.debit, m.credit, m.soldeCumule, m.lettrageCode ?? ''].join(';')
            ),
          ];
          res.setHeader('Content-Type', 'text/csv; charset=utf-8');
          res.setHeader('Content-Disposition', `attachment; filename="${nomFichierEntite(bundle.dossier.nom, `grand-livre-${ex.debut.slice(0, 4)}`, 'csv')}"`);
          return res.send('\uFEFF' + rows.join('\n'));
        }
      }

      const validPdfTypes = ['balance', 'principaux', 'ecritures', 'grand-livre', 'etats', 'fiche'] as const;
      if (!validPdfTypes.includes(exportType as (typeof validPdfTypes)[number])) {
        return res.status(400).json({ error: `Type d'export inconnu : ${exportType}` });
      }

      const pdfBytes = await genererPdfDocument(
        req.params.id,
        exportType as (typeof validPdfTypes)[number],
        {
          exerciceId: ex.id,
          compteId: req.query.compteId as string | undefined,
          ecritureId: req.query.ecritureId as string | undefined,
        }
      );

      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader('Content-Disposition', `attachment; filename="${nomFichierEntite(bundle.dossier.nom, `${exportType}-${ex.debut.slice(0, 4)}`, 'pdf')}"`);
      res.send(Buffer.from(pdfBytes));
    } catch (err) {
      handleError(res, err, 500);
    }
  });

  // Proposition de compte à partir du libellé et de l'historique du dossier
  app.post('/api/dossiers/:id/comptes/proposer', requireAuth, requireDossierAccess('write'), (req, res) => {
    try {
      const bundle = getDossierBundle(req.params.id);
      if (!bundle) return res.status(404).json({ error: 'Dossier introuvable.' });
      const propositions = suggererComptesParRegles(String(req.body.libelle || ''), bundle.comptes, bundle.ecritures, bundle.lignes);
      res.json({ propositions });
    } catch (err) {
      handleError(res, err);
    }
  });

  // Consolidation multi-dossiers (scopée aux dossiers accessibles par l'utilisateur)
  app.post('/api/consolidation', requireAuth, (req: AuthenticatedRequest, res) => {
    try {
      const requested = Array.isArray(req.body.sources) ? req.body.sources : [];
      const authorized = requested.filter(
        (s: { dossierId?: string }) => s.dossierId && getUserRoleForDossier(req.authUser!, s.dossierId) !== null
      );
      const result = calculerConsolidation(authorized);
      res.json(result);
    } catch (err) {
      handleError(res, err);
    }
  });

  // Vite dev middleware or static dist
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexHtml = path.join(distDir, 'index.html');
      if (fs.existsSync(indexHtml)) {
        res.sendFile(indexHtml);
      } else {
        res.status(404).send('Build introuvable.');
      }
    });
  }

  for (const sig of ['SIGTERM', 'SIGINT'] as const) {
    process.on(sig, () => {
      void arreterBase().finally(() => process.exit(0));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`COMPTA+ server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
