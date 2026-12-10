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
  ProfilConnexion,
  Projet,
  Referentiel,
  RegimeFiscal,
  RoleMembre,
  Section,
  SubAccountSummary,
  TypeComptabiliteChoice,
  TypeDossier,
  TypeJournal,
  UserPreferences,
  UtilisateurCompte,
  Ventilation,
} from './lib/types';

export interface DossierSummary extends Dossier {
  roleUtilisateur?: RoleMembre | null;
  exerciceCourant: Exercice | null;
  comptesCount: number;
  ecrituresCount: number;
}

export interface DossierBundle {
  dossier: Dossier;
  roleUtilisateur?: RoleMembre;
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
}

const TOKEN_STORAGE_KEY = 'comptaplus_session_token';

let authToken: string | null = (() => {
  try {
    return typeof sessionStorage !== 'undefined' ? sessionStorage.getItem(TOKEN_STORAGE_KEY) : null;
  } catch {
    return null;
  }
})();

export function setAuthToken(token: string | null) {
  authToken = token;
  try {
    if (typeof sessionStorage !== 'undefined') {
      if (token) sessionStorage.setItem(TOKEN_STORAGE_KEY, token);
      else sessionStorage.removeItem(TOKEN_STORAGE_KEY);
    }
  } catch {
    // ignore
  }
}

export function getAuthToken(): string | null {
  return authToken;
}

async function request<T>(url: string, options?: RequestInit): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...((options?.headers as Record<string, string>) || {}),
  };
  if (authToken) {
    headers.Authorization = `Bearer ${authToken}`;
  }
  const res = await fetch(url, {
    ...options,
    headers,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error((data as { error?: string }).error || `Erreur HTTP ${res.status}`);
  }
  return data as T;
}

export const api = {
  register: (payload: {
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
  }) =>
    request<{ token: string; user: UtilisateurCompte; dossier: Dossier; exercice: Exercice }>(
      '/api/auth/register',
      { method: 'POST', body: JSON.stringify(payload) }
    ),

  login: (payload: { email: string; password: string; profil?: ProfilConnexion }) =>
    request<{ token: string; user: UtilisateurCompte }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  getMe: () => request<{ user: UtilisateurCompte }>('/api/auth/me'),

  updateProfile: (patch: { nom?: string; structureNom?: string; preferences?: Partial<UserPreferences> }) =>
    request<{ user: UtilisateurCompte }>('/api/auth/me', {
      method: 'PATCH',
      body: JSON.stringify(patch),
    }),

  forgotPassword: (email: string) =>
    request<{ sent: boolean; expiresAt: string }>('/api/auth/forgot', {
      method: 'POST',
      body: JSON.stringify({ email }),
    }),

  resetPassword: (payload: { email: string; code: string; newPassword: string }) =>
    request<{ token: string; user: UtilisateurCompte }>('/api/auth/reset', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  getBilling: () => request<{ billing: BillingState }>('/api/billing'),

  updateBilling: (patch: {
    planId?: BillingState['planId'];
    cadence?: BillingState['cadence'];
    titulaire?: string;
    emailFacturation?: string;
    referencePaiement?: string;
    genererQuittance?: boolean;
  }) =>
    request<{ billing: BillingState }>('/api/billing', {
      method: 'PUT',
      body: JSON.stringify(patch),
    }),

  logout: () => request<{ ok: boolean }>('/api/auth/logout', { method: 'POST' }),

  listSubAccounts: () => request<{ subaccounts: SubAccountSummary[] }>('/api/subaccounts'),

  createSubAccount: (payload: {
    nom: string;
    email: string;
    password: string;
    role: RoleMembre;
    expireLe?: string | null;
    dossierIds?: string[];
  }) =>
    request<{ subaccount: SubAccountSummary }>('/api/subaccounts', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updateSubAccount: (
    id: string,
    patch: {
      actif?: boolean;
      role?: RoleMembre;
      expireLe?: string | null;
      password?: string;
      dossierIds?: string[];
    }
  ) =>
    request<{ subaccount: SubAccountSummary }>(`/api/subaccounts/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(patch),
    }),

  deleteSubAccount: (id: string) =>
    request<{ ok: boolean }>(`/api/subaccounts/${id}`, { method: 'DELETE' }),

  downloadFile: async (url: string, fallbackName = 'export') => {
    const headers: Record<string, string> = {};
    if (authToken) headers.Authorization = `Bearer ${authToken}`;
    const res = await fetch(url, { headers });
    if (!res.ok) {
      const errData = await res.json().catch(() => ({}));
      throw new Error((errData as { error?: string }).error || `Échec téléchargement (${res.status})`);
    }
    const blob = await res.blob();
    const disp = res.headers.get('Content-Disposition') || '';
    const match = disp.match(/filename="?([^";]+)"?/i);
    const filename = match ? decodeURIComponent(match[1]) : fallbackName;
    const blobUrl = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = blobUrl;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(blobUrl), 2000);
  },

  listDossiers: () => request<{ dossiers: DossierSummary[] }>('/api/dossiers'),

  createDossier: (payload: {
    nom: string;
    type: TypeDossier;
    referentiel: Referentiel;
    regime: RegimeFiscal;
    pays: string;
    debut: string;
    fin: string;
    nif?: string;
    utilisateur?: string;
  }) => request<{ dossier: Dossier; exercice: Exercice; comptesCount: number }>('/api/dossiers', {
    method: 'POST',
    body: JSON.stringify(payload),
  }),

  getDossier: (id: string) => request<DossierBundle>(`/api/dossiers/${id}`),

  updateDossier: (
    id: string,
    patch: Partial<Pick<Dossier, 'nom' | 'nif' | 'deviseCode' | 'regime' | 'modeBudget' | 'intangibiliteApresValidation' | 'identite'>>
  ) =>
    request<{ dossier: Dossier }>(`/api/dossiers/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(patch),
    }),

  saveEcriture: (
    dossierId: string,
    payload: {
      ecritureId?: string;
      exerciceId: string;
      journalId: string;
      datePiece: string;
      libelle: string;
      reference: string | null;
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
    }
  ) => {
    const url = payload.ecritureId
      ? `/api/dossiers/${dossierId}/ecritures/${payload.ecritureId}`
      : `/api/dossiers/${dossierId}/ecritures`;
    return request<{ ecriture: Ecriture }>(url, {
      method: payload.ecritureId ? 'PUT' : 'POST',
      body: JSON.stringify(payload),
    });
  },

  soumettreEcriture: (dossierId: string, ecritureId: string, utilisateur?: string) =>
    request<{ ecriture: Ecriture }>(`/api/dossiers/${dossierId}/ecritures/${ecritureId}/soumettre`, {
      method: 'POST',
      body: JSON.stringify({ utilisateur }),
    }),

  validerEcriture: (dossierId: string, ecritureId: string, utilisateur?: string) =>
    request<{ ecriture: Ecriture }>(`/api/dossiers/${dossierId}/ecritures/${ecritureId}/valider`, {
      method: 'POST',
      body: JSON.stringify({ utilisateur }),
    }),

  dupliquerEcriture: (dossierId: string, ecritureId: string, utilisateur?: string) =>
    request<{ ecriture: Ecriture }>(`/api/dossiers/${dossierId}/ecritures/${ecritureId}/dupliquer`, {
      method: 'POST',
      body: JSON.stringify({ utilisateur }),
    }),

  extournerEcriture: (dossierId: string, ecritureId: string, dateExtourne?: string, utilisateur?: string) =>
    request<{ ecriture: Ecriture }>(`/api/dossiers/${dossierId}/ecritures/${ecritureId}/extourner`, {
      method: 'POST',
      body: JSON.stringify({ dateExtourne, utilisateur }),
    }),

  supprimerBrouillon: (dossierId: string, ecritureId: string) =>
    request<{ ok: boolean }>(`/api/dossiers/${dossierId}/ecritures/${ecritureId}`, { method: 'DELETE' }),

  importerEcritures: (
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
  ) =>
    request<{ importees: number; comptesCrees: number }>(`/api/dossiers/${dossierId}/imports/ecritures`, {
      method: 'POST',
      body: JSON.stringify({ exerciceId, entries, options }),
    }),

  createCompte: (dossierId: string, payload: { numero: string; libelle: string; lettrable?: boolean }) =>
    request<{ compte: Compte }>(`/api/dossiers/${dossierId}/comptes`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updateCompte: (dossierId: string, compteId: string, patch: { libelle?: string; actif?: boolean; lettrable?: boolean }) =>
    request<{ compte: Compte }>(`/api/dossiers/${dossierId}/comptes/${compteId}`, {
      method: 'PATCH',
      body: JSON.stringify(patch),
    }),

  renumeroterCompte: (dossierId: string, compteId: string, nouveauNumero: string) =>
    request<{ compte: Compte }>(`/api/dossiers/${dossierId}/comptes/${compteId}/renumeroter`, {
      method: 'POST',
      body: JSON.stringify({ nouveauNumero }),
    }),

  importPlan: (dossierId: string, rows: Array<{ numero: string; libelle: string; lettrable?: boolean }>) =>
    request<{ ajoutes: number; ignores: number }>(`/api/dossiers/${dossierId}/imports/plan`, {
      method: 'POST',
      body: JSON.stringify({ rows }),
    }),

  createJournal: (dossierId: string, payload: { code: string; libelle: string; type: TypeJournal }) =>
    request<{ journal: Journal }>(`/api/dossiers/${dossierId}/journaux`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updateJournal: (dossierId: string, journalId: string, patch: { libelle?: string; actif?: boolean }) =>
    request<{ journal: Journal }>(`/api/dossiers/${dossierId}/journaux/${journalId}`, {
      method: 'PATCH',
      body: JSON.stringify(patch),
    }),

  lettrer: (dossierId: string, compteId: string, ligneIds: string[]) =>
    request<{ code: string }>(`/api/dossiers/${dossierId}/lettrages`, {
      method: 'POST',
      body: JSON.stringify({ compteId, ligneIds }),
    }),

  delettrer: (dossierId: string, compteId: string, code: string) =>
    request<{ ok: boolean }>(`/api/dossiers/${dossierId}/lettrages`, {
      method: 'DELETE',
      body: JSON.stringify({ compteId, code }),
    }),

  pointerLigne: (dossierId: string, ligneId: string, pointee: boolean) =>
    request<{ ligne: LigneEcriture }>(`/api/dossiers/${dossierId}/lignes/${ligneId}/pointer`, {
      method: 'POST',
      body: JSON.stringify({ pointee }),
    }),

  createTresorerie: (
    dossierId: string,
    payload: { compteId: string; journalId: string; type: 'banque' | 'caisse'; nom: string; referenceIban: string }
  ) =>
    request<{ compteTresorerie: CompteTresorerie }>(`/api/dossiers/${dossierId}/tresorerie`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  importReleve: (
    dossierId: string,
    compteTresorerieId: string,
    lignes: Array<{ dateOperation: string; libelle: string; montant: number }>
  ) =>
    request<{ ajoutes: number; doublons: number }>(`/api/dossiers/${dossierId}/tresorerie/${compteTresorerieId}/releves`, {
      method: 'POST',
      body: JSON.stringify({ lignes }),
    }),

  rapprocher: (dossierId: string, releveId: string, ligneId: string) =>
    request<{ ligneReleve: LigneReleve }>(`/api/dossiers/${dossierId}/rapprochements`, {
      method: 'POST',
      body: JSON.stringify({ releveId, ligneId }),
    }),

  annulerRapprochement: (dossierId: string, releveId: string) =>
    request<{ ligneReleve: LigneReleve }>(`/api/dossiers/${dossierId}/rapprochements/${releveId}`, {
      method: 'DELETE',
    }),

  createImmo: (
    dossierId: string,
    payload: {
      categorie: string;
      designation: string;
      dateAcquisition: string;
      valeurOrigine: number;
      valeurResiduelle?: number;
      dureeAnnees: number;
      mode: 'lineaire' | 'degressif';
      compteImmoId: string;
    }
  ) =>
    request<{ immobilisation: Immobilisation }>(`/api/dossiers/${dossierId}/immobilisations`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  cederImmo: (
    dossierId: string,
    immoId: string,
    payload: {
      dateCession: string;
      prixCession: number;
      exerciceId?: string;
      tauxTva?: number;
      compteReglementId?: string;
      complementDotation?: number;
      genererEcriture?: boolean;
      valider?: boolean;
    }
  ) =>
    request<{ immobilisation: Immobilisation; ecriture?: Ecriture }>(`/api/dossiers/${dossierId}/immobilisations/${immoId}/ceder`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  genererDotations: (dossierId: string, exerciceId: string) =>
    request<{ ecriture: Ecriture }>(`/api/dossiers/${dossierId}/amortissements/generer`, {
      method: 'POST',
      body: JSON.stringify({ exerciceId }),
    }),

  genererLiquidationTva: (dossierId: string, exerciceId: string, dateFin?: string) =>
    request<{ ecriture: Ecriture }>(`/api/dossiers/${dossierId}/tva/liquidation`, {
      method: 'POST',
      body: JSON.stringify({ exerciceId, dateFin }),
    }),

  createProjet: (
    dossierId: string,
    payload: { code: string; nom: string; bailleur: string; debut: string; fin: string }
  ) =>
    request<{ projet: Projet }>(`/api/dossiers/${dossierId}/projets`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  createFinancement: (
    dossierId: string,
    payload: { projetId: string; bailleur: string; reference: string; montantAccorde: number }
  ) =>
    request<{ financement: Financement }>(`/api/dossiers/${dossierId}/financements`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  createSection: (dossierId: string, payload: { projetId: string | null; code: string; libelle: string }) =>
    request<{ section: Section }>(`/api/dossiers/${dossierId}/sections`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  saveBudget: (
    dossierId: string,
    payload: { exerciceId: string; projetId: string | null; compteId: string; montant: number }
  ) =>
    request<{ budget: BudgetLigne }>(`/api/dossiers/${dossierId}/budgets`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),

  saveVentilations: (
    dossierId: string,
    ligneId: string,
    items: Array<{ sectionId: string; montant: number }>
  ) =>
    request<{ ventilations: Ventilation[] }>(`/api/dossiers/${dossierId}/lignes/${ligneId}/ventilations`, {
      method: 'PUT',
      body: JSON.stringify({ items }),
    }),

  uploadPiece: (
    dossierId: string,
    payload: {
      ecritureId: string;
      nomFichier: string;
      typeMime: string;
      tailleOctets: number;
      contenuBase64: string;
      creePar?: string;
    }
  ) =>
    request<{ piece: PieceJointe }>(`/api/dossiers/${dossierId}/pieces`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  deletePiece: (dossierId: string, pieceId: string) =>
    request<{ ok: boolean }>(`/api/dossiers/${dossierId}/pieces/${pieceId}`, { method: 'DELETE' }),

  cloturerExercice: (dossierId: string, exerciceId: string, finSuivant: string) =>
    request<{ exerciceClos: Exercice; nouvelExercice: Exercice }>(
      `/api/dossiers/${dossierId}/exercices/${exerciceId}/cloturer`,
      {
        method: 'POST',
        body: JSON.stringify({ finSuivant }),
      }
    ),

  verrouillerReports: (dossierId: string, exerciceId: string, verrouiller: boolean) =>
    request<{ exercice: Exercice }>(
      `/api/dossiers/${dossierId}/exercices/${exerciceId}/verrouiller-reports`,
      {
        method: 'POST',
        body: JSON.stringify({ verrouiller }),
      }
    ),

  addMembre: (
    dossierId: string,
    payload: { email: string; nom: string; role: RoleMembre; expireLe?: string | null }
  ) =>
    request<{ membre: MembreAcces }>(`/api/dossiers/${dossierId}/membres`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updateMembre: (dossierId: string, membreId: string, patch: { role?: RoleMembre; expireLe?: string | null }) =>
    request<{ membre: MembreAcces }>(`/api/dossiers/${dossierId}/membres/${membreId}`, {
      method: 'PATCH',
      body: JSON.stringify(patch),
    }),

  deleteMembre: (dossierId: string, membreId: string) =>
    request<{ ok: boolean }>(`/api/dossiers/${dossierId}/membres/${membreId}`, { method: 'DELETE' }),

  proposerComptes: (dossierId: string, libelle: string) =>
    request<{
      propositions: Array<{
        compteId: string;
        numero: string;
        libelle: string;
        confiance: number;
        justification: string;
      }>;
    }>(`/api/dossiers/${dossierId}/comptes/proposer`, {
      method: 'POST',
      body: JSON.stringify({ libelle }),
    }),

  consolidate: (sources: Array<{ dossierId: string; pourcentage: number }>) =>
    request<{
      sources: Array<{
        dossierId: string;
        nom: string;
        referentiel: string;
        devise: string;
        exerciceLibelle: string;
        pourcentage: number;
        brouillonsCount: number;
      }>;
      alertes: string[];
      balance: Array<{
        numero: string;
        libelle: string;
        classe: number;
        totalDebit: number;
        totalCredit: number;
        soldeDebiteur: number;
        soldeCrediteur: number;
      }>;
    }>('/api/consolidation', {
      method: 'POST',
      body: JSON.stringify({ sources }),
    }),
};
