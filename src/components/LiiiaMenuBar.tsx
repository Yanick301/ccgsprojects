import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import type { Journal } from '../lib/types';
import type { NavigateOptions, RouteKey } from './Shell';
import { FlecheBasIcon } from './icons/ComptaIcons';
import type { RoleMembre } from '../lib/types';
import { routeAllowed } from '../lib/permissions';

interface MenuEntry {
  label: string;
  route: RouteKey;
  options?: NavigateOptions;
}

interface MenuDef {
  id: string;
  label: string;
  entries: MenuEntry[];
}

interface Props {
  route: RouteKey;
  role: RoleMembre;
  journaux: Journal[];
  onNavigate: (r: RouteKey, opts?: NavigateOptions) => void;
}

/** Menus à la Liiia COMPTA (Fichier, Définitions, Saisies, Journaux, Éditions), reliés aux pages du logiciel. */
function buildMenus(journaux: Journal[]): MenuDef[] {
  const jr: MenuEntry[] = journaux
    .filter((j) => j.actif)
    .map((j) => ({ label: `${j.code} · ${j.libelle}`, route: 'journaux' as RouteKey, options: { journalCode: j.code } }));
  return [
    {
      id: 'fichier',
      label: 'Fichier',
      entries: [
        { label: 'Accueil', route: 'dossiers' },
        { label: 'Tableau de bord', route: 'dashboard' },
        { label: 'Guide d’utilisation', route: 'guide' },
        { label: 'Questions fréquentes', route: 'faq' },
        { label: 'Abonnement', route: 'abonnement' },
        { label: 'Sauvegarde', route: 'imports', options: { importTab: 'exports' } },
        { label: 'Restauration', route: 'imports', options: { importTab: 'exports' } },
        { label: 'Paramètres', route: 'parametres' },
      ],
    },
    {
      id: 'definitions',
      label: 'Définitions',
      entries: [
        { label: 'Liste des comptes', route: 'plan' },
        { label: 'Importer les comptes', route: 'imports', options: { importTab: 'plan' } },
        { label: 'Gestion budgétaire', route: 'budget' },
        { label: 'Imputation analytique', route: 'analytique' },
        { label: 'Consolidation', route: 'consolidation' },
        { label: 'Immobilisations', route: 'immobilisations' },
        { label: 'Équipe et accès', route: 'equipe' },
      ],
    },
    {
      id: 'saisies',
      label: 'Saisies',
      entries: [
        { label: 'Écritures', route: 'saisie' },
        { label: 'Pièces comptables', route: 'pieces' },
        { label: 'Importer écritures et reports', route: 'imports', options: { importTab: 'ecritures' } },
        { label: 'Report des soldes N-1', route: 'cloture' },
        { label: 'Clôture des comptes', route: 'cloture' },
        { label: 'Audit, rapprochement, lettrage', route: 'lettrage' },
        { label: 'Contrôle interne', route: 'controle' },
      ],
    },
    {
      id: 'journaux',
      label: 'Journaux',
      entries: jr.length ? jr : [{ label: 'Tous les journaux', route: 'journaux' }],
    },
    {
      id: 'editions',
      label: 'Éditions',
      entries: [
        { label: 'Journaux', route: 'journaux' },
        { label: 'Grand livre', route: 'grand-livre' },
        { label: 'Balance', route: 'balance' },
        { label: 'États budgétaires', route: 'budget' },
        { label: 'États financiers', route: 'etats' },
        { label: 'Fichier d’écritures (FEC)', route: 'imports', options: { importTab: 'exports' } },
        { label: 'États d’audit', route: 'audit' },
      ],
    },
  ];
}

const MENU_ROUTES: Record<string, RouteKey[]> = {
  fichier: ['dossiers', 'dashboard', 'guide', 'faq', 'abonnement', 'parametres'],
  definitions: ['plan', 'budget', 'analytique', 'consolidation', 'immobilisations', 'equipe'],
  saisies: ['saisie', 'pieces', 'cloture', 'lettrage', 'controle'],
  journaux: ['journaux'],
  editions: ['grand-livre', 'balance', 'etats', 'audit'],
};

const isDark = () => typeof document !== 'undefined' && document.documentElement.classList.contains('dark');

export function LiiiaMenuBar({ route, role, journaux, onNavigate }: Props) {
  const [open, setOpen] = useState<string | null>(null);
  const [pos, setPos] = useState<{ left: number; top: number }>({ left: 0, top: 0 });
  const menuRef = useRef<HTMLDivElement>(null);
  const ref = useRef<HTMLDivElement>(null);
  const menus = buildMenus(journaux)
    .map((m) => ({ ...m, entries: m.entries.filter((e) => routeAllowed(role, e.route, e.options)) }))
    .filter((m) => m.entries.length > 0);

  useEffect(() => {
    const onDown = (e: MouseEvent) => {
      const t = e.target as Node;
      if (ref.current && !ref.current.contains(t) && !(menuRef.current && menuRef.current.contains(t))) setOpen(null);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(null);
    };
    document.addEventListener('mousedown', onDown);
    window.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      window.removeEventListener('keydown', onKey);
    };
  }, []);

  return (
    <nav
      ref={ref}
      aria-label="Menus du logiciel"
      className="hidden lg:flex items-center gap-0.5 min-w-0"
    >
      {menus.map((m) => {
        const active = (MENU_ROUTES[m.id] ?? []).includes(route);
        const isOpen = open === m.id;
        return (
          <div key={m.id} className="relative" onMouseEnter={(ev) => {
            if (open) {
              const r = (ev.currentTarget as HTMLElement).getBoundingClientRect();
              setPos({ left: r.left, top: r.bottom + 8 });
              setOpen(m.id);
            }
          }}>
            <button
              type="button"
              aria-haspopup="menu"
              aria-expanded={isOpen}
              onClick={(ev) => {
                const r = (ev.currentTarget as HTMLElement).getBoundingClientRect();
                setPos({ left: r.left, top: r.bottom + 8 });
                setOpen(isOpen ? null : m.id);
              }}
              className={`h-9 inline-flex items-center gap-1.5 px-4 rounded-full text-[13px] font-semibold transition-colors cursor-pointer ${
                isOpen || active
                  ? 'bg-[#082b4f] text-white shadow-[0_8px_20px_-10px_rgba(8,43,79,0.8)]'
                  : 'text-[var(--color-text)] hover:bg-[#0b4878]/10 dark:hover:bg-white/10'
              }`}
            >
              {m.label}
              <FlecheBasIcon className={`w-3 h-3 transition-transform ${isOpen ? 'rotate-180' : ''}`} />
            </button>
          </div>
        );
      })}
      {open &&
        createPortal(
          <div
            ref={menuRef}
            role="menu"
            style={{ position: 'fixed', left: pos.left, top: pos.top, width: 270, backgroundColor: isDark() ? 'rgb(8,43,79)' : 'rgb(255,255,255)' }}
            className="z-[70] min-w-[250px] rounded-[20px] p-2 border border-[#c4cfda] dark:border-white/15 shadow-[0_30px_60px_-24px_rgba(8,43,79,0.55)]"
          >
            {menus
              .find((x) => x.id === open)!
              .entries.map((e) => (
                <button
                  key={e.label}
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setOpen(null);
                    onNavigate(e.route, e.options);
                  }}
                  className="w-full text-left px-3.5 py-2.5 rounded-[12px] text-[13px] text-[var(--color-text)] hover:bg-[#0b4878]/10 dark:hover:bg-white/10 cursor-pointer transition-colors"
                >
                  {e.label}
                </button>
              ))}
          </div>,
          document.body
        )}
    </nav>
  );
}
