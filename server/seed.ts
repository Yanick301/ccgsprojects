import { instancierPlanPourDossier } from './plans';
import type {
  AuditEvent,
  BillingState,
  BudgetLigne,
  Compte,
  CompteTresorerie,
  Dossier,
  Ecriture,
  Exercice,
  Financement,
  Immobilisation,
  Journal,
  LigneEcriture,
  LigneReleve,
  MembreAcces,
  PieceJointe,
  Projet,
  Section,
  UtilisateurCompte,
  Ventilation,
} from '../src/lib/types';

export interface StoredUtilisateur extends UtilisateurCompte {
  passwordHash: string | null;
}

export interface PasswordResetEntry {
  id: string;
  userId: string;
  email: string;
  codeHash: string;
  expiresAt: string;
  usedAt: string | null;
}

export interface DatabaseState {
  utilisateurs: StoredUtilisateur[];
  passwordResets?: PasswordResetEntry[];
  billingByOwner?: Record<string, BillingState>;
  dossiers: Dossier[];
  exercices: Exercice[];
  comptes: Compte[];
  journaux: Journal[];
  ecritures: Ecriture[];
  lignes: LigneEcriture[];
  pieces: PieceJointe[];
  immobilisations: Immobilisation[];
  projets: Projet[];
  financements: Financement[];
  sections: Section[];
  ventilations: Ventilation[];
  budgets: BudgetLigne[];
  comptesTresorerie: CompteTresorerie[];
  lignesReleve: LigneReleve[];
  membres: MembreAcces[];
  audit: AuditEvent[];
  compteursPieces: Record<string, number>; // key: `${exerciceId}:${journalId}`
}

export function creerJournauxParDefaut(dossierId: string): Journal[] {
  return [
    { id: `${dossierId}-j-AC`, dossierId, code: 'AC', libelle: 'Achats', type: 'achats', actif: true },
    { id: `${dossierId}-j-VT`, dossierId, code: 'VT', libelle: 'Ventes', type: 'ventes', actif: true },
    { id: `${dossierId}-j-BQ`, dossierId, code: 'BQ', libelle: 'Banque', type: 'banque', actif: true },
    { id: `${dossierId}-j-CA`, dossierId, code: 'CA', libelle: 'Caisse', type: 'caisse', actif: true },
    { id: `${dossierId}-j-OD`, dossierId, code: 'OD', libelle: 'Opérations diverses', type: 'od', actif: true },
    { id: `${dossierId}-j-AN`, dossierId, code: 'AN', libelle: 'À-nouveaux', type: 'a_nouveaux', actif: true },
  ];
}
