import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import type { TourStep } from '../lib/tutorial';

interface Props {
  titre: string;
  steps: TourStep[];
  onClose: (finished: boolean) => void;
}

interface Box { top: number; left: number; width: number; height: number }

const PAD = 8;
const CARD_W = 400;
const CONFETTI = ['#42c6ae', '#0b4878', '#f23436', '#82e0cf', '#1d6fb0', '#ffb4b8'];

function Mark({ size = 56 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true">
      <defs>
        <linearGradient id="tm-a" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#42c6ae" /><stop offset="1" stopColor="#0b4878" /></linearGradient>
      </defs>
      <rect x="23" y="6" width="18" height="52" rx="9" fill="url(#tm-a)" />
      <rect x="6" y="23" width="52" height="18" rx="9" fill="url(#tm-a)" opacity="0.92" />
      <circle cx="49" cy="14" r="5" fill="#f23436" />
    </svg>
  );
}

/** Met en gras le libellé avant « : » dans un point de liste. */
function Point({ text }: { text: string }) {
  const i = text.indexOf(' : ');
  return (
    <li className="flex gap-3 items-start rounded-[16px] bg-[#0b4878]/[0.06] dark:bg-white/[0.07] px-3.5 py-2.5">
      <span className="mt-[2px] grid place-items-center h-5 w-5 rounded-full bg-[#42c6ae] text-[#062a3f] shrink-0" aria-hidden="true">
        <svg width="11" height="11" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M2.5 6.4 5 8.8 9.5 3.6" /></svg>
      </span>
      <span className="text-[13.5px] leading-snug">
        {i > 0 && i < 40 ? (<><strong className="font-bold">{text.slice(0, i)}</strong>{text.slice(i)}</>) : text}
      </span>
    </li>
  );
}

/** Visite guidée : met un élément en lumière et explique chaque étape. */
export function TutorialTour({ titre, steps, onClose }: Props) {
  const total = steps.length;
  const [idx, setIdx] = useState(0);
  const [box, setBox] = useState<Box | null>(null);
  const [vw, setVw] = useState(typeof window === 'undefined' ? 1200 : window.innerWidth);
  const [vh, setVh] = useState(typeof window === 'undefined' ? 800 : window.innerHeight);
  const cardRef = useRef<HTMLDivElement>(null);
  const done = idx >= total; // écran de fin
  const step = steps[Math.min(idx, total - 1)];
  const hero = done || (idx === 0 && !step.selector);

  const measure = useCallback(() => {
    setVw(window.innerWidth);
    setVh(window.innerHeight);
    if (done || !step.selector) { setBox(null); return; }
    const el = document.querySelector(step.selector) as HTMLElement | null;
    if (!el || (el.offsetParent === null && getComputedStyle(el).position !== 'fixed')) { setBox(null); return; }
    const r = el.getBoundingClientRect();
    setBox({ top: r.top - PAD, left: r.left - PAD, width: r.width + PAD * 2, height: r.height + PAD * 2 });
  }, [step, done]);

  useLayoutEffect(() => {
    if (!done && step.selector) {
      (document.querySelector(step.selector) as HTMLElement | null)?.scrollIntoView({ block: 'center', behavior: 'auto' });
    }
    measure();
    const t = setTimeout(measure, 120);
    return () => clearTimeout(t);
  }, [idx, measure, step.selector, done]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose(done);
      if (e.key === 'ArrowRight') setIdx((i) => Math.min(i + 1, total));
      if (e.key === 'ArrowLeft') setIdx((i) => Math.max(i - 1, 0));
    };
    window.addEventListener('keydown', onKey);
    window.addEventListener('resize', measure);
    window.addEventListener('scroll', measure, true);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('resize', measure);
      window.removeEventListener('scroll', measure, true);
    };
  }, [measure, onClose, total, done]);

  const mobile = vw < 640;
  let cardStyle: React.CSSProperties;
  if (mobile) {
    cardStyle = { left: 10, right: 10, bottom: 10, maxHeight: '72vh' };
  } else if (box && !hero) {
    const cardH = cardRef.current?.offsetHeight ?? 360;
    const below = box.top + box.height + 18;
    const fitsBelow = below + cardH < vh - 12;
    const above = box.top - cardH - 18;
    if (fitsBelow || above >= 12) {
      cardStyle = { top: fitsBelow ? below : above, left: Math.max(12, Math.min(box.left, vw - CARD_W - 12)), width: CARD_W };
    } else {
      const rightRoom = vw - (box.left + box.width) - 18;
      const left = rightRoom >= CARD_W + 12 ? box.left + box.width + 18 : Math.max(12, box.left - CARD_W - 18);
      cardStyle = { top: Math.max(12, Math.min(box.top, vh - cardH - 12)), left, width: CARD_W };
    }
  } else {
    cardStyle = { top: 0, bottom: 0, left: 0, right: 0, margin: 'auto', height: 'fit-content', maxHeight: vh - 24, width: Math.min(hero ? 460 : CARD_W + 40, vw - 24) };
  }

  const pct = Math.round((Math.min(idx, total) / total) * 100);

  return createPortal(
    <div className="fixed inset-0 z-[120]" role="dialog" aria-modal="true" aria-label={titre}>
      <div className="absolute inset-0" />
      {box && !hero ? (
        <div
          aria-hidden="true"
          className="tour-spot absolute rounded-[20px] pointer-events-none transition-all duration-300"
          style={{ top: box.top, left: box.left, width: box.width, height: box.height }}
        />
      ) : (
        <div className="absolute inset-0 bg-[#061f3a]/70 backdrop-blur-[3px]" aria-hidden="true" />
      )}

      {done && (
        <div className="absolute inset-0 overflow-hidden pointer-events-none" aria-hidden="true">
          {Array.from({ length: 34 }).map((_, i) => (
            <span
              key={i}
              className="absolute top-[12%] block h-2.5 w-1.5 rounded-[2px]"
              style={{
                left: `${(i * 29) % 100}%`,
                background: CONFETTI[i % CONFETTI.length],
                animation: `tourConfetti ${2.4 + (i % 5) * 0.35}s ${(i % 7) * 0.12}s ease-out both`,
              }}
            />
          ))}
        </div>
      )}

      <div
        key={idx}
        ref={cardRef}
        className="tour-card absolute overflow-hidden rounded-[26px] border border-white/60 bg-white/95 text-[#0f2236] shadow-[0_50px_100px_-30px_rgba(2,12,28,0.8)] backdrop-blur-2xl dark:bg-[#082b4f]/95 dark:text-white dark:border-white/15 flex flex-col"
        style={cardStyle}
      >
        {/* Bandeau */}
        <div className="relative px-6 pt-5 pb-5 bg-gradient-to-br from-[#082b4f] via-[#0b4878] to-[#0d7a68] text-white">
          <div className="absolute -right-8 -top-10 h-36 w-36 rounded-full bg-[#42c6ae]/35 blur-2xl" aria-hidden="true" />
          <div className="relative flex items-center justify-between gap-3">
            <span className="text-[10.5px] font-bold uppercase tracking-[0.05em] text-[#bfeee5]">{titre}</span>
            <button type="button" onClick={() => onClose(done)} className="text-[12px] font-semibold text-white/80 hover:text-white cursor-pointer">
              {done ? 'Fermer' : 'Quitter'}
            </button>
          </div>
          <div className="relative mt-4 flex items-center gap-4">
            {hero ? <Mark size={58} /> : (
              <span className="grid place-items-center h-12 w-12 rounded-[16px] bg-white/15 border border-white/25 font-display text-[20px] font-extrabold tabular-nums">
                {idx + 1}
              </span>
            )}
            <h2 className="font-display text-[23px] leading-[1.1] tracking-tight">
              {done ? (<><span className="font-light">C’est</span> <span className="font-extrabold">parti !</span></>) : <span className="font-extrabold">{step.title}</span>}
            </h2>
          </div>
        </div>

        {/* Corps */}
        <div className="px-6 pt-5 pb-2 space-y-3.5 overflow-y-auto">
          {done ? (
            <>
              <p className="text-[14.5px] leading-relaxed text-[#2c3e50] dark:text-[#d6e2ee]">
                La visite est terminée. Le bouton « ? » ouvre l’aide, avec une fiche par page.
              </p>
              <ul className="space-y-2">
                <Point text="Relancer : cliquez sur « Visite guidée » ou ouvrez l’aide." />
                <Point text="Raccourcis : Ctrl+K cherche, Échap ferme, les flèches changent d’étape." />
              </ul>
            </>
          ) : (
            <>
              <p className="text-[14.5px] leading-relaxed text-[#2c3e50] dark:text-[#d6e2ee]">{step.body}</p>
              {step.points && <ul className="space-y-2">{step.points.map((p) => <Point key={p} text={p} />)}</ul>}
            </>
          )}
        </div>

        {/* Pied */}
        <div className="px-6 pb-5 pt-3 space-y-3">
          <div className="h-1.5 rounded-full bg-[#0b4878]/10 dark:bg-white/10 overflow-hidden" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct}>
            <div className="h-full rounded-full bg-gradient-to-r from-[#42c6ae] to-[#1d6fb0] transition-all duration-500" style={{ width: `${done ? 100 : Math.max(pct, 6)}%` }} />
          </div>
          <div className="flex items-center justify-between gap-3">
            <span className="text-[12px] font-semibold text-[#4f6073] dark:text-[#a9bccd] tabular-nums">
              {done ? `${total} étapes vues` : `Étape ${idx + 1} sur ${total}`}
            </span>
            <div className="flex items-center gap-2">
              {idx > 0 && (
                <button type="button" onClick={() => setIdx(idx - 1)} className="h-11 px-4 rounded-full border border-[#c4cfda] dark:border-white/20 text-[13px] font-semibold cursor-pointer hover:bg-[#0b4878]/5 dark:hover:bg-white/10">
                  Précédent
                </button>
              )}
              <button
                type="button"
                autoFocus
                onClick={() => (done ? onClose(true) : setIdx(idx + 1))}
                className="h-11 px-6 rounded-full bg-[#42c6ae] hover:bg-[#52d1ba] text-[#062a3f] text-[13.5px] font-bold cursor-pointer shadow-[0_14px_28px_-12px_rgba(66,198,174,0.9)] transition-colors"
              >
                {done ? 'Commencer' : idx === 0 ? 'C’est parti' : 'Suivant'}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
}
