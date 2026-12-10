import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import type { DossierBundle, DossierSummary } from '../api';
import { SPRING_LIQUID } from '../design/tokens';
import type { NavigateOptions, RouteKey } from './Shell';
import {
  AbonnementIcon,
  AnalytiqueIcon,
  AuditIcon,
  BalanceIcon,
  BilanIcon,
  BudgetIcon,
  DossierIcon,
  EcritureIcon,
  EquipeIcon,
  ExerciceClosIcon,
  FermerIcon,
  FlecheDroiteIcon,
  GrandLivreIcon,
  ImmobilisationIcon,
  ImportIcon,
  InstallationIcon,
  JournalIcon,
  LettrageIcon,
  LuneIcon,
  PedagogieIcon,
  PieceIcon,
  PlanComptableIcon,
  RechercheIcon,
  ReglagesIcon,
  SoleilIcon,
  BouclierIcon,
  ConsolidationIcon,
  DashboardIcon,
} from './icons/ComptaIcons';

export interface CommandItem {
  id: string;
  category: string;
  label: string;
  hint: string;
  keywords: string;
  icon: React.ComponentType<{ className?: string }>;
  onSelect: () => void;
}

interface CommandPaletteProps {
  open: boolean;
  onClose: () => void;
  onNavigate: (r: RouteKey, opts?: NavigateOptions) => void;
  dossiers: DossierSummary[];
  onSelectDossier: (id: string) => void;
  bundle: DossierBundle | null;
  isDark: boolean;
  onToggleTheme: () => void;
}

export function CommandPalette({
  open,
  onClose,
  onNavigate,
  dossiers,
  onSelectDossier,
  bundle,
  isDark,
  onToggleTheme,
}: CommandPaletteProps) {
  const [query, setQuery] = useState('');
  const [cursor, setCursor] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) {
      setQuery('');
      setCursor(0);
      setTimeout(() => inputRef.current?.focus(), 40);
    }
  }, [open]);

  const items = useMemo<CommandItem[]>(() => {
    const go = (r: RouteKey, opts?: NavigateOptions) => () => {
      onNavigate(r, opts);
      onClose();
    };

    const routeItems: CommandItem[] = [
      { id: 'r-dash', category: 'Écrans', label: 'Tableau de bord', hint: 'Indicateurs et activité du dossier', keywords: 'accueil kpi synthese', icon: DashboardIcon, onSelect: go('dashboard') },
      { id: 'r-saisie', category: 'Écrans', label: 'Saisie des écritures', hint: 'Nouvelle pièce en partie double', keywords: 'ecriture journal debit credit', icon: EcritureIcon, onSelect: go('saisie') },
      { id: 'r-pieces', category: 'Écrans', label: 'Pièces justificatives', hint: 'Factures et documents rattachés', keywords: 'facture justificatif pdf', icon: PieceIcon, onSelect: go('pieces') },
      { id: 'r-journaux', category: 'Écrans', label: 'Journaux auxiliaires', hint: 'AC, VT, BQ, CA, OD', keywords: 'achats ventes banque caisse', icon: JournalIcon, onSelect: go('journaux') },
      { id: 'r-plan', category: 'Écrans', label: 'Plan comptable', hint: 'Classes 1 à 9 SYSCOHADA / SYSCEBNL', keywords: 'comptes classes syscohada ohada syscebnl', icon: PlanComptableIcon, onSelect: go('plan') },
      { id: 'r-gl', category: 'Écrans', label: 'Grand livre', hint: 'Mouvements détaillés par compte', keywords: 'grand livre historique compte', icon: GrandLivreIcon, onSelect: go('grand-livre') },
      { id: 'r-bal', category: 'Écrans', label: 'Balance générale', hint: 'Soldes débiteurs, créditeurs et âgée', keywords: 'balance agee soldes', icon: BalanceIcon, onSelect: go('balance') },
      { id: 'r-etats', category: 'Écrans', label: 'États financiers', hint: 'Bilan, Compte de résultat, TFT, TVA & Notes', keywords: 'bilan resultat tft tva liasse syscebnl', icon: BilanIcon, onSelect: go('etats') },
      { id: 'r-lettrage', category: 'Écrans', label: 'Lettrage & rapprochement', hint: 'Tiers, banque et caisse', keywords: 'tresorerie banque rapprochement tiers', icon: LettrageIcon, onSelect: go('lettrage') },
      { id: 'r-immos', category: 'Écrans', label: 'Immobilisations', hint: 'Fiches, amortissements et cessions', keywords: 'actifs amortissement dotation', icon: ImmobilisationIcon, onSelect: go('immobilisations') },
      { id: 'r-budget', category: 'Écrans', label: 'Budget', hint: 'Prévisions et réalisations', keywords: 'budget prevu realise', icon: BudgetIcon, onSelect: go('budget') },
      { id: 'r-ana', category: 'Écrans', label: 'Comptabilité analytique', hint: 'Projets, sections et bailleurs', keywords: 'projets sections bailleurs analytique', icon: AnalytiqueIcon, onSelect: go('analytique') },
      { id: 'r-cloture', category: 'Écrans', label: 'Clôture d’exercice', hint: 'À-nouveaux et verrouillage N', keywords: 'cloture exercice reports', icon: ExerciceClosIcon, onSelect: go('cloture') },
      { id: 'r-controle', category: 'Écrans', label: 'Contrôle interne', hint: 'Détection d’anomalies et doublons', keywords: 'anomalies doublons audit', icon: BouclierIcon, onSelect: go('controle') },
      { id: 'r-conso', category: 'Écrans', label: 'Consolidation multi-entités', hint: 'Cumul et éliminations', keywords: 'groupe cumul multi entites', icon: ConsolidationIcon, onSelect: go('consolidation') },
      { id: 'r-imports', category: 'Écrans', label: 'Imports & passerelles', hint: 'Hypersoft, Perfecto, Sage, FEC', keywords: 'import export fec hypersoft perfecto sage', icon: ImportIcon, onSelect: go('imports') },
      { id: 'r-equipe', category: 'Écrans', label: 'Équipe et rôles', hint: 'Administration, Collaboration, Inspection', keywords: 'equipe roles sous comptes', icon: EquipeIcon, onSelect: go('equipe') },
      { id: 'r-audit', category: 'Administration', label: 'Journal d’audit', hint: 'Traçabilité horodatée des actions', keywords: 'audit trace historique', icon: AuditIcon, onSelect: go('audit') },
      { id: 'r-abo', category: 'Administration', label: 'Abonnement & facturation', hint: 'Formules et factures', keywords: 'abonnement tarif facture plan', icon: AbonnementIcon, onSelect: go('abonnement') },
      { id: 'r-param', category: 'Administration', label: 'Paramètres du logiciel', hint: 'Apparence, verre liquide et entité', keywords: 'parametres theme sombre verre', icon: ReglagesIcon, onSelect: go('parametres') },
      { id: 'r-install', category: 'Administration', label: 'Installation de l’application', hint: 'Installer sur bureau ou mobile', keywords: 'pwa installer mobile android iphone', icon: InstallationIcon, onSelect: go('installation') },
      { id: 'r-guide', category: 'Écrans', label: 'Guide pratique interactif', hint: 'Apprendre la partie double', keywords: 'aide tutoriel guide debutant', icon: PedagogieIcon, onSelect: go('guide') },
      { id: 'r-dossiers', category: 'Dossiers', label: 'Tous les dossiers', hint: 'Créer ou basculer d’entité', keywords: 'dossiers entites creer', icon: DossierIcon, onSelect: go('dossiers') },
    ];

    const actionItems: CommandItem[] = [
      {
        id: 'act-theme',
        category: 'Actions rapides',
        label: isDark ? 'Passer en mode clair' : 'Passer en mode sombre',
        hint: 'Basculer le thème visuel CCGS',
        keywords: 'theme clair sombre dark light',
        icon: isDark ? SoleilIcon : LuneIcon,
        onSelect: () => {
          onToggleTheme();
          onClose();
        },
      },
    ];

    const dossierItems: CommandItem[] = dossiers.map((d) => ({
      id: `dos-${d.id}`,
      category: 'Dossiers accessibles',
      label: d.nom,
      hint: `${d.referentiel.toUpperCase()} · ${d.pays}`,
      keywords: `${d.nom} ${d.referentiel} ${d.pays}`,
      icon: DossierIcon,
      onSelect: () => {
        onSelectDossier(d.id);
        onClose();
      },
    }));

    const q = query.trim().toLowerCase();
    const compteItems: CommandItem[] =
      q.length >= 2 && bundle
        ? bundle.comptes
            .filter(
              (c) =>
                c.numero.toLowerCase().includes(q) ||
                c.libelle.toLowerCase().includes(q)
            )
            .slice(0, 8)
            .map((c) => ({
              id: `cpt-${c.id}`,
              category: 'Comptes du dossier actif',
              label: `${c.numero} — ${c.libelle}`,
              hint: `Classe ${c.classe} · ${c.sensNormal}`,
              keywords: `${c.numero} ${c.libelle}`,
              icon: PlanComptableIcon,
              onSelect: go('grand-livre'),
            }))
        : [];

    const all = [...actionItems, ...routeItems, ...dossierItems, ...compteItems];
    if (!q) return all.slice(0, 14);
    return all.filter((it) =>
      `${it.label} ${it.hint} ${it.keywords}`.toLowerCase().includes(q)
    );
  }, [bundle, dossiers, isDark, onClose, onNavigate, onSelectDossier, onToggleTheme, query]);

  useEffect(() => {
    setCursor(0);
  }, [query]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        setCursor((c) => (items.length ? (c + 1) % items.length : 0));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setCursor((c) => (items.length ? (c - 1 + items.length) % items.length : 0));
      } else if (e.key === 'Enter' && items[cursor]) {
        e.preventDefault();
        items[cursor].onSelect();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [cursor, items, onClose, open]);

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-50 flex items-start justify-center pt-[10vh] px-4">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 bg-[#061f3a]/60 backdrop-blur-sm"
          />
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label="Recherche rapide dans le logiciel"
            initial={{ opacity: 0, scale: 0.96, y: -12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: -12 }}
            transition={SPRING_LIQUID}
            className="relative z-10 w-full max-w-2xl liquid-glass-4 liquid-rim rounded-[24px] overflow-hidden"
          >
            <div className="flex items-center gap-3 px-5 py-4 border-b border-[var(--color-border)]">
              <RechercheIcon className="w-5 h-5 text-[#0b4878] dark:text-[#42c6ae] shrink-0" />
              <div className="flex-1">
                <label htmlFor="cmd-palette-input" className="sr-only">
                  Rechercher un écran, un dossier ou un numéro de compte
                </label>
                <input
                  id="cmd-palette-input"
                  ref={inputRef}
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  className="w-full bg-transparent text-[15px] text-[var(--color-text)] focus:outline-none"
                />
                {!query && (
                  <span className="pointer-events-none block -mt-5 text-[14px] text-[var(--color-text-muted)]">
                    Rechercher un écran, un dossier ou un compte…
                  </span>
                )}
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Fermer la recherche"
                className="h-8 w-8 rounded-full inline-flex items-center justify-center hover:bg-[#0b4878]/10 dark:hover:bg-white/10"
              >
                <FermerIcon className="w-4 h-4" />
              </button>
            </div>

            <div className="max-h-[55vh] overflow-y-auto p-2.5 space-y-1">
              {items.length === 0 ? (
                <div className="py-10 text-center text-[13.5px] text-[var(--color-text-muted)]">
                  Aucun résultat correspondant.
                </div>
              ) : (
                items.map((item, idx) => {
                  const Icon = item.icon;
                  const active = idx === cursor;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onMouseEnter={() => setCursor(idx)}
                      onClick={item.onSelect}
                      className={`w-full flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-[14px] text-left transition-colors cursor-pointer ${
                        active
                          ? 'bg-[#0b4878] text-white dark:bg-[#42c6ae] dark:text-[#062a3f]'
                          : 'text-[var(--color-text)] hover:bg-[#0b4878]/8 dark:hover:bg-white/8'
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <Icon className="w-4 h-4 shrink-0" />
                        <div className="min-w-0">
                          <div className="text-[13.5px] font-semibold truncate">{item.label}</div>
                          <div
                            className={`text-[11.5px] truncate ${
                              active ? 'opacity-85' : 'text-[var(--color-text-muted)]'
                            }`}
                          >
                            {item.category} · {item.hint}
                          </div>
                        </div>
                      </div>
                      <FlecheDroiteIcon className="w-4 h-4 shrink-0 opacity-70" />
                    </button>
                  );
                })
              )}
            </div>

            <div className="px-5 py-2.5 border-t border-[var(--color-border)] flex items-center justify-between text-[11.5px] text-[var(--color-text-muted)]">
              <span>Flèches haut/bas pour parcourir · Entrée pour ouvrir</span>
              <span className="font-mono-num">Échap</span>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
