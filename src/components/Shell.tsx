import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import type { DossierBundle, DossierSummary } from '../api';
import { EASE_SETTLE } from '../design/tokens';
import { formatDateFr } from '../lib/accounting';
import type { Exercice, RoleMembre } from '../lib/types';
import { t, type Locale } from '../i18n';
import { AmbientBackground } from './visuals/ComptaVisuals';
import { LiiiaMenuBar } from './LiiiaMenuBar';
import { TutorialTour } from './TutorialTour';
import { HelpCenter } from './HelpCenter';
import { TOURS, type TourId } from '../lib/tutorial';
import { routeAllowed, ROLE_LABEL } from '../lib/permissions';
import {
  AbonnementIcon,
  AnalytiqueIcon,
  AuditIcon,
  BalanceIcon,
  BilanIcon,
  BouclierIcon,
  BudgetIcon,
  ConsolidationIcon,
  DashboardIcon,
  DeconnexionIcon,
  DossierIcon,
  EcritureIcon,
  EnLigneIcon,
  EquipeIcon,
  ExerciceClosIcon,
  FermerIcon,
  FlecheBasIcon,
  FlecheDroiteIcon,
  FlecheGaucheIcon,
  GrandLivreIcon,
  HorsLigneIcon,
  ImmobilisationIcon,
  ImportIcon,
  InstallationIcon,
  JournalIcon,
  LettrageIcon,
  LuneIcon,
  MenuIcon,
  NotificationIcon,
  PedagogieIcon,
  PieceIcon,
  PlanComptableIcon,
  RechercheIcon,
  ReglagesIcon,
  SoleilIcon,
} from './icons/ComptaIcons';

export type RouteKey =
  | 'dashboard'
  | 'guide'
  | 'faq'
  | 'saisie'
  | 'pieces'
  | 'plan'
  | 'journaux'
  | 'budget'
  | 'analytique'
  | 'balance'
  | 'grand-livre'
  | 'immobilisations'
  | 'cloture'
  | 'etats'
  | 'lettrage'
  | 'controle'
  | 'consolidation'
  | 'imports'
  | 'equipe'
  | 'dossiers'
  | 'audit'
  | 'abonnement'
  | 'parametres'
  | 'installation'
  | 'system-404'
  | 'system-500'
  | 'system-offline'
  | 'system-maintenance'
  | 'system-denied';

export interface NavigateOptions {
  journalCode?: string;
  importTab?: 'ecritures' | 'balance' | 'plan' | 'exports';
}

interface NavItemDef {
  id: string;
  route: RouteKey;
  label: string;
  icon: React.ComponentType<{ className?: string; glass?: boolean }>;
  options?: NavigateOptions;
}

interface NavGroupDef {
  id: string;
  label: string;
  items: NavItemDef[];
}

export function ComptaPlusMark({ className = 'w-8 h-8' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 64 64"
      className={className}
      role="img"
      aria-label="Logo COMPTA+"
    >
      <rect x="2" y="2" width="60" height="60" rx="16" fill="#0b4878" stroke="rgba(255,255,255,0.28)" strokeWidth="1.5" />
      <rect x="27" y="14" width="10" height="36" rx="5" fill="#ffffff" />
      <rect x="14" y="27" width="36" height="10" rx="5" fill="#42c6ae" />
      <circle cx="48" cy="16" r="5.5" fill="#f23436" />
    </svg>
  );
}

interface ShellProps {
  route: RouteKey;
  onNavigate: (r: RouteKey, opts?: NavigateOptions) => void;
  dossiers: DossierSummary[];
  activeDossier: DossierSummary | null;
  bundle: DossierBundle | null;
  exercices: Exercice[];
  activeExercice: Exercice | null;
  onSelectDossier: (id: string) => void;
  onSelectExercice: (id: string) => void;
  locale: Locale;
  onToggleLocale: (l: Locale) => void;
  isDark: boolean;
  onToggleTheme: () => void;
  isOnline: boolean;
  canInstallPwa: boolean;
  onOpenCommandPalette: () => void;
  userEmail: string;
  userName?: string;
  activeRole?: RoleMembre;
  onLogout: () => void;
  onOpenLegal?: (page: 'mentions-legales' | 'confidentialite' | 'cgu') => void;
  children: React.ReactNode;
}

const ROUTE_LABELS: Record<RouteKey, string> = {
  dashboard: 'Tableau de bord',
  guide: 'Guide pratique',
  faq: 'Questions fréquentes',
  saisie: 'Écritures',
  pieces: 'Pièces',
  plan: 'Comptes',
  journaux: 'Journaux',
  budget: 'Budget',
  analytique: 'Analytique',
  balance: 'Balance',
  'grand-livre': 'Grand livre',
  immobilisations: 'Immobilisations',
  cloture: 'Clôture',
  etats: 'États financiers',
  lettrage: 'Lettrage',
  controle: 'Contrôles',
  consolidation: 'Consolidation',
  imports: 'Import et export',
  equipe: 'Équipe',
  dossiers: 'Dossiers',
  audit: 'Piste d’audit',
  abonnement: 'Abonnement',
  parametres: 'Paramètres',
  installation: 'Installation du logiciel',
  'system-404': 'Page introuvable',
  'system-500': 'Erreur technique',
  'system-offline': 'Hors ligne',
  'system-maintenance': 'Maintenance',
  'system-denied': 'Accès refusé',
};

export function Shell({
  route,
  onNavigate,
  dossiers,
  activeDossier,
  bundle,
  exercices,
  activeExercice,
  onSelectDossier,
  onSelectExercice,
  locale,
  onToggleLocale,
  isDark,
  onToggleTheme,
  isOnline,
  canInstallPwa,
  onOpenCommandPalette,
  userEmail,
  userName,
  activeRole = 'admin',
  onLogout,
  onOpenLegal,
  children,
}: ShellProps) {
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [dossierMenuOpen, setDossierMenuOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const [tourId, setTourId] = useState<TourId | null>(null);
  const [welcome, setWelcome] = useState(false);
  useEffect(() => {
    try {
      if (!localStorage.getItem('comptaplus_tour_logiciel')) setWelcome(true);
    } catch { /* stockage indisponible */ }
  }, []);
  const closeTour = (finished: boolean) => {
    if (tourId) {
      try { localStorage.setItem('comptaplus_tour_' + tourId, finished ? 'fait' : 'ignore'); } catch { /* ignore */ }
    }
    setTourId(null);
  };
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const [ccgsBroken, setCcgsBroken] = useState(false);

  const dossierRef = useRef<HTMLDivElement>(null);
  const notifRef = useRef<HTMLDivElement>(null);
  const userRef = useRef<HTMLDivElement>(null);

  const allNavGroups: NavGroupDef[] = useMemo(
    () => [
      {
        id: 'pilotage',
        label: locale === 'fr' ? 'Accueil' : 'Home',
        items: [
          { id: 'nav-dash', route: 'dashboard', label: t(locale, 'navDashboard'), icon: DashboardIcon },
          { id: 'nav-dossiers', route: 'dossiers', label: t(locale, 'allDossiers'), icon: DossierIcon },
          { id: 'nav-guide', route: 'guide', label: t(locale, 'navGuide'), icon: PedagogieIcon },
        ],
      },
      {
        id: 'compta',
        label: locale === 'fr' ? 'Comptabilité' : 'Accounting',
        items: [
          { id: 'nav-saisie', route: 'saisie', label: t(locale, 'navSaisie'), icon: EcritureIcon },
          { id: 'nav-pieces', route: 'pieces', label: t(locale, 'navPieces'), icon: PieceIcon },
          { id: 'nav-journaux', route: 'journaux', label: t(locale, 'navJournaux'), icon: JournalIcon },
          { id: 'nav-plan', route: 'plan', label: t(locale, 'navPlan'), icon: PlanComptableIcon },
          { id: 'nav-gl', route: 'grand-livre', label: t(locale, 'navGrandLivre'), icon: GrandLivreIcon },
          { id: 'nav-bal', route: 'balance', label: t(locale, 'navBalance'), icon: BalanceIcon },
        ],
      },
      {
        id: 'treso',
        label: locale === 'fr' ? 'Trésorerie' : 'Treasury',
        items: [
          { id: 'nav-lettrage', route: 'lettrage', label: t(locale, 'navLettrage'), icon: LettrageIcon },
          { id: 'nav-immos', route: 'immobilisations', label: t(locale, 'navImmos'), icon: ImmobilisationIcon },
          { id: 'nav-budget', route: 'budget', label: t(locale, 'navBudget'), icon: BudgetIcon },
          { id: 'nav-ana', route: 'analytique', label: t(locale, 'navAnalytique'), icon: AnalytiqueIcon },
        ],
      },
      {
        id: 'etats',
        label: locale === 'fr' ? 'États' : 'Reports',
        items: [
          { id: 'nav-etats', route: 'etats', label: t(locale, 'navEtats'), icon: BilanIcon },
          { id: 'nav-cloture', route: 'cloture', label: t(locale, 'navCloture'), icon: ExerciceClosIcon },
          { id: 'nav-controle', route: 'controle', label: t(locale, 'navControle'), icon: BouclierIcon },
          { id: 'nav-conso', route: 'consolidation', label: t(locale, 'navConsolidation'), icon: ConsolidationIcon },
          { id: 'nav-imports', route: 'imports', label: t(locale, 'navImport'), icon: ImportIcon },
        ],
      },
      {
        id: 'admin',
        label: locale === 'fr' ? 'Administration' : 'Administration',
        items: [
          { id: 'nav-equipe', route: 'equipe', label: t(locale, 'navEquipe'), icon: EquipeIcon },
          { id: 'nav-audit', route: 'audit', label: locale === 'fr' ? 'Piste d’audit' : 'Audit trail', icon: AuditIcon },
          { id: 'nav-abo', route: 'abonnement', label: locale === 'fr' ? 'Abonnement' : 'Billing', icon: AbonnementIcon },
          { id: 'nav-param', route: 'parametres', label: locale === 'fr' ? 'Paramètres' : 'Settings', icon: ReglagesIcon },
          { id: 'nav-install', route: 'installation', label: locale === 'fr' ? 'Installer le logiciel' : 'Install app', icon: InstallationIcon },
        ],
      },
    ],
    [locale]
  );
  const navGroups: NavGroupDef[] = allNavGroups
    .map((g) => ({ ...g, items: g.items.filter((i) => routeAllowed(activeRole, i.route, i.options)) }))
    .filter((g) => g.items.length > 0);

  const notifications = useMemo(() => {
    const list: Array<{ id: string; title: string; detail: string; route: RouteKey }> = [];
    const brouillons = bundle?.ecritures.filter((e) => e.statut === 'brouillon').length ?? 0;
    if (brouillons > 0) {
      list.push({
        id: 'n-brouillons',
        title: `${brouillons} écriture(s) en brouillon`,
        detail: 'À réviser ou à valider.',
        route: 'saisie',
      });
    }
    if (activeExercice?.statut === 'ouvert') {
      list.push({
        id: 'n-ex',
        title: `Exercice ${activeExercice.libelle} actif`,
        detail: `Période du ${formatDateFr(activeExercice.debut)} au ${formatDateFr(activeExercice.fin)}.`,
        route: 'cloture',
      });
    }
    const auditRecent = bundle?.audit?.[bundle.audit.length - 1];
    if (auditRecent) {
      list.push({
        id: 'n-audit',
        title: `Dernière action : ${auditRecent.action}`,
        detail: `${auditRecent.objet} par ${auditRecent.utilisateur}`,
        route: 'audit',
      });
    }
    return list;
  }, [activeExercice, bundle]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setDrawerOpen(false);
        setDossierMenuOpen(false);
        setNotifOpen(false);
        setUserMenuOpen(false);
      }
    };
    const onClickOutside = (e: MouseEvent) => {
      if (dossierRef.current && !dossierRef.current.contains(e.target as Node)) {
        setDossierMenuOpen(false);
      }
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) {
        setNotifOpen(false);
      }
      if (userRef.current && !userRef.current.contains(e.target as Node)) {
        setUserMenuOpen(false);
      }
    };
    window.addEventListener('keydown', onKey);
    document.addEventListener('mousedown', onClickOutside);
    return () => {
      window.removeEventListener('keydown', onKey);
      document.removeEventListener('mousedown', onClickOutside);
    };
  }, []);

  const initials = userEmail.split('@')[0].slice(0, 2).toUpperCase() || 'CC';
  const canWrite = activeExercice?.statut !== 'clos' && activeRole !== 'inspection' && activeRole !== 'lecture';

  const handleSelect = (r: RouteKey, opts?: NavigateOptions) => {
    setDrawerOpen(false);
    onNavigate(r, opts);
  };

  const renderSidebarContent = (collapsed: boolean) => (
    <div className="flex flex-col h-full">
      {/* Marque & bascule sidebar */}
      <div className={`h-16 px-4 border-b border-[#1b4470] flex items-center ${collapsed ? 'justify-center' : 'justify-between'} shrink-0`}>
        <button
          type="button"
          onClick={() => handleSelect('dashboard')}
          className="flex items-center gap-2.5 cursor-pointer"
        >
          <ComptaPlusMark className="w-8 h-8 shrink-0" />
          {!collapsed && (
            <span className="font-display font-extrabold text-[19px] tracking-tight text-white">
              COMPTA<span className="text-[#42c6ae]">+</span>
            </span>
          )}
        </button>

        {!collapsed && (
          <button
            type="button"
            onClick={() => setSidebarCollapsed(true)}
            aria-label="Réduire la barre latérale"
            className="hidden lg:inline-flex h-8 w-8 rounded-full items-center justify-center text-[#c5d4e3] hover:text-white hover:bg-white/10 cursor-pointer"
          >
            <FlecheGaucheIcon className="w-4 h-4" />
          </button>
        )}
      </div>

      {collapsed && (
        <div className="hidden lg:flex justify-center pt-3">
          <button
            type="button"
            onClick={() => setSidebarCollapsed(false)}
            aria-label="Déplier la barre latérale"
            className="h-9 w-9 rounded-full inline-flex items-center justify-center text-[#c5d4e3] hover:text-white hover:bg-white/10 cursor-pointer"
          >
            <FlecheDroiteIcon className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Navigation groupée */}
      <nav aria-label="Navigation principale" className="flex-1 overflow-y-auto px-3 py-4 space-y-5">
        {navGroups.map((group) => (
          <div key={group.id}>
            {!collapsed && (
              <div className="px-3 mb-1.5 text-[10.5px] font-bold uppercase tracking-widest text-[#42c6ae]/90">
                {group.label}
              </div>
            )}
            <ul className="space-y-1">
              {group.items.map((item) => {
                const Icon = item.icon;
                const active = route === item.route;
                return (
                  <li key={item.id}>
                    <button
                      type="button"
                      id={item.id}
                      onClick={() => handleSelect(item.route, item.options)}
                      title={collapsed ? item.label : undefined}
                      className={`w-full min-h-[44px] flex items-center ${
                        collapsed ? 'justify-center px-2' : 'gap-3 px-3'
                      } rounded-[12px] text-[13px] transition-colors cursor-pointer ${
                        active
                          ? 'bg-[#42c6ae]/18 text-white font-semibold border border-[#42c6ae]/40 shadow-[inset_0_1px_0_rgba(255,255,255,0.2)]'
                          : 'text-[#c5d4e3] hover:text-white hover:bg-white/8'
                      }`}
                    >
                      <Icon
                        glass={active}
                        className={`w-4.5 h-4.5 shrink-0 ${active ? 'text-[#42c6ae]' : 'text-[#c5d4e3]'}`}
                      />
                      {!collapsed && <span className="truncate">{item.label}</span>}
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>

      {/* Carte CCGS en pied de sidebar */}
      <div className="p-3 border-t border-white/10 shrink-0">
        <div className={`rounded-[18px] bg-white/8 border border-white/10 p-2.5 flex items-center ${collapsed ? 'justify-center' : 'gap-2.5'}`}>
          {!ccgsBroken ? (
            <img
              src="/assets/img/ccgs.jpg"
              alt="CCGS Conseils et Expertises"
              referrerPolicy="no-referrer"
              onError={() => setCcgsBroken(true)}
              className="w-8 h-8 rounded-[10px] bg-white p-0.5 object-contain shrink-0"
            />
          ) : (
            <div className="w-8 h-8 rounded-[10px] bg-white text-[#082b4f] text-[10px] font-extrabold flex items-center justify-center shrink-0">
              CCGS
            </div>
          )}
          {!collapsed && (
            <div className="min-w-0">
              <div className="text-[10.5px] text-[#c5d4e3] truncate">Avec le soutien de</div>
              <div className="text-[11.5px] font-bold text-white truncate">CCGS Conseils et Expertises</div>
            </div>
          )}
        </div>
      </div>
    </div>
  );

  return (
    <div className="relative min-h-[100svh] flex bg-transparent text-[var(--color-text)] overflow-x-clip">
      <AmbientBackground variant="app" routeKey={route} />

      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:px-3 focus:py-2 focus:bg-[#0b4878] focus:text-white focus:rounded-md"
      >
        Aller au contenu principal
      </a>

      {/* Drawer Mobile */}
      <AnimatePresence>
        {drawerOpen && (
          <div className="fixed inset-0 z-50 lg:hidden flex">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setDrawerOpen(false)}
              className="fixed inset-0 bg-[#061f3a]/65 backdrop-blur-sm"
            />
            <motion.aside
              initial={{ x: '-100%' }}
              animate={{ x: 0 }}
              exit={{ x: '-100%' }}
              transition={{ duration: 0.28, ease: EASE_SETTLE }}
              className="relative z-10 w-[290px] max-w-[85vw] h-full bg-[#082b4f] text-[#c5d4e3] border-r border-[#1b4470] flex flex-col shadow-2xl"
            >
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                aria-label="Fermer le menu"
                className="absolute top-3.5 right-3.5 h-10 w-10 rounded-full inline-flex items-center justify-center text-[#c5d4e3] hover:text-white hover:bg-white/10 cursor-pointer"
              >
                <FermerIcon className="w-5 h-5" />
              </button>
              {renderSidebarContent(false)}
            </motion.aside>
          </div>
        )}
      </AnimatePresence>

      {/* Colonne principale */}
      <div className="relative z-10 flex-1 min-w-0 flex flex-col">
        {/* Barre supérieure flottante en capsule Verre Liquide Niveau 2 */}
        <header className="xl:sticky top-0 z-30 px-3 sm:px-6 pt-3 no-print">
          <div className="liquid-glass-2 liquid-rim !bg-white/85 dark:!bg-[#0a2a4a]/90 backdrop-blur-2xl rounded-full px-3 sm:px-5 py-2 flex flex-wrap xl:flex-nowrap items-center justify-between gap-2">
            {/* Gauche : menu mobile + logo + menus à la Liiia */}
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={() => setDrawerOpen(true)}
                aria-label="Ouvrir le menu de navigation"
                className="lg:hidden h-11 w-11 rounded-full inline-flex items-center justify-center hover:bg-[#0b4878]/10 dark:hover:bg-white/10 text-[var(--color-text)] cursor-pointer"
              >
                <MenuIcon className="w-5 h-5" />
              </button>
              <button type="button" onClick={() => handleSelect('dashboard')} className="flex items-center gap-2 cursor-pointer shrink-0" aria-label="Accueil COMPTA+">
                <ComptaPlusMark className="w-8 h-8 shrink-0" />
                <span className="hidden sm:inline font-display font-extrabold text-[18px] tracking-tight text-[var(--color-text)]">
                  COMPTA<span className="text-[#42c6ae]">+</span>
                </span>
              </button>
              {bundle && <LiiiaMenuBar route={route} role={activeRole} journaux={bundle.journaux} onNavigate={handleSelect} />}
            </div>

            {/* Droite : Command Palette, Statut réseau, Notifications, Thème, Langue, Utilisateur, CTA */}
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={onOpenCommandPalette}
                title="Recherche rapide (Ctrl+K)"
                className="h-9 inline-flex items-center gap-1.5 px-2.5 rounded-full bg-white/75 dark:bg-[#061f3a]/75 border border-[var(--color-border)] hover:border-[#42c6ae] text-[12px] text-[var(--color-text-muted)] cursor-pointer whitespace-nowrap"
              >
                <RechercheIcon className="w-3.5 h-3.5 text-[#0b4878] dark:text-[#42c6ae]" />
                <span className="hidden md:inline">Rechercher</span>
                <kbd className="hidden xl:inline font-mono-num text-[10px] px-1.5 py-0.5 rounded bg-[var(--color-surface-sunken)]">
                  ⌘K
                </kbd>
              </button>

              {/* Indicateur En ligne / Hors ligne */}
              <span
                title={isOnline ? 'Connexion active' : 'Hors ligne'}
                className={`hidden md:inline-flex items-center gap-1.5 h-9 px-2.5 rounded-full text-[11.5px] font-semibold border whitespace-nowrap ${
                  isOnline
                    ? 'bg-[#e2f6f2]/80 dark:bg-[#42c6ae]/15 border-[#0d7a68]/25 text-[#0d7a68] dark:text-[#42c6ae]'
                    : 'bg-[#fdecec] dark:bg-[#c21f29]/25 border-[#c21f29]/30 text-[#c21f29] dark:text-[#ffb4b8]'
                }`}
              >
                {isOnline ? <EnLigneIcon className="w-3.5 h-3.5" /> : <HorsLigneIcon className="w-3.5 h-3.5" />}
                <span className="hidden 2xl:inline">{isOnline ? 'En ligne' : 'Hors ligne'}</span>
              </span>

              {canInstallPwa && (
                <button
                  type="button"
                  onClick={() => handleSelect('installation')}
                  title="Installer l’application"
                  className="hidden sm:inline-flex h-9 w-9 rounded-full items-center justify-center bg-white/75 dark:bg-[#061f3a]/75 border border-[var(--color-border)] hover:border-[#42c6ae] text-[#0b4878] dark:text-[#42c6ae] cursor-pointer"
                >
                  <InstallationIcon className="w-4 h-4" />
                </button>
              )}

              {/* Notifications */}
              <div ref={notifRef} className="relative">
                <button
                  type="button"
                  onClick={() => setNotifOpen((v) => !v)}
                  aria-label="Notifications"
                  className="relative h-9 w-9 rounded-full inline-flex items-center justify-center bg-white/75 dark:bg-[#061f3a]/75 border border-[var(--color-border)] hover:border-[#42c6ae] text-[var(--color-text)] cursor-pointer"
                >
                  <NotificationIcon className="w-4 h-4" />
                  {notifications.length > 0 && (
                    <span className="absolute top-2 right-2.5 w-2 h-2 rounded-full bg-[#42c6ae]" />
                  )}
                </button>

                {notifOpen && (
                  <div className="absolute right-0 top-full mt-2 z-50 w-80 liquid-glass-4 liquid-rim rounded-[18px] p-3 space-y-2">
                    <div className="px-2 py-1 text-[12px] font-bold uppercase tracking-wider text-[var(--color-text-muted)]">
                      Alertes
                    </div>
                    {notifications.map((n) => (
                      <button
                        key={n.id}
                        type="button"
                        onClick={() => {
                          setNotifOpen(false);
                          onNavigate(n.route);
                        }}
                        className="w-full text-left p-2.5 rounded-[12px] hover:bg-[#0b4878]/8 dark:hover:bg-white/10 transition-colors cursor-pointer"
                      >
                        <div className="text-[13px] font-semibold text-[var(--color-text)]">{n.title}</div>
                        <div className="text-[11.5px] text-[var(--color-text-muted)] mt-0.5">{n.detail}</div>
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <button
                type="button"
                data-tour="aide"
                onClick={() => setHelpOpen(true)}
                aria-label="Aide et tutoriel"
                title="Aide et tutoriel"
                className="h-9 w-9 rounded-full inline-flex items-center justify-center bg-white/75 dark:bg-[#061f3a]/75 border border-[var(--color-border)] hover:border-[#42c6ae] text-[15px] font-extrabold text-[#0b4878] dark:text-[#42c6ae] cursor-pointer"
              >
                ?
              </button>

              {/* Thème clair / sombre */}
              <button
                type="button"
                onClick={onToggleTheme}
                aria-label={isDark ? 'Activer le mode clair' : 'Activer le mode sombre'}
                title={isDark ? 'Mode clair' : 'Mode sombre'}
                className="h-9 w-9 rounded-full inline-flex items-center justify-center bg-white/75 dark:bg-[#061f3a]/75 border border-[var(--color-border)] hover:border-[#42c6ae] text-[var(--color-text)] cursor-pointer"
              >
                {isDark ? <SoleilIcon className="w-4 h-4 text-[#42c6ae]" /> : <LuneIcon className="w-4 h-4 text-[#0b4878]" />}
              </button>

              {/* Langue FR / EN */}
              <div
                className="hidden 2xl:inline-flex items-center rounded-full border border-[var(--color-border)] bg-white/70 dark:bg-[#061f3a]/70 p-0.5"
                role="group"
                aria-label="Langue"
              >
                {(['fr', 'en'] as const).map((lang) => (
                  <button
                    key={lang}
                    type="button"
                    onClick={() => onToggleLocale(lang)}
                    className={`px-2 py-1 text-[11px] font-bold uppercase rounded-full transition-colors cursor-pointer ${
                      locale === lang
                        ? 'bg-[#0b4878] text-white dark:bg-[#42c6ae] dark:text-[#062a3f]'
                        : 'text-[var(--color-text-muted)] hover:text-[var(--color-text)]'
                    }`}
                  >
                    {lang}
                  </button>
                ))}
              </div>

              {/* Menu utilisateur */}
              <div ref={userRef} className="relative">
                <button
                  type="button"
                  onClick={() => setUserMenuOpen((v) => !v)}
                  className="h-9 inline-flex items-center gap-2 pl-1 pr-2.5 rounded-full bg-white/75 dark:bg-[#061f3a]/75 border border-[var(--color-border)] hover:border-[#42c6ae] cursor-pointer"
                >
                  <span className="w-7 h-7 rounded-full bg-[#082b4f] text-white text-[11px] font-bold flex items-center justify-center shrink-0">
                    {initials}
                  </span>
                  <span className="hidden md:inline text-[12px] font-semibold text-[var(--color-text)] max-w-[110px] truncate">
                    {userName || userEmail}
                  </span>
                </button>

                {userMenuOpen && (
                  <div className="absolute right-0 top-full mt-2 z-50 w-60 liquid-glass-4 liquid-rim rounded-[18px] p-2 space-y-1">
                    <div className="px-3 py-2 border-b border-[var(--color-border)]">
                      <div className="text-[13px] font-bold text-[var(--color-text)] truncate">{userName || userEmail}</div>
                      <div className="text-[11px] font-semibold uppercase text-[#0d7a68] dark:text-[#42c6ae]">
                        {ROLE_LABEL[activeRole]}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setUserMenuOpen(false);
                        handleSelect('parametres');
                      }}
                      className="w-full text-left px-3 py-2 rounded-[12px] text-[13px] flex items-center gap-2.5 text-[var(--color-text)] hover:bg-[#0b4878]/8 dark:hover:bg-white/10 cursor-pointer"
                    >
                      <ReglagesIcon className="w-4 h-4" />
                      <span>Paramètres</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setUserMenuOpen(false);
                        handleSelect('abonnement');
                      }}
                      className="w-full text-left px-3 py-2 rounded-[12px] text-[13px] flex items-center gap-2.5 text-[var(--color-text)] hover:bg-[#0b4878]/8 dark:hover:bg-white/10 cursor-pointer"
                    >
                      <AbonnementIcon className="w-4 h-4" />
                      <span>Abonnement</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setUserMenuOpen(false);
                        onLogout();
                      }}
                      className="w-full text-left px-3 py-2 rounded-[12px] text-[13px] flex items-center gap-2.5 text-[#c21f29] dark:text-[#ffb4b8] hover:bg-[#fdecec] dark:hover:bg-[#c21f29]/20 cursor-pointer"
                    >
                      <DeconnexionIcon className="w-4 h-4" />
                      <span>{t(locale, 'logout')}</span>
                    </button>
                  </div>
                )}
              </div>

              {/* Action principale */}
              {canWrite && (<button
                type="button"
                onClick={() => handleSelect('saisie')}
                disabled={!canWrite}
                data-tour="cta"
                className="btn-sheen h-9 inline-flex items-center gap-1.5 px-3.5 rounded-full bg-[#42c6ae] hover:bg-[#52d1ba] disabled:opacity-45 text-[#062a3f] text-[12.5px] font-bold whitespace-nowrap shrink-0 cursor-pointer transition-colors"
              >
                <EcritureIcon className="w-4 h-4" />
                <span className="hidden sm:inline">{t(locale, 'newEntryBtn')}</span>
              </button>)}
            </div>
          </div>
          <div className="mt-2 flex flex-wrap items-center gap-2 px-2 py-1 min-w-0 w-fit max-w-full rounded-[20px] backdrop-blur-xl bg-white/85 dark:bg-[#0a2a4a]/90">


              <span
                className={`inline-flex items-center h-8 px-3 rounded-full text-[11.5px] font-bold whitespace-nowrap ${
                  activeRole === 'admin'
                    ? 'bg-[#082b4f] text-white'
                    : activeRole === 'inspection' || activeRole === 'lecture'
                    ? 'bg-[#fdecec] text-[#c21f29] dark:bg-[#c21f29]/25 dark:text-[#ffb4b8]'
                    : 'bg-[#42c6ae]/20 text-[#0d7a68] dark:text-[#42c6ae]'
                }`}
              >
                {ROLE_LABEL[activeRole]}
              </span>
              <div className="hidden 2xl:flex items-center gap-1.5 text-[12px] text-[var(--color-text-muted)] pr-2 border-r border-[var(--color-border)] whitespace-nowrap">
                <span className="font-semibold text-[#0d7a68] dark:text-[#42c6ae]">
                  {ROUTE_LABELS[route]}
                </span>
              </div>

              {/* Sélecteur de dossier */}
              <div ref={dossierRef} data-tour="dossier" className="relative">
                <button
                  type="button"
                  onClick={() => setDossierMenuOpen((v) => !v)}
                  aria-expanded={dossierMenuOpen}
                  className="h-9 inline-flex items-center gap-2 px-3 rounded-full bg-white/75 dark:bg-[#061f3a]/75 border border-[var(--color-border)] hover:border-[#42c6ae] text-[12.5px] font-semibold text-[var(--color-text)] max-w-[205px] cursor-pointer transition-colors whitespace-nowrap"
                >
                  <DossierIcon className="w-4 h-4 text-[#0b4878] dark:text-[#42c6ae] shrink-0" />
                  <span className="truncate">{activeDossier?.nom ?? 'Aucun dossier'}</span>
                  <FlecheBasIcon className="w-3.5 h-3.5 text-[var(--color-text-muted)] shrink-0" />
                </button>

                {dossierMenuOpen && (
                  <div className="absolute left-0 top-full mt-2 z-50 w-72 liquid-glass-4 liquid-rim rounded-[18px] p-2 space-y-1">
                    {dossiers.map((d) => (
                      <button
                        key={d.id}
                        type="button"
                        onClick={() => {
                          onSelectDossier(d.id);
                          setDossierMenuOpen(false);
                        }}
                        className={`w-full text-left px-3 py-2.5 rounded-[12px] text-[13px] flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                          d.id === activeDossier?.id
                            ? 'bg-[#e6eff7] dark:bg-[#42c6ae]/20 text-[#0b4878] dark:text-[#42c6ae] font-semibold'
                            : 'text-[var(--color-text)] hover:bg-[#0b4878]/8 dark:hover:bg-white/10'
                        }`}
                      >
                        <span className="truncate">{d.nom}</span>
                        <span className="text-[10.5px] uppercase font-bold text-[#0d7a68] dark:text-[#42c6ae] shrink-0">
                          {d.referentiel}
                        </span>
                      </button>
                    ))}
                    <div className="pt-1 border-t border-[var(--color-border)]">
                      <button
                        type="button"
                        onClick={() => {
                          onNavigate('dossiers');
                          setDossierMenuOpen(false);
                        }}
                        className="w-full text-left px-3 py-2 rounded-[12px] text-[12.5px] text-[#0b4878] dark:text-[#42c6ae] hover:bg-[#0b4878]/8 dark:hover:bg-white/10 flex items-center gap-2 font-semibold cursor-pointer"
                      >
                        <DossierIcon className="w-4 h-4" />
                        <span>{t(locale, 'allDossiers')}</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {activeExercice && (
                <div className="hidden sm:flex items-center shrink-0">
                  {exercices.length > 1 ? (
                    <select
                      aria-label="Exercice actif"
                      value={activeExercice.id}
                      onChange={(e) => onSelectExercice(e.target.value)}
                      className="h-9 text-[12px] font-semibold px-3 rounded-full bg-[#e2f6f2] dark:bg-[#42c6ae]/18 text-[#0d7a68] dark:text-[#42c6ae] border border-[#0d7a68]/25 cursor-pointer"
                    >
                      {exercices.map((ex) => (
                        <option key={ex.id} value={ex.id}>
                          {ex.libelle} · {ex.statut === 'ouvert' ? t(locale, 'openStatus') : t(locale, 'closedStatus')}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <span className="h-9 inline-flex items-center px-3 rounded-full bg-[#e2f6f2] dark:bg-[#42c6ae]/18 text-[12px] font-semibold text-[#0d7a68] dark:text-[#42c6ae] whitespace-nowrap">
                      {activeExercice.libelle}
                    </span>
                  )}
                </div>
              )}
          </div>
        </header>

        {/* Contenu principal avec transition fluide */}
        <main id="main-content" className="flex-1 w-full px-3 sm:px-6 lg:px-8 2xl:px-12 py-6">
          <AnimatePresence mode="wait">
            <motion.div
              key={route}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.22, ease: EASE_SETTLE }}
            >
              {children}
            </motion.div>
          </AnimatePresence>
        </main>

        {/* Barre d'onglets façon iOS (téléphone) */}
        <nav className="ios-tabbar md:hidden no-print" aria-label="Navigation rapide">
          {([
            ['dashboard', 'Accueil', DashboardIcon],
            ['saisie', 'Saisie', EcritureIcon],
            ['journaux', 'Journaux', JournalIcon],
            ['etats', 'États', PedagogieIcon],
            ['dossiers', 'Dossiers', DossierIcon],
          ] as const)
            .filter(([r]) => routeAllowed(activeRole, r as RouteKey))
            .map(([r, label, Icon]) => (
              <button key={r} type="button" aria-current={route === r ? 'page' : undefined} onClick={() => onNavigate(r as RouteKey)}>
                <Icon className="h-5 w-5" />
                {label}
              </button>
            ))}
        </nav>

        {/* Pied de page discret */}
        <footer className="pb-24 md:pb-3.5 border-t border-[var(--color-border)] bg-[var(--color-surface)] backdrop-blur-md py-3.5 px-4 sm:px-6 no-print">
          <div className="w-full flex flex-wrap items-center justify-between gap-3 text-[12px] text-[var(--color-text-muted)]">
            <div className="flex items-center gap-2">
              <span className="font-bold text-[var(--color-text)]">COMPTA+</span>
              <span>·</span>
              <span>Avec le soutien de CCGS Conseils et Expertises</span>
            </div>
            <div className="flex flex-wrap items-center gap-4">
              <button
                type="button"
                onClick={() => handleSelect('guide')}
                className="hover:text-[var(--color-text)] cursor-pointer"
              >
                Guide pratique
              </button>
              <button
                type="button"
                onClick={() => handleSelect('installation')}
                className="hover:text-[var(--color-text)] cursor-pointer"
              >
                Installer le logiciel
              </button>
              {onOpenLegal && (
                <>
                  <button
                    type="button"
                    onClick={() => onOpenLegal('mentions-legales')}
                    className="hover:text-[var(--color-text)] cursor-pointer"
                  >
                    Mentions légales
                  </button>
                  <button
                    type="button"
                    onClick={() => onOpenLegal('confidentialite')}
                    className="hover:text-[var(--color-text)] cursor-pointer"
                  >
                    Confidentialité
                  </button>
                  <button
                    type="button"
                    onClick={() => onOpenLegal('cgu')}
                    className="hover:text-[var(--color-text)] cursor-pointer"
                  >
                    Conditions
                  </button>
                </>
              )}
            </div>
          </div>
        </footer>
      </div>

      <HelpCenter
        open={helpOpen}
        onClose={() => setHelpOpen(false)}
        route={route}
        onNavigate={handleSelect}
        onStartTour={(id) => setTourId(id)}
      />
      {tourId && <TutorialTour titre={TOURS[tourId].titre} steps={TOURS[tourId].steps} onClose={closeTour} />}
      {welcome && !tourId && (
        <div className="fixed left-4 bottom-4 z-[60] max-w-[340px] rounded-[22px] p-5 space-y-3 bg-white dark:bg-[#082b4f] border border-white/70 dark:border-white/15 shadow-[0_30px_60px_-20px_rgba(8,43,79,0.55)]">
          <div className="font-display text-[18px] font-extrabold text-[var(--color-text)]">Première visite ?</div>
          <p className="text-[13.5px] text-[var(--color-text-muted)] leading-snug">
            Une visite de 2 minutes vous montre le logiciel.
          </p>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => { setWelcome(false); setTourId('logiciel'); }}
              className="h-10 px-4 rounded-full bg-[#42c6ae] text-[#062a3f] text-[13px] font-bold cursor-pointer"
            >
              Lancer la visite
            </button>
            <button
              type="button"
              onClick={() => { setWelcome(false); try { localStorage.setItem('comptaplus_tour_logiciel', 'ignore'); } catch { /* ignore */ } }}
              className="h-10 px-4 rounded-full border border-[var(--color-border)] text-[13px] font-semibold text-[var(--color-text)] cursor-pointer"
            >
              Plus tard
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
