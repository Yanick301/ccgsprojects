import type { RoleMembre } from './types';
import type { NavigateOptions, RouteKey } from '../components/Shell';

/** Pages visibles selon le rôle. Le serveur applique les mêmes règles : ici on ne montre que ce qui est permis. */
const COMMUN: RouteKey[] = ['dashboard', 'dossiers', 'guide', 'faq', 'plan', 'journaux', 'grand-livre', 'balance', 'etats', 'budget', 'analytique', 'immobilisations', 'consolidation', 'controle', 'installation'];
const SAISIE: RouteKey[] = ['saisie', 'pieces', 'imports', 'lettrage', 'parametres'];
const VALIDEUR_PLUS: RouteKey[] = ['audit'];
const INSPECTION_PLUS: RouteKey[] = ['audit'];

export function routeAllowed(role: RoleMembre, route: RouteKey, opts?: NavigateOptions): boolean {
  if (route.startsWith('system-')) return true;
  if (role === 'admin') return true;
  if (role === 'valideur') return [...COMMUN, ...SAISIE, ...VALIDEUR_PLUS].includes(route);
  if (role === 'saisie') return [...COMMUN, ...SAISIE].includes(route);
  // inspection et lecture : consultation et audit, exports en lecture
  if (route === 'imports') return opts?.importTab === 'exports';
  return [...COMMUN, ...INSPECTION_PLUS].includes(route);
}

export const ROLE_LABEL: Record<RoleMembre, string> = {
  admin: 'Administration',
  valideur: 'Collaboration · Valideur',
  saisie: 'Collaboration · Saisie',
  inspection: 'Inspection · lecture seule',
  lecture: 'Lecture seule',
};

export const ROLE_DESC: Record<RoleMembre, string> = {
  admin: 'Toutes les fonctions',
  valideur: 'Saisie et validation des écritures',
  saisie: 'Brouillons et soumission',
  inspection: 'Consultation et audit',
  lecture: 'Consultation',
};

export function peutEcrire(role: RoleMembre): boolean {
  return role === 'admin' || role === 'valideur' || role === 'saisie';
}
