import React, { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { HeroGlassPlus3D } from './ComptaVisuals';

/** Écritures d'exemple qui défilent (partie double équilibrée). */
const ECRITURES = [
  { j: 'AC', lib: 'Achat de marchandises', l: [['601', 'Achats', 100000, 0], ['4452', 'TVA récupérable', 18000, 0], ['401', 'Fournisseurs', 0, 118000]] },
  { j: 'VT', lib: 'Facture client 2026-014', l: [['411', 'Clients', 236000, 0], ['701', 'Ventes', 0, 200000], ['4431', 'TVA facturée', 0, 36000]] },
  { j: 'BQ', lib: 'Règlement fournisseur', l: [['401', 'Fournisseurs', 118000, 0], ['521', 'Banque', 0, 118000]] },
  { j: 'OD', lib: 'Dotation amortissement', l: [['681', 'Dotations', 200000, 0], ['2844', 'Amort. matériel', 0, 200000]] },
  { j: 'BQ', lib: 'Encaissement client', l: [['521', 'Banque', 236000, 0], ['411', 'Clients', 0, 236000]] },
] as const;

const fmt = (n: number) => n.toLocaleString('fr-FR').replace(/ /g, ' ');

const CHARTS = [
  [18, 26, 22, 34, 30, 44, 40, 52, 48, 60, 58, 72],
  [30, 24, 34, 28, 42, 38, 50, 46, 58, 54, 66, 78],
];

function pathOf(pts: number[], w: number, h: number) {
  const step = w / (pts.length - 1);
  const y = (v: number) => h - (v / 90) * h;
  let d = `M0 ${y(pts[0])}`;
  for (let i = 1; i < pts.length; i++) {
    const x0 = (i - 1) * step, x1 = i * step, cx = (x0 + x1) / 2;
    d += ` C${cx} ${y(pts[i - 1])} ${cx} ${y(pts[i])} ${x1} ${y(pts[i])}`;
  }
  return d;
}

function useTick(ms: number) {
  const [n, setN] = useState(0);
  useEffect(() => {
    const t = setInterval(() => setN((x) => x + 1), ms);
    return () => clearInterval(t);
  }, [ms]);
  return n;
}

function Ring({ pct }: { pct: number }) {
  const r = 20, c = 2 * Math.PI * r;
  return (
    <svg width="54" height="54" viewBox="0 0 54 54" aria-hidden>
      <circle cx="27" cy="27" r={r} fill="none" stroke="rgba(255,255,255,.14)" strokeWidth="5" />
      <motion.circle cx="27" cy="27" r={r} fill="none" stroke="#42c6ae" strokeWidth="5" strokeLinecap="round"
        strokeDasharray={c} initial={{ strokeDashoffset: c }} animate={{ strokeDashoffset: c * (1 - pct) }}
        transition={{ duration: 1.6, ease: [0.22, 1, 0.36, 1] }} transform="rotate(-90 27 27)" />
      <text x="27" y="31" textAnchor="middle" fontSize="11" fontWeight="800" fill="#fff">{Math.round(pct * 100)}%</text>
    </svg>
  );
}

export function HeroFinanceScene({ pointerX = 0, pointerY = 0 }: { pointerX?: number; pointerY?: number }) {
  const tick = useTick(2800);
  const stream = useMemo(
    () => [0, 1, 2].map((k) => ECRITURES[(tick + 3 - k + ECRITURES.length * 3) % ECRITURES.length]).map((e, k) => ({ e, key: tick - k })),
    [tick]
  );
  const chart = CHARTS[tick % 2];
  const tva = 1_240_000 + (tick % 9) * 38_500;
  const resultat = 5_530_000 + (tick % 7) * 120_000;

  return (
    <div className="relative w-[600px] max-w-full h-[470px] select-none">
      <style>{`
        .fx-glass{background:linear-gradient(135deg,rgba(255,255,255,.24),rgba(255,255,255,.07) 38%,rgba(66,198,174,.12) 100%);
          -webkit-backdrop-filter:blur(26px) saturate(1.8) brightness(1.1);backdrop-filter:blur(26px) saturate(1.8) brightness(1.1);
          border:1px solid rgba(255,255,255,.3);
          box-shadow:inset 0 1.5px 0 rgba(255,255,255,.6),inset 0 -24px 44px rgba(8,43,79,.28),inset 0 0 0 1px rgba(255,255,255,.06),0 34px 80px -22px rgba(0,0,0,.6);overflow:hidden}
        .fx-glass::before{content:"";position:absolute;inset:0;pointer-events:none;background:linear-gradient(115deg,transparent 30%,rgba(255,255,255,.34) 46%,transparent 58%);transform:translateX(-120%);animation:fx-sweep 7s ease-in-out infinite}
        .fx-glass::after{content:"";position:absolute;left:8%;right:8%;top:0;height:1px;background:linear-gradient(90deg,transparent,rgba(255,255,255,.95),transparent);pointer-events:none}
        @keyframes fx-sweep{0%,55%{transform:translateX(-120%)}100%{transform:translateX(120%)}}
        @keyframes fx-bob{0%,100%{translate:0 0}50%{translate:0 -10px}}
        @keyframes fx-draw{from{stroke-dashoffset:420}to{stroke-dashoffset:0}}
        @keyframes fx-pulse{0%,100%{opacity:.5;transform:scale(1)}50%{opacity:1;transform:scale(1.5)}}
        @media (prefers-reduced-motion:reduce){.fx-glass::before,.fx-anim{animation:none!important}}
      `}</style>

      {/* Objet « + » en verre, derrière le panneau (le verre le réfracte) */}
      <motion.div className="absolute -top-6 right-0 scale-[.78] origin-top-right" animate={{ x: pointerX * 14, y: pointerY * 10 }} transition={{ type: 'spring', stiffness: 60, damping: 16 }}>
        <HeroGlassPlus3D pointerX={pointerX} pointerY={pointerY} />
      </motion.div>

      {/* Panneau principal : journal en direct + courbe de trésorerie */}
      <motion.div
        className="fx-glass absolute left-0 top-[62px] w-[408px] rounded-[26px] p-5"
        animate={{ x: pointerX * -8, y: pointerY * -6, rotateY: pointerX * -3 }}
        transition={{ type: 'spring', stiffness: 70, damping: 18 }}
        style={{ transformPerspective: 900 }}
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.05em] text-[#9fe7d8]">
            <span className="fx-anim h-2 w-2 rounded-full bg-[#42c6ae]" style={{ animation: 'fx-pulse 1.8s ease-in-out infinite' }} />
            Journal en direct
          </div>
          <span className="rounded-full bg-white/12 px-2.5 py-1 text-[10.5px] font-semibold text-white/80">Exemple · XOF</span>
        </div>

        <div className="mt-3 space-y-2.5 h-[176px] overflow-hidden">
          <AnimatePresence initial={false} mode="popLayout">
            {stream.map(({ e, key }, idx) => (
              <motion.div key={key} layout initial={{ opacity: 0, y: -22, scale: 0.97 }} animate={{ opacity: idx === 0 ? 1 : 0.62 - idx * 0.12, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 18 }} transition={{ type: 'spring', stiffness: 160, damping: 20 }}
                className="rounded-2xl bg-[#061f3a]/45 border border-white/12 px-3.5 py-2.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="rounded-md bg-[#42c6ae]/25 px-1.5 py-0.5 text-[10px] font-extrabold text-[#9fe7d8]">{e.j}</span>
                    <span className="truncate text-[12.5px] font-semibold text-white">{e.lib}</span>
                  </div>
                  <span className="shrink-0 text-[10.5px] font-bold text-[#42c6ae]">✓ équilibrée</span>
                </div>
                {idx === 0 && (
                  <div className="mt-1.5 grid grid-cols-[34px_1fr_auto_auto] gap-x-3 gap-y-0.5 text-[11px] font-mono-num text-white/85">
                    {e.l.map((l) => (
                      <React.Fragment key={l[0]}>
                        <span className="text-white/55">{l[0]}</span>
                        <span className="truncate text-white/75">{l[1]}</span>
                        <span className="text-right w-[68px]">{l[2] ? fmt(l[2]) : ''}</span>
                        <span className="text-right w-[68px]">{l[3] ? fmt(l[3]) : ''}</span>
                      </React.Fragment>
                    ))}
                  </div>
                )}
              </motion.div>
            ))}
          </AnimatePresence>
        </div>

        <div className="mt-3 flex items-end justify-between gap-4">
          <div>
            <div className="text-[10.5px] font-bold uppercase tracking-[0.05em] text-white/60">Trésorerie</div>
            <div className="font-mono-num text-[22px] font-extrabold text-white leading-tight">{fmt(4_670_000 + (tick % 7) * 95_000)}</div>
          </div>
          <svg key={tick % 2} width="190" height="64" viewBox="0 0 190 64" className="overflow-visible" aria-hidden>
            <defs>
              <linearGradient id="fx-area" x1="0" x2="0" y1="0" y2="1">
                <stop offset="0" stopColor="#42c6ae" stopOpacity=".45" /><stop offset="1" stopColor="#42c6ae" stopOpacity="0" />
              </linearGradient>
            </defs>
            <path d={`${pathOf(chart, 190, 64)} L190 64 L0 64 Z`} fill="url(#fx-area)" />
            <path d={pathOf(chart, 190, 64)} fill="none" stroke="#42c6ae" strokeWidth="2.4" strokeLinecap="round" className="fx-anim"
              strokeDasharray="420" style={{ animation: 'fx-draw 1.8s ease-out both' }} />
            <circle cx="190" cy={64 - (chart[chart.length - 1] / 90) * 64} r="4" fill="#fff" stroke="#42c6ae" strokeWidth="2" />
          </svg>
        </div>
      </motion.div>

      {/* Carte : Bilan Actif = Passif */}
      <motion.div className="fx-glass fx-anim absolute right-0 top-[176px] w-[200px] rounded-[24px] p-4" style={{ animation: 'fx-bob 6.5s ease-in-out infinite' }}
        animate={{ x: pointerX * 14, y: pointerY * 8 }} transition={{ type: 'spring', stiffness: 70, damping: 18 }}>
        <div className="text-[10.5px] font-bold uppercase tracking-[0.05em] text-white/65">Bilan SYSCOHADA</div>
        <div className="mt-2 flex items-center gap-3">
          <Ring pct={1} />
          <div className="text-[12px] leading-snug text-white">
            <div className="font-mono-num font-bold whitespace-nowrap text-[11px]">Actif {fmt(17_180_000)}</div>
            <div className="font-mono-num font-bold text-[#9fe7d8] whitespace-nowrap text-[11px]">Passif {fmt(17_180_000)}</div>
          </div>
        </div>
        <div className="mt-2 text-[11px] font-semibold text-[#42c6ae]">Écart : 0</div>
      </motion.div>

      {/* Carte : TVA à reverser */}
      <motion.div className="fx-glass fx-anim absolute right-2 bottom-[6px] w-[208px] rounded-[24px] p-4" style={{ animation: 'fx-bob 7.5s ease-in-out -2s infinite' }}
        animate={{ x: pointerX * 10, y: pointerY * 12 }} transition={{ type: 'spring', stiffness: 70, damping: 18 }}>
        <div className="text-[10.5px] font-bold uppercase tracking-[0.05em] text-white/65">TVA à reverser</div>
        <div className="mt-1 font-mono-num text-[20px] font-extrabold text-white">{fmt(tva)}</div>
        <div className="mt-1 text-[11px] text-white/70">Collectée − déductible</div>
      </motion.div>

      {/* Carte : Résultat + lettrage */}
      <motion.div className="fx-glass fx-anim absolute left-6 bottom-0 flex items-center gap-3 rounded-full pl-4 pr-5 py-2.5" style={{ animation: 'fx-bob 8s ease-in-out -4s infinite' }}
        animate={{ x: pointerX * -10, y: pointerY * 8 }} transition={{ type: 'spring', stiffness: 70, damping: 18 }}>
        <span className="grid h-7 w-7 place-items-center rounded-full bg-[#42c6ae] text-[13px] font-black text-[#062a3f]">+</span>
        <div className="leading-tight whitespace-nowrap">
          <div className="text-[10px] font-bold uppercase tracking-[0.05em] text-white/65">Résultat provisoire</div>
          <div className="font-mono-num text-[14px] font-extrabold text-white">{fmt(resultat)}</div>
        </div>
      </motion.div>
    </div>
  );
}
