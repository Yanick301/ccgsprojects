// NOTE : Tarifs indicatifs d'exemple à remplacer par l'offre commerciale réelle du cabinet CCGS Conseils et Expertises.

export interface PlanTarifaire {
  id: 'essentiel' | 'cabinet' | 'multi-entites';
  nom: string;
  cible: string;
  description: string;
  prixMensuelFcfa: number;
  prixAnnuelFcfa: number;
  misEnAvant?: boolean;
  limites: {
    dossiers: string;
    utilisateurs: string;
    referentiels: string;
    interop: string;
    imputation: string;
    support: string;
  };
}

export const TARIFS_COMPTA_PLUS: PlanTarifaire[] = [
  {
    id: 'essentiel',
    nom: 'Essentiel',
    cible: 'Entreprise ou association autonome',
    description: 'Pour tenir une comptabilité unique en autonomie avec des contrôles permanents.',
    prixMensuelFcfa: 18_000,
    prixAnnuelFcfa: 15_000,
    limites: {
      dossiers: '1 dossier actif',
      utilisateurs: '1 Administration + 1 Collaboration',
      referentiels: 'SYSCOHADA Révisé ou SYSCEBNL',
      interop: 'Exports PDF, CSV & FEC 18 colonnes',
      imputation: 'Propositions de comptes',
      support: 'Support par messagerie (48 h)',
    },
  },
  {
    id: 'cabinet',
    nom: 'Cabinet & ONG',
    cible: 'Cabinets comptables et ONG multi-projets',
    description: 'Gestion multi-dossiers, sous-comptes d’équipe, inspection temporaire et passerelles.',
    prixMensuelFcfa: 45_000,
    prixAnnuelFcfa: 38_000,
    misEnAvant: true,
    limites: {
      dossiers: 'Jusqu’à 15 dossiers actifs',
      utilisateurs: 'Sous-comptes Collaboration & Inspection illimités',
      referentiels: 'SYSCOHADA Révisé + SYSCEBNL (Associations & Projets)',
      interop: 'Hypersoft, Perfecto, Sage 100 & FEC',
      imputation: 'Contrôle d’anomalies & rapprochement',
      support: 'Accompagnement cabinet prioritaire',
    },
  },
  {
    id: 'multi-entites',
    nom: 'Multi-Entités & Audit',
    cible: 'Groupes, fédérations et programmes bailleurs',
    description: 'Consolidation multi-entités, suivi analytique bailleurs et journal d’audit étendu.',
    prixMensuelFcfa: 95_000,
    prixAnnuelFcfa: 80_000,
    limites: {
      dossiers: 'Dossiers illimités + Consolidation',
      utilisateurs: 'Droits granulaires par entité & auditeurs externes',
      referentiels: 'SYSCOHADA + SYSCEBNL + Analytique bailleurs',
      interop: 'Passerelles complètes + Sauvegardes chiffrées',
      imputation: 'Revue complète avant clôture d’exercice',
      support: 'Référent dédié CCGS Conseils et Expertises',
    },
  },
];
