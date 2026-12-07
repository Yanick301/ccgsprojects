import React, { useMemo, useState } from 'react';
import { GlassDrawer } from './glass/GlassKit';
import { HELP, type TourId } from '../lib/tutorial';
import type { RouteKey, NavigateOptions } from './Shell';

interface Props {
  open: boolean;
  onClose: () => void;
  route: RouteKey;
  onNavigate: (r: RouteKey, o?: NavigateOptions) => void;
  onStartTour: (id: TourId) => void;
}

const MENUS = ['Fichier', 'Définitions', 'Saisies', 'Journaux', 'Éditions'] as const;

/** Centre d'aide : une fiche détaillée par page, avec accès aux visites guidées. */
export function HelpCenter({ open, onClose, route, onNavigate, onStartTour }: Props) {
  const [q, setQ] = useState('');
  const [openRoute, setOpenRoute] = useState<RouteKey | null>(null);
  const current = HELP.find((h) => h.route === route);
  const list = useMemo(() => {
    const n = q.trim().toLowerCase();
    return HELP.filter((h) => !n || (h.titre + ' ' + h.but + ' ' + h.etapes.join(' ') + ' ' + h.astuces.join(' ')).toLowerCase().includes(n));
  }, [q]);

  return (
    <GlassDrawer open={open} onClose={onClose} title="Aide et tutoriel">
      <div className="space-y-6 pb-8">
        <div className="grid grid-cols-1 gap-2.5">
          <button type="button" onClick={() => { onClose(); onStartTour('logiciel'); }} className="text-left rounded-[20px] p-4 bg-[#082b4f] text-white cursor-pointer">
            <div className="font-display font-bold text-[16px]">Lancer la visite guidée</div>
            <div className="text-[12.5px] text-[#c5d4e3] mt-0.5">Présente chaque zone du logiciel en 2 minutes.</div>
          </button>
          {current && (
            <button type="button" onClick={() => setOpenRoute(current.route)} className="text-left rounded-[20px] p-4 bg-[#42c6ae]/20 text-[var(--color-text)] cursor-pointer">
              <div className="font-display font-bold text-[16px]">Aide : {current.titre}</div>
              <div className="text-[12.5px] text-[var(--color-text-muted)] mt-0.5">{current.but}</div>
            </button>
          )}
        </div>

        <div>
          <label htmlFor="aide-q" className="sr-only">Rechercher dans l’aide</label>
          <input
            id="aide-q"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Rechercher dans l’aide"
            className="w-full h-12 px-4 rounded-[18px] border border-[var(--color-border)] bg-white/70 dark:bg-white/5 text-[14px] text-[var(--color-text)]"
          />
        </div>

        {MENUS.map((m) => {
          const items = list.filter((h) => h.menu === m);
          if (!items.length) return null;
          return (
            <section key={m} className="space-y-2">
              <h3 className="text-[11px] font-bold uppercase tracking-[0.05em] text-[#0d7a68] dark:text-[#42c6ae]">Menu {m}</h3>
              {items.map((h) => {
                const isOpen = openRoute === h.route;
                return (
                  <div key={h.route} className="rounded-[20px] border border-[var(--color-border)] bg-white/60 dark:bg-white/5 overflow-hidden">
                    <button
                      type="button"
                      aria-expanded={isOpen}
                      onClick={() => setOpenRoute(isOpen ? null : h.route)}
                      className="w-full text-left px-4 py-3.5 flex items-center justify-between gap-3 cursor-pointer"
                    >
                      <span>
                        <span className="block font-bold text-[14.5px] text-[var(--color-text)]">{h.titre}</span>
                        <span className="block text-[12.5px] text-[var(--color-text-muted)]">{h.but}</span>
                      </span>
                      <span className={`text-[var(--color-text-muted)] transition-transform ${isOpen ? 'rotate-180' : ''}`} aria-hidden="true">⌄</span>
                    </button>
                    {isOpen && (
                      <div className="px-4 pb-4 space-y-4 text-[13.5px] text-[var(--color-text)]">
                        <div>
                          <div className="text-[11px] font-bold uppercase tracking-[0.05em] text-[var(--color-text-muted)] mb-1.5">Étapes</div>
                          <ol className="space-y-2 list-decimal pl-5 marker:text-[#0d7a68] marker:font-bold">
                            {h.etapes.map((e) => <li key={e} className="pl-1 leading-snug">{e}</li>)}
                          </ol>
                        </div>
                        <div>
                          <div className="text-[11px] font-bold uppercase tracking-[0.05em] text-[var(--color-text-muted)] mb-1.5">À savoir</div>
                          <ul className="space-y-1.5">
                            {h.astuces.map((a) => (
                              <li key={a} className="flex gap-2.5 leading-snug">
                                <span className="mt-[7px] h-1.5 w-1.5 rounded-full bg-[#42c6ae] shrink-0" aria-hidden="true" />
                                <span>{a}</span>
                              </li>
                            ))}
                          </ul>
                        </div>
                        <button
                          type="button"
                          onClick={() => { onClose(); onNavigate(h.route); }}
                          className="h-10 px-4 rounded-full bg-[#082b4f] dark:bg-[#42c6ae] text-white dark:text-[#062a3f] text-[13px] font-bold cursor-pointer"
                        >
                          Ouvrir cette page
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </section>
          );
        })}
        {!list.length && <p className="text-[13.5px] text-[var(--color-text-muted)]">Aucun résultat pour cette recherche.</p>}
      </div>
    </GlassDrawer>
  );
}
