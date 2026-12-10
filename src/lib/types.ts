export type Referentiel = 'syscohada' | 'syscebnl';
export type RegimeFiscal = 'normal' | 'allege' | 'smt';
export type TypeDossier = 'entreprise' | 'association' | 'projet';
export type TypeComptabiliteChoice = 'syscebnl-asso' | 'syscebnl-projet' | 'syscohada';
export type ProfilConnexion = 'admin' | 'collab' | 'inspection';
export type StatutExercice = 'ouvert' | 'clos';
export type StatutEcriture = 'brouillon' | 'soumise' | 'validee';
export type TypeJournal = 'achats' | 'ventes' | 'banque' | 'caisse' | 'od' | 'a_nouveaux';
export type ModeBudget = 'aucun' | 'conventionnel' | 'flexible';
export type RoleMembre = 'admin' | 'valideur' | 'saisie' | 'lecture' | 'inspection';
export type OrigineEcriture = 'manuelle' | 'import' | 'amortissement' | 'cloture';

export interface UserPreferences {
  alertTva: boolean;
  alertBrouillons: boolean;
  alertCloture: boolean;
}

export interface UtilisateurCompte {
  id: string;
  email: string;
  nom: string;
  structureNom: string;
  profil: ProfilConnexion;
  roleDefaut: RoleMembre;
  actif: boolean;
  expireLe: string | null;
  ownerAdminId: string | null;
  preferences?: UserPreferences;
  /** Version des CGU acceptées et date d'acceptation (ex. « 2026-12@2026-12-10T… »). */
  cguAcceptees?: string;
  createdAt: string;
}

export interface BillingInvoice {
  id: string;
  reference: string;
  date: string;
  formule: string;
  cadence: 'mensuel' | 'annuel';
  montantFcfa: number;
  statut: 'reglee' | 'en_attente';
}

export interface BillingState {
  ownerUserId: string;
  planId: 'essentiel' | 'cabinet' | 'multi-entites';
  cadence: 'mensuel' | 'annuel';
  titulaire: string;
  emailFacturation: string;
  referencePaiement: string;
  storageUsedMb: number;
  storageLimitGb: number;
  invoices: BillingInvoice[];
  updatedAt: string;
}

export interface SubAccountSummary extends UtilisateurCompte {
  dossierIds: string[];
}

/** Renseignements de la fiche d'identification (fiche R1) de la liasse. */
export interface IdentiteEntite {
  sigle?: string;
  adresse?: string;
  bp?: string;
  ville?: string;
  telephone?: string;
  email?: string;
  greffe?: string;
  rccm?: string;
  repertoireEntites?: string;
  caisseSociale?: string;
  codeImportateur?: string;
  codeActivite?: string;
  activite?: string;
  contactNom?: string;
  contactAdresse?: string;
  contactTelephone?: string;
  contactEmail?: string;
  contactQualite?: string;
  dirigeantNom?: string;
  dirigeantNationalite?: string;
  dirigeantQualite?: string;
  dirigeantIfu?: string;
  dirigeantAdresse?: string;
  signataireNom?: string;
  signataireQualite?: string;
  dateSignature?: string; // YYYY-MM-DD
  approuveAG?: boolean;
  centreImpots?: string;
}

export interface Dossier {
  id: string;
  nom: string;
  type: TypeDossier;
  referentiel: Referentiel;
  regime: RegimeFiscal;
  pays: string;
  deviseCode: string;
  deviseDecimales: number;
  nif?: string;
  identite?: IdentiteEntite;
  modeBudget: ModeBudget;
  intangibiliteApresValidation: boolean;
  ownerUserId?: string;
  createdAt: string;
}

export interface Exercice {
  id: string;
  dossierId: string;
  libelle: string;
  debut: string; // YYYY-MM-DD
  fin: string; // YYYY-MM-DD
  statut: StatutExercice;
  reportsVerrouillesLe: string | null;
  clotureLe: string | null;
}

export interface Compte {
  id: string;
  dossierId: string;
  numero: string;
  libelle: string;
  classe: number; // 1..9
  sensNormal: 'debiteur' | 'crediteur';
  lettrable: boolean;
  personnalise: boolean;
  actif: boolean;
}

export interface Journal {
  id: string;
  dossierId: string;
  code: string;
  libelle: string;
  type: TypeJournal;
  actif: boolean;
}

export interface Ecriture {
  id: string;
  dossierId: string;
  exerciceId: string;
  journalId: string;
  numero: number | null;
  datePiece: string; // YYYY-MM-DD
  libelle: string;
  reference: string | null;
  statut: StatutEcriture;
  origine: OrigineEcriture;
  creePar: string;
  validePar: string | null;
  valideLe: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface LigneEcriture {
  id: string;
  dossierId: string;
  ecritureId: string;
  compteId: string;
  tiersNom: string | null;
  libelle: string | null;
  debit: number; // integer in minor/XOF units
  credit: number;
  lettrageCode: string | null;
  lettrageDate: string | null;
  pointee: boolean;
  pointeeLe: string | null;
  echeance: string | null;
}

export interface PieceJointe {
  id: string;
  dossierId: string;
  ecritureId: string;
  nomFichier: string;
  typeMime: string;
  tailleOctets: number;
  contenuBase64?: string;
  creePar: string;
  createdAt: string;
}

export interface Immobilisation {
  id: string;
  dossierId: string;
  categorie: string;
  designation: string;
  dateAcquisition: string;
  valeurOrigine: number;
  valeurResiduelle: number;
  dureeAnnees: number;
  mode: 'lineaire' | 'degressif';
  coeffDegressif: number;
  compteImmoId: string;
  compteAmortId: string;
  compteDotationId: string;
  statut: 'en_cours' | 'totalement_amortie' | 'cedee';
  dateCession?: string | null;
  prixCession?: number | null;
}

export interface Projet {
  id: string;
  dossierId: string;
  code: string;
  nom: string;
  bailleur: string;
  debut: string;
  fin: string;
  statut: 'actif' | 'clos';
}

export interface Financement {
  id: string;
  dossierId: string;
  projetId: string;
  bailleur: string;
  reference: string;
  montantAccorde: number;
}

export interface Section {
  id: string;
  dossierId: string;
  projetId: string | null;
  code: string;
  libelle: string;
}

export interface Ventilation {
  id: string;
  dossierId: string;
  ligneId: string;
  sectionId: string;
  montant: number;
}

export interface BudgetLigne {
  id: string;
  dossierId: string;
  exerciceId: string;
  projetId: string | null;
  compteId: string;
  montant: number;
}

export interface CompteTresorerie {
  id: string;
  dossierId: string;
  compteId: string;
  journalId: string;
  type: 'banque' | 'caisse';
  nom: string;
  referenceIban: string;
}

export interface LigneReleve {
  id: string;
  dossierId: string;
  compteTresorerieId: string;
  dateOperation: string;
  libelle: string;
  montant: number; // positive = encaissement, negative = décaissement
  empreinte: string;
  rapprocheeLigneId: string | null;
}

export interface MembreAcces {
  id: string;
  dossierId: string;
  email: string;
  nom: string;
  role: RoleMembre;
  expireLe: string | null;
  createdAt: string;
}

export interface AuditEvent {
  id: string;
  dossierId: string;
  utilisateur: string;
  action: string;
  objet: string;
  detail: string;
  date: string;
}

export interface BalanceLigne {
  compteId: string;
  numero: string;
  libelle: string;
  classe: number;
  lettrable: boolean;
  ouvertureDebit: number;
  ouvertureCredit: number;
  mouvementDebit: number;
  mouvementCredit: number;
  totalDebit: number;
  totalCredit: number;
  soldeDebiteur: number;
  soldeCrediteur: number;
}

export interface GrandLivreMouvement {
  ligneId: string;
  ecritureId: string;
  datePiece: string;
  journalCode: string;
  numeroPiece: number | null;
  reference: string | null;
  libelleEcriture: string;
  libelleLigne: string | null;
  tiersNom: string | null;
  debit: number;
  credit: number;
  soldeCumule: number;
  lettrageCode: string | null;
  pointee: boolean;
  statut: StatutEcriture;
  domaines?: string[];
  compteNumero?: string;
  compteLibelle?: string;
  contrepartie?: string;
}

export interface LigneAmortissement {
  annee: number;
  exerciceLabel: string;
  base: number;
  tauxPourcent: number;
  dotation: number;
  cumul: number;
  vnc: number;
}

export interface PosteEtat {
  ref: string;
  libelle: string;
  section?: string;
  isHeader?: boolean;
  isSubtotal?: boolean;
  isTotal?: boolean;
  brut?: number;
  amortProv?: number;
  net: number;
  netPrecedent?: number;
}

export interface LigneSig {
  ref: string;
  libelle: string;
  section?: string;
  isSubtotal?: boolean;
  signe?: '+' | '−' | '=';
  net: number;
  netPrecedent?: number;
}

export interface LigneTft {
  ref: string;
  libelle: string;
  section?: string;
  isSubtotal?: boolean;
  isTotal?: boolean;
  net: number;
}

export interface LigneEmploiRessource {
  ref: string;
  libelle: string;
  section?: string;
  isSubtotal?: boolean;
  isTotal?: boolean;
  net: number;
  netPrecedent?: number;
}

export interface SyscebnlEtats {
  emploisRessources: LigneEmploiRessource[];
  totalRessources: number;
  totalImmos: number;
  totalFonctionnement: number;
  totalEmplois: number;
  excedentEmplois: number;
  fondsDebut: number;
  encaisseNette: number;
  fondsFin: number;
  controleEquilibre: boolean;
  contributionsVolontaires: {
    emplois: Array<{ numero: string; libelle: string; montant: number }>;
    ressources: Array<{ numero: string; libelle: string; montant: number }>;
    totalEmplois: number;
    totalRessources: number;
    equilibre: boolean;
  };
  fondsAffectesEtReportes: Array<{ numero: string; libelle: string; montant: number }>;
}

export interface NotesAnnexes {
  note1Methodes: {
    referentiel: string;
    regime: string;
    devise: string;
    principes: string[];
  };
  note2Immobilisations: Array<{
    compteNumero: string;
    libelle: string;
    brut: number;
    amortissements: number;
    net: number;
  }>;
  note3CreancesDettes: {
    creancesClients: number;
    autresCreances: number;
    dettesFournisseurs: number;
    dettesFiscalesSociales: number;
    empruntsDettesFinancieres: number;
  };
  note4Tresorerie: Array<{
    numero: string;
    libelle: string;
    solde: number;
  }>;
  note5HaoCessions: Array<{
    designation: string;
    dateCession: string;
    valeurOrigine: number;
    prixCession: number;
  }>;
  note6Syscebnl?: {
    fondsAffectesTotal: number;
    cvnTotal: number;
  };
}

export interface DeclarationTva {
  tvaCollectee: number;
  tvaDeductible: number;
  creditAnterieur: number;
  soldeNet: number;
  tvaAPayer: number;
  creditAReporter: number;
  chiffreAffairesEstime: number;
  detailsCollectee: Array<{ compteId: string; numero: string; libelle: string; montant: number }>;
  detailsDeductible: Array<{ compteId: string; numero: string; libelle: string; montant: number }>;
}

export interface BalanceAgeeLigne {
  tiersNom: string;
  compteNumero: string;
  nonEchu: number;
  j0_30: number;
  j31_60: number;
  j61_90: number;
  plus90: number;
  total: number;
}

export interface BalanceAgeeResult {
  dateReference: string;
  clients: BalanceAgeeLigne[];
  fournisseurs: BalanceAgeeLigne[];
  totauxClients: Omit<BalanceAgeeLigne, 'tiersNom' | 'compteNumero'>;
  totauxFournisseurs: Omit<BalanceAgeeLigne, 'tiersNom' | 'compteNumero'>;
}

export interface EtatsFinanciers {
  referentiel: Referentiel;
  regime: RegimeFiscal;
  bilanActif: PosteEtat[];
  bilanPassif: PosteEtat[];
  resultatCharges: PosteEtat[];
  resultatProduits: PosteEtat[];
  resultatSig: LigneSig[];
  tftLignes: LigneTft[];
  syscebnl?: SyscebnlEtats;
  notesAnnexes: NotesAnnexes;
  totalActifBrut: number;
  totalActifAmort: number;
  totalActifNet: number;
  totalPassif: number;
  totalCharges: number;
  totalProduits: number;
  resultatNet: number;
  equilibreBilan: boolean;
  flux: {
    cafg: number;
    resultatNet: number;
    dotationsAmortissements: number;
    variationBfr: number;
    fluxExploitation: number;
    acquisitionsImmos: number;
    cessionsImmos: number;
    fluxInvestissement: number;
    variationCapitauxEmprunts: number;
    fluxFinancement: number;
    variationTresorerie: number;
    tresorerieOuverture: number;
    tresorerieCloture: number;
    tresorerieReelleCloture: number;
  };
}

export interface ControleAnomalie {
  id: string;
  type: 'doublon' | 'sans_reference' | 'solde_anormal' | 'montant_atypique';
  severite: 'haute' | 'moyenne' | 'info';
  titre: string;
  description: string;
  ecritureId?: string;
  compteNumero?: string;
}

export interface DashboardStats {
  resultatProvisoire: number;
  produitsTotal: number;
  chargesTotal: number;
  tresorerie: number;
  creancesClients: number;
  dettesFournisseurs: number;
  ecrituresValideesCount: number;
  brouillonsCount: number;
  mensuel: Array<{
    mois: number; // 0..11
    label: string;
    produits: number;
    charges: number;
  }>;
}
