import React, { useMemo, useState } from 'react';
import { FAQ } from '../lib/faq';

interface Props {
  /** Variante sombre pour la page publique. */
  dark?: boolean;
  onContact?: () => void;
}

/** Foire aux questions : recherche, catégories et réponses dépliables. */
export function FaqPage({ dark = false }: Props) {
  const [q, setQ] = useState('');
  const [cat, setCat] = useState<string>('toutes');
  const [open, setOpen] = useState<string | null>(FAQ[0].items[0].q);
  const total = FAQ.reduce((n, g) => n + g.items.length, 0);

  const groups = useMemo(() => {
    const n = q.trim().toLowerCase();
    return FAQ.filter((g) => cat === 'toutes' || g.id === cat)
      .map((g) => ({ ...g, items: g.items.filter((i) => !n || (i.q + ' ' + i.r).toLowerCase().includes(n)) }))
      .filter((g) => g.items.length > 0);
  }, [q, cat]);

  const t = dark
    ? { title: 'text-white', muted: 'text-[#9fb4c8]', card: 'bg-white/[0.07] border-white/15', chip: 'border-white/20 text-white hover:border-[#42c6ae]', chipOn: 'bg-[#42c6ae] text-[#062a3f] border-[#42c6ae]', input: 'bg-white/[0.08] border-white/20 text-white placeholder:text-[#9fb4c8]', text: 'text-[#d6e2ee]' }
    : { title: 'text-[var(--color-text)]', muted: 'text-[var(--color-text-muted)]', card: 'bg-white/70 dark:bg-white/5 border-white/80 dark:border-white/10', chip: 'border-[var(--color-border)] text-[var(--color-text)] hover:border-[#42c6ae]', chipOn: 'bg-[#082b4f] text-white border-[#082b4f]', input: 'bg-white/70 dark:bg-white/5 border-[var(--color-border)] text-[var(--color-text)]', text: 'text-[var(--color-text)]' };

  return (
    <div className="space-y-8">
      <div className="space-y-3">
        <div className="text-[11.5px] font-bold uppercase tracking-[0.05em] text-[#0d7a68] dark:text-[#42c6ae]">{total} réponses</div>
        <h1 className={`font-display text-[clamp(2rem,4.5vw,3.4rem)] leading-[1.05] tracking-tight ${t.title}`}>
          <span className="font-light">Questions</span> <span className="font-extrabold">fréquentes</span>
        </h1>
      </div>

      <div className="flex flex-col lg:flex-row gap-4 lg:items-center">
        <label htmlFor="faq-q" className="sr-only">Rechercher dans la FAQ</label>
        <input
          id="faq-q"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Rechercher une question"
          className={`h-12 w-full lg:max-w-[360px] px-5 rounded-full border text-[14px] ${t.input}`}
        />
        <div className="flex flex-wrap gap-2" role="tablist" aria-label="Catégories">
          {[{ id: 'toutes', titre: 'Toutes' }, ...FAQ].map((g) => (
            <button
              key={g.id}
              type="button"
              role="tab"
              aria-selected={cat === g.id}
              onClick={() => setCat(g.id)}
              className={`h-10 px-4 rounded-full border text-[13px] font-semibold cursor-pointer transition-colors ${cat === g.id ? t.chipOn : t.chip}`}
            >
              {g.titre}
            </button>
          ))}
        </div>
      </div>

      <div className="space-y-8">
        {groups.map((g) => (
          <section key={g.id} className="space-y-3">
            <h2 className={`text-[12px] font-bold uppercase tracking-[0.05em] ${t.muted}`}>{g.titre}</h2>
            <div className="space-y-3">
              {g.items.map((i) => {
                const isOpen = open === i.q;
                return (
                  <div key={i.q} className={`rounded-[24px] border backdrop-blur-xl overflow-hidden transition-colors ${t.card} ${isOpen ? 'shadow-[0_24px_50px_-30px_rgba(8,43,79,0.5)]' : ''}`}>
                    <button
                      type="button"
                      aria-expanded={isOpen}
                      onClick={() => setOpen(isOpen ? null : i.q)}
                      className="w-full flex items-center justify-between gap-4 px-6 py-5 text-left cursor-pointer"
                    >
                      <span className={`font-display text-[16.5px] font-bold leading-snug ${t.title}`}>{i.q}</span>
                      <span
                        aria-hidden="true"
                        className={`shrink-0 grid place-items-center h-8 w-8 rounded-full text-[18px] leading-none transition-transform duration-300 ${isOpen ? 'rotate-45 bg-[#42c6ae] text-[#062a3f]' : 'bg-[#0b4878]/10 text-[#0b4878] dark:bg-white/10 dark:text-white'}`}
                      >
                        +
                      </span>
                    </button>
                    {isOpen && <p className={`px-6 pb-6 -mt-1 text-[14.5px] leading-relaxed max-w-[78ch] ${t.text}`}>{i.r}</p>}
                  </div>
                );
              })}
            </div>
          </section>
        ))}
        {!groups.length && <p className={`text-[14px] ${t.muted}`}>Aucune question ne correspond à cette recherche.</p>}
      </div>
    </div>
  );
}
