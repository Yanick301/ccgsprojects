import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  createPgliteClient, setClientForTests, initStore, flushNow, resetPersistedForTests,
} from './store';
import {
  chargerBase, getDb, registerAdminAccount, creerOuMettreAJourEcriture, validerEcriture, creerImmobilisation,
  creerProjet, creerSection, creerFinancement, enregistrerLigneBudget, createSubAccount, ajouterMembre,
  getBillingSummary, requestPasswordReset, confirmPasswordReset, ajouterPieceJointe, creerCompteTresorerie,
  supprimerBrouillon, executerEnTantQue, findUserById, loginWithCredentials,
} from './db';
import { rendreMail, setTransportForTests, envoyerMail, traiterFileMail } from './mail';

const norm = (v: any): any => {
  if (Array.isArray(v)) return v.map(norm);
  if (v && typeof v === 'object') {
    const o: any = {};
    for (const k of Object.keys(v).sort()) if (k !== 'preferences' && v[k] !== null && v[k] !== undefined) o[k] = norm(v[k]);
    return o;
  }
  return v;
};
const byId = (a: any[]) => [...a].sort((x, y) => String(x.id).localeCompare(String(y.id)));

test('Postgres : écriture puis rechargement identique, mails en file', async () => {
  const sql = await createPgliteClient();
  for (const f of ['schema.sql', 'mail.sql']) await sql.exec(fs.readFileSync(path.resolve('supabase', f), 'utf-8'));
  setClientForTests(sql);
  await chargerBase();

  const reg = registerAdminAccount({
    nom: 'Awa Koné', structureNom: 'Cabinet Koné', email: 'Awa@Kone.test', password: 'Motdepasse#2026',
    typeComptabilite: 'syscohada', pays: 'BJ', acceptCgu: true,
  });
  const dossierId = reg.dossier.id;
  const ex = reg.exercice;
  const db = getDb();
  const cpt = (n: string) => db.comptes.find((c) => c.dossierId === dossierId && c.numero === n)!;
  const jAC = db.journaux.find((j) => j.dossierId === dossierId && j.code === 'AC')!;
  const jBQ = db.journaux.find((j) => j.dossierId === dossierId && j.code === 'BQ')!;

  await executerEnTantQue('awa@kone.test', async () => {
    const e1 = creerOuMettreAJourEcriture({
      dossierId, exerciceId: ex.id, journalId: jAC.id, datePiece: ex.debut, libelle: 'Achat marchandises', reference: 'F-1',
      lignes: [
        { compteId: cpt('601').id, debit: 118000, credit: 0 },
        { compteId: cpt('401').id, tiersNom: 'Fournisseur A', debit: 0, credit: 118000, echeance: ex.fin },
      ],
    });
    validerEcriture(e1.id);
    const e2 = creerOuMettreAJourEcriture({
      dossierId, exerciceId: ex.id, journalId: jBQ.id, datePiece: ex.debut, libelle: 'Brouillon à supprimer', reference: null,
      lignes: [
        { compteId: cpt('521').id, debit: 5000, credit: 0 },
        { compteId: cpt('571').id, debit: 0, credit: 5000 },
      ],
    });
    supprimerBrouillon(e2.id);
    ajouterPieceJointe({ dossierId, ecritureId: e1.id, nomFichier: 'facture.pdf', typeMime: 'application/pdf', tailleOctets: 4, contenuBase64: 'dGVzdA==' } as any);
  });

  creerImmobilisation({
    dossierId, categorie: 'Matériel', designation: 'Ordinateur', dateAcquisition: ex.debut, valeurOrigine: 600000,
    dureeAnnees: 3, mode: 'lineaire', compteImmoId: cpt('244').id, compteAmortId: cpt('2844').id, compteDotationId: cpt('681').id,
  } as any);
  const pj = creerProjet({ dossierId, code: 'P1', nom: 'Projet un', bailleur: 'UE', debut: ex.debut, fin: ex.fin });
  const sec = creerSection({ dossierId, projetId: pj.id, code: 'S1', libelle: 'Section' });
  creerFinancement({ dossierId, projetId: pj.id, bailleur: 'UE', reference: 'R1', montantAccorde: 1000000 });
  enregistrerLigneBudget({ dossierId, exerciceId: ex.id, projetId: pj.id, compteId: cpt('601').id, montant: 200000 });
  creerCompteTresorerie({ dossierId, compteId: cpt('521').id, journalId: jBQ.id, type: 'banque', nom: 'Banque', referenceIban: 'BJ00' });
  void sec;
  const admin = findUserById(reg.user.id)!;
  createSubAccount(admin, { email: 'val@kone.test', nom: 'Val', password: 'Valideur#2026', role: 'valideur', dossierIds: [dossierId], expireLe: null } as any);
  ajouterMembre(dossierId, 'ins@kone.test', 'Inspecteur', 'inspection', '2027-12-31');
  getBillingSummary(admin);

  const rst = requestPasswordReset('awa@kone.test');
  assert.ok(rst.code && rst.code.length === 6);
  confirmPasswordReset({ email: 'awa@kone.test', code: rst.code!, newPassword: 'NouveauMdp#2026' });
  assert.equal(loginWithCredentials({ email: 'awa@kone.test', password: 'NouveauMdp#2026' }).email, 'awa@kone.test');
  assert.equal(requestPasswordReset('inconnu@x.test').code, null);

  await flushNow(() => getDb());
  const avant = JSON.parse(JSON.stringify(getDb()));

  // Rechargement depuis la base
  resetPersistedForTests();
  const apres: any = await initStore();
  for (const k of Object.keys(avant)) {
    if (k === 'compteursPieces' || k === 'passwordResets') continue;
    const a = Array.isArray(avant[k]) ? byId(avant[k]) : avant[k];
    const b = Array.isArray(apres[k]) ? byId(apres[k]) : apres[k];
    assert.deepEqual(norm(b), norm(a), `Collection ${k} différente après rechargement`);
  }
  assert.ok(apres.audit.length >= 5, 'piste d’audit conservée');
  assert.ok(apres.audit.some((a: any) => a.utilisateur === 'awa@kone.test'), "l'audit porte l'utilisateur réel");

  // Suppression propagée
  assert.equal(apres.ecritures.length, 1);

  // Mails
  const mails: any[] = [];
  setTransportForTests({ sendMail: async (m: any) => { mails.push(m); return {}; } } as any);
  await envoyerMail('awa@kone.test', 'code_reinitialisation', { code: '123456' });
  assert.equal(mails.length, 1);
  assert.match(mails[0].html, /123456/);
  const st = await sql.query(`SELECT statut FROM public.mail_outbox`);
  assert.ok(st.rows.some((r) => r.statut === 'envoye'));
  assert.ok(rendreMail('bienvenue', { nom: 'A<b>', structure: 'S', email: 'e@x.y' }).html.includes('A&lt;b&gt;'), 'HTML échappé');
  assert.equal(await traiterFileMail(), 0);
  setTransportForTests(null);
  await sql.close();
  setClientForTests(null);
});
