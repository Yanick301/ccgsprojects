import React, { useEffect, useRef, useState } from 'react';
import { motion } from 'motion/react';
import { PAGE_LIGHT_VARIANTS, SPRING_LIQUID } from '../../design/tokens';

/**
 * Toile 2D légère de chiffres lumineux dérivant lentement vers le haut.
 * Se met en pause automatiquement hors-écran (IntersectionObserver) ou si prefers-reduced-motion est actif.
 */
export function DriftingNumeralsCanvas({ className = '' }: { className?: string }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let visible = true;
    let raf = 0;
    const glyphs = ['0', '1', '2', '4', '7', '8', '9', '%', '+'];

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.max(300, Math.floor(rect.width * dpr));
      canvas.height = Math.max(200, Math.floor(rect.height * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();

    const particles = Array.from({ length: 28 }).map((_, i) => ({
      x: ((i * 73) % 100) / 100,
      y: ((i * 41) % 100) / 100,
      speed: 0.012 + (i % 5) * 0.004,
      char: glyphs[i % glyphs.length],
      size: 12 + (i % 4) * 3,
      alpha: 0.06 + (i % 4) * 0.025,
    }));

    let last = performance.now();
    const render = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      if (visible) {
        const w = canvas.clientWidth;
        const h = canvas.clientHeight;
        ctx.clearRect(0, 0, w, h);
        ctx.font = '500 14px "IBM Plex Mono", monospace';
        for (const p of particles) {
          p.y -= p.speed * dt;
          if (p.y < -0.06) p.y = 1.06;
          ctx.fillStyle = `rgba(66, 198, 174, ${p.alpha})`;
          ctx.font = `500 ${p.size}px "IBM Plex Mono", monospace`;
          ctx.fillText(p.char, p.x * w, p.y * h);
        }
      }
      raf = requestAnimationFrame(render);
    };

    const obs = new IntersectionObserver(
      (entries) => {
        visible = entries[0]?.isIntersecting ?? true;
      },
      { threshold: 0.01 }
    );
    obs.observe(canvas);
    window.addEventListener('resize', resize);
    raf = requestAnimationFrame(render);

    return () => {
      cancelAnimationFrame(raf);
      obs.disconnect();
      window.removeEventListener('resize', resize);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className={`pointer-events-none absolute inset-0 h-full w-full ${className}`}
    />
  );
}

/**
 * Arrière-plan ambiant adaptatif :
 * - variant="dark" : Aurores marine/menthe, grain filmique, grille technique & repères de calage.
 * - variant="app" : Toile teintée pâle (ou marine sombre en dark mode) avec 2 champs colorés en fondu croisé par route.
 */
export function AmbientBackground({
  variant = 'app',
  routeKey = 'default',
}: {
  variant?: 'dark' | 'app';
  routeKey?: string;
}) {
  if (variant === 'dark') {
    return (
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden bg-[#061f3a]">
        <div
          className="absolute -top-40 -left-24 h-[540px] w-[540px] rounded-full blur-[110px]"
          style={{ background: 'radial-gradient(circle, rgba(11,72,120,0.68), transparent 70%)' }}
        />
        <div
          className="absolute top-1/4 -right-28 h-[500px] w-[500px] rounded-full blur-[110px]"
          style={{ background: 'radial-gradient(circle, rgba(66,198,174,0.24), transparent 70%)' }}
        />
        <div
          className="absolute -bottom-32 left-1/3 h-[340px] w-[680px] rounded-full blur-[95px]"
          style={{ background: 'radial-gradient(circle, rgba(66,198,174,0.20), transparent 72%)' }}
        />
        <div className="instrument-grid absolute inset-0 opacity-75" />
        {/* Croix de calage discrètes */}
        <svg className="absolute inset-0 h-full w-full opacity-25" aria-hidden="true">
          <g stroke="#c5d4e3" strokeWidth="1">
            <path d="M64 80v12M58 86h12" />
            <path d="M1360 120v12M1354 126h12" />
            <path d="M220 520v12M214 526h12" />
            <path d="M1180 620v12M1174 626h12" />
          </g>
          <circle cx="38%" cy="18%" r="1.5" fill="#42c6ae" opacity="0.65" />
          <circle cx="72%" cy="24%" r="1.2" fill="#ffffff" opacity="0.55" />
          <circle cx="84%" cy="68%" r="1.5" fill="#42c6ae" opacity="0.65" />
        </svg>
        <DriftingNumeralsCanvas />
        <div
          className="absolute inset-0 opacity-[0.04]"
          style={{ filter: 'url(#film-grain)' }}
        />
      </div>
    );
  }

  const ALIAS: Record<string, string> = {
    pieces: 'saisie', journaux: 'saisie', imports: 'saisie', cloture: 'saisie',
    'grand-livre': 'etats', balance: 'etats', audit: 'etats', plan: 'dossiers', guide: 'dossiers',
    controle: 'lettrage', consolidation: 'dashboard', budget: 'dashboard', analytique: 'dashboard',
  };
  const light = PAGE_LIGHT_VARIANTS[routeKey] || PAGE_LIGHT_VARIANTS[ALIAS[routeKey]] || PAGE_LIGHT_VARIANTS.default;
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 -z-10 overflow-hidden bg-gradient-to-br from-[#eaf2f9] via-[#dbe9f4] to-[#cfe1ef] dark:from-[#061f3a] dark:via-[#082b4f] dark:to-[#061f3a]"
    >
      <div
        className="ambient-blob absolute inset-0 opacity-100"
        style={{
          background: `radial-gradient(62% 52% at ${light.posA}, ${light.blobA}, transparent 70%), radial-gradient(50% 45% at ${light.posB}, ${light.blobB}, transparent 70%)`,
        }}
      />
      <div
        className="blob-drift-a absolute -top-36 -right-24 h-[44vw] w-[44vw] max-h-[560px] max-w-[560px] rounded-full blur-[90px]"
        style={{ background: 'radial-gradient(circle, rgba(66,198,174,0.5), transparent 68%)' }}
      />
      <div
        className="blob-drift-b absolute -bottom-44 left-[10%] h-[48vw] w-[48vw] max-h-[600px] max-w-[600px] rounded-full blur-[95px]"
        style={{ background: 'radial-gradient(circle, rgba(11,72,120,0.32), transparent 68%)' }}
      />
      <div className="absolute inset-0 opacity-[0.04]" style={{ filter: 'url(#film-grain)' }} />
    </div>
  );
}

/**
 * Objet 3D CSS "Plus" COMPTA+ en verre translucide avec anneaux orbitaux et inclinaison au pointeur.
 * Emplacement image nommé : data-image-slot="hero-object"
 */
export function HeroGlassPlus3D({
  pointerX = 0,
  pointerY = 0,
}: {
  pointerX?: number;
  pointerY?: number;
}) {
  return (
    <div
      data-image-slot="hero-object"
      className="relative flex items-center justify-center w-64 h-64 sm:w-80 sm:h-80 select-none"
      style={{ perspective: '900px' }}
    >
      <style>{`
        @keyframes cp-spin{to{transform:rotate(360deg)}}
        @keyframes cp-spin-r{to{transform:rotate(-360deg)}}
        @keyframes cp-sway{0%,100%{transform:rotateY(-16deg) rotateX(5deg)}50%{transform:rotateY(16deg) rotateX(-5deg)}}
        @keyframes cp-float{0%,100%{translate:0 0}50%{translate:0 -14px}}
        @keyframes cp-glow{0%,100%{opacity:.55;transform:scale(1)}50%{opacity:.95;transform:scale(1.12)}}
        @keyframes cp-shine{0%{transform:translateX(-140%) skewX(-20deg)}60%,100%{transform:translateX(260%) skewX(-20deg)}}
        @keyframes cp-pop{from{opacity:0;transform:scale(.4) rotate(-40deg)}to{opacity:1;transform:none}}
        @keyframes cp-bob{0%,100%{translate:0 0}50%{translate:0 -9px}}
        @keyframes cp-in{from{opacity:0;scale:.82}to{opacity:1;scale:1}}
        @keyframes cp-dash{to{stroke-dashoffset:-48}}
        @media (prefers-reduced-motion:reduce){.cp-anim,.cp-anim *{animation:none!important}}
      `}</style>

      {/* Halo pulsé */}
      <div
        aria-hidden="true"
        className="cp-anim absolute inset-4 rounded-full blur-2xl"
        style={{ background: 'radial-gradient(circle, rgba(66,198,174,0.55), transparent 68%)', animation: 'cp-glow 4.5s ease-in-out infinite' }}
      />

      {/* Anneaux orbitaux en rotation, avec satellites */}
      <div className="cp-anim absolute inset-2" aria-hidden="true" style={{ animation: 'cp-spin 26s linear infinite' }}>
        <div className="absolute inset-0 rounded-full border border-dashed border-[#42c6ae]/40" />
        <span className="absolute left-1/2 -top-1.5 h-3 w-3 -translate-x-1/2 rounded-full bg-[#42c6ae] shadow-[0_0_16px_4px_rgba(66,198,174,0.8)]" />
        <span className="absolute left-1/2 -bottom-1 h-2 w-2 -translate-x-1/2 rounded-full bg-white/80" />
      </div>
      <div className="cp-anim absolute inset-8" aria-hidden="true" style={{ animation: 'cp-spin-r 18s linear infinite' }}>
        <div className="absolute inset-0 rounded-full border border-dashed border-[#c5d4e3]/25" />
        <span className="absolute -right-1 top-1/2 h-2.5 w-2.5 -translate-y-1/2 rounded-full bg-[#f23436] shadow-[0_0_14px_3px_rgba(242,52,54,0.7)]" />
      </div>

      {/* Ombre de contact douce (respire avec le flottement) */}
      <div
        className="cp-anim absolute -bottom-3 w-44 h-8 rounded-full blur-xl bg-[#020c18]/75"
        aria-hidden="true"
        style={{ animation: 'cp-glow 5s ease-in-out infinite reverse' }}
      />

      <motion.div
        animate={{
          rotateX: -pointerY * 9,
          rotateY: pointerX * 11,
        }}
        transition={SPRING_LIQUID}
        className="relative w-48 h-48 sm:w-56 sm:h-56 flex items-center justify-center"
        style={{ transformStyle: 'preserve-3d' }}
      >
        <div
          className="cp-anim relative w-full h-full flex items-center justify-center"
          style={{ transformStyle: 'preserve-3d', animation: 'cp-sway 9s ease-in-out infinite, cp-float 6s ease-in-out infinite' }}
        >
          {/* Barre verticale en verre biseauté */}
          <div
            className="absolute w-14 h-44 sm:w-16 sm:h-48 rounded-[36px] border border-white/55 overflow-hidden"
            style={{
              background:
                'linear-gradient(140deg, rgba(255,255,255,0.85), rgba(150,240,224,0.62) 26%, rgba(66,198,174,0.52) 48%, rgba(11,72,120,0.65) 76%, rgba(8,43,79,0.78))',
              boxShadow:
                'inset 0 3px 1px rgba(255,255,255,0.9), inset 0 -22px 40px rgba(8,43,79,0.55), 0 40px 70px -24px rgba(66,198,174,0.5)',
              backdropFilter: 'blur(18px)',
              transform: 'translateZ(18px)',
              animation: 'cp-pop .9s cubic-bezier(.22,1,.36,1) both',
            }}
          >
            <div className="absolute inset-x-2 top-2 h-8 rounded-full bg-gradient-to-b from-white/70 to-transparent" />
            <span className="cp-anim absolute inset-y-0 w-1/3 bg-gradient-to-r from-transparent via-white/45 to-transparent" style={{ animation: 'cp-shine 5s ease-in-out 1.2s infinite' }} />
          </div>

          {/* Barre horizontale en verre menthe */}
          <div
            className="absolute w-44 h-14 sm:w-48 sm:h-16 rounded-[36px] border border-white/60 overflow-hidden"
            style={{
              background:
                'linear-gradient(135deg, rgba(255,255,255,0.82), rgba(66,198,174,0.78) 38%, rgba(13,122,104,0.76) 68%, rgba(11,72,120,0.72) 100%)',
              boxShadow:
                'inset 0 3px 1px rgba(255,255,255,0.85), inset 0 -18px 34px rgba(8,43,79,0.48), 0 24px 48px -12px rgba(66,198,174,0.48)',
              backdropFilter: 'blur(20px)',
              transform: 'translateZ(34px)',
              animation: 'cp-pop .9s cubic-bezier(.22,1,.36,1) .15s both',
            }}
          >
            <div className="absolute inset-x-3 top-1.5 h-3.5 rounded-full bg-gradient-to-r from-white/70 via-white/25 to-transparent" />
            <span className="cp-anim absolute inset-y-0 w-1/4 bg-gradient-to-r from-transparent via-white/50 to-transparent" style={{ animation: 'cp-shine 5s ease-in-out 1.5s infinite' }} />
          </div>

          {/* Sphère rouge signature COMPTA+ */}
          <div
            className="cp-anim absolute top-3 right-3 w-8 h-8 sm:w-9 sm:h-9 rounded-full border border-white/50 shadow-[0_12px_24px_-4px_rgba(242,52,54,0.7)]"
            style={{
              background: 'radial-gradient(circle at 32% 28%, #ffd0d1 0%, #f23436 45%, #8d0f14 100%)',
              transform: 'translateZ(52px)',
              animation: 'cp-pop .9s cubic-bezier(.22,1,.36,1) .4s both',
            }}
          />
        </div>
      </motion.div>
    </div>
  );
}

/**
 * Scène d'appareils (Ordinateur + Téléphone en verre) affichant l'aperçu du logiciel.
 * Emplacement image nommé : data-image-slot="device-hand"
 */
export function DeviceScene() {
  const [imgFailed, setImgFailed] = useState(false);

  return (
    <div
      data-image-slot="device-hand"
      className="relative mx-auto max-w-[780px] pt-4 pb-10 px-2 sm:px-6"
    >
      {/* Cadre ordinateur en verre */}
      <div className="liquid-glass-2 liquid-rim rounded-[22px] p-3 sm:p-4 shadow-2xl">
        <div className="flex items-center justify-between px-3 pb-2.5">
          <div className="flex items-center gap-1.5" aria-hidden="true">
            <span className="w-2.5 h-2.5 rounded-full bg-[#c4cfda]" />
            <span className="w-2.5 h-2.5 rounded-full bg-[#c4cfda]" />
            <span className="w-2.5 h-2.5 rounded-full bg-[#42c6ae]" />
          </div>
          <span className="text-[11px] font-medium text-[var(--color-text-muted)]">
            COMPTA+ · Tableau de bord (exemple)
          </span>
          <span className="w-10" />
        </div>

        <div className="rounded-[16px] overflow-hidden border border-[var(--color-border)] bg-[#082b4f]">
          {!imgFailed ? (
            <img
              src="/assets/img/tableau-de-bord.jpg"
              alt="Aperçu de l'interface COMPTA+ sur ordinateur"
              referrerPolicy="no-referrer"
              onError={() => setImgFailed(true)}
              className="w-full h-auto block object-cover"
            />
          ) : (
            <div className="aspect-[16/9] p-6 text-white flex flex-col justify-between bg-gradient-to-br from-[#082b4f] to-[#0b4878]">
              <div className="text-[13px] font-semibold text-[#42c6ae]">COMPTA+ · Aperçu</div>
              <div className="grid grid-cols-3 gap-3">
                <div className="rounded-xl bg-white/10 p-4 font-mono-num text-[18px]">4 820 000</div>
                <div className="rounded-xl bg-white/10 p-4 font-mono-num text-[18px]">12 450 000</div>
                <div className="rounded-xl bg-[#42c6ae]/20 p-4 font-mono-num text-[18px]">Actif = Passif</div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Téléphone superposé en verre */}
      <div className="hidden sm:block absolute -bottom-2 right-2 sm:right-6 w-48 liquid-glass-3 liquid-rim rounded-[24px] p-2.5 shadow-2xl">
        <div className="mx-auto w-12 h-1 rounded-full bg-[#0b4878]/25 dark:bg-white/25 mb-2" />
        <div className="rounded-[18px] overflow-hidden border border-[var(--color-border)] bg-white dark:bg-[#061f3a] p-3 space-y-2.5">
          <div className="text-[10px] font-bold uppercase tracking-wider text-[#0d7a68] dark:text-[#42c6ae]">
            Saisie mobile
          </div>
          <div className="rounded-lg bg-[#f4f7fa] dark:bg-[#082b4f] p-2 space-y-1 text-[11px] font-mono-num">
            <div className="flex justify-between">
              <span className="text-[var(--color-text-muted)]">521</span>
              <span className="text-[#0d7a68] dark:text-[#42c6ae] font-semibold">450 000</span>
            </div>
            <div className="flex justify-between">
              <span className="text-[var(--color-text-muted)]">411</span>
              <span className="text-[#0b4878] dark:text-[#c5d4e3] font-semibold">450 000</span>
            </div>
          </div>
          <div className="h-2 rounded-full bg-[#42c6ae]" />
        </div>
      </div>
    </div>
  );
}

/** Feuillets de grand-livre empilés en verre derrière la vitrine des états financiers */
export function GlassSheetStack({ children }: { children: React.ReactNode }) {
  return (
    <div data-image-slot="scene-ledger" className="relative pt-4 pb-2">
      <div
        aria-hidden="true"
        className="hidden sm:block absolute inset-x-8 top-0 bottom-6 rounded-[24px] liquid-glass border border-[var(--color-border)] opacity-60 -rotate-1"
      />
      <div
        aria-hidden="true"
        className="hidden sm:block absolute inset-x-4 top-2 bottom-3 rounded-[24px] liquid-glass border border-[var(--color-border)] opacity-80 rotate-[0.6deg]"
      />
      <div className="relative z-10">{children}</div>
    </div>
  );
}

/** Feuille de route en 3 cercles pointillés */
export function RoadmapCircles() {
  const circles = [
    {
      title: 'Ouvrir',
      items: ['Choix SYSCOHADA / SYSCEBNL', 'Plan officiel chargé', 'Exercice 2026 initialisé'],
    },
    {
      title: 'Tenir les comptes',
      items: ['Saisie contrôlée au clavier', 'Lettrage & rapprochement', 'Propositions d’imputation'],
    },
    {
      title: 'Clôturer',
      items: ['États Bilan / SIG / TFT', 'Sous-comptes Inspection', 'Verrouillage & reports'],
    },
  ];

  return (
    <div className="grid grid-cols-1 md:grid-cols-3 gap-6 items-center">
      {circles.map((c, idx) => (
        <div
          key={c.title}
          className={`relative rounded-full aspect-square max-w-[290px] w-full mx-auto border border-dashed border-[#42c6ae]/45 p-6 flex flex-col items-center justify-center gap-2.5 liquid-glass-dark ${
            idx === 1 ? 'md:translate-y-4' : ''
          }`}
        >
          <div className="text-[12px] font-bold uppercase tracking-widest text-[#42c6ae] mb-1">
            0{idx + 1}. {c.title}
          </div>
          {c.items.map((item) => (
            <div
              key={item}
              className="w-full px-3.5 py-2 rounded-full bg-[#061f3a]/80 border border-white/15 text-[12px] font-medium text-white text-center"
            >
              {item}
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}

/** Sceau circulaire OHADA inspiré de la composition éditoriale Mindly */
export function MindlySealBadge({ className = '' }: { className?: string }) {
  return (
    <div
      className={`relative w-20 h-20 rounded-full flex items-center justify-center select-none ${className}`}
      aria-hidden="true"
    >
      <svg viewBox="0 0 100 100" className="w-full h-full animate-[spin_28s_linear_infinite]">
        <defs>
          <path id="ohada-seal-path" d="M 50,50 m -36,0 a 36,36 0 1,1 72,0 a 36,36 0 1,1 -72,0" />
        </defs>
        <text fill="#c5d4e3" fontSize="8.3" fontWeight="700" letterSpacing="2.3">
          <textPath href="#ohada-seal-path">COMPTA+ · SYSCOHADA · SYSCEBNL ·</textPath>
        </text>
      </svg>
      <svg viewBox="0 0 24 24" className="absolute w-5 h-5 text-[#42c6ae]" fill="currentColor">
        <path d="M12 2l2.2 7.8L22 12l-7.8 2.2L12 22l-2.2-7.8L2 12l7.8-2.2z" />
      </svg>
    </div>
  );
}

/** Chaîne de 4 capsules de flux (Ouvrir -> Saisir -> -> -> Clôturer) inspirée de Zenrixa */
export function ZenrixaWorkflowBand() {
  return (
    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4 items-center">
      <div className="h-20 sm:h-24 rounded-full liquid-glass-2 liquid-rim flex items-center justify-center px-5">
        <span className="font-display text-[18px] sm:text-[22px] font-bold text-[var(--color-text)]">Ouvrir</span>
      </div>
      <div
        className="h-20 sm:h-24 rounded-full flex items-center justify-center px-5 border border-white/45 shadow-[0_18px_40px_-14px_rgba(66,198,174,0.55)]"
        style={{ background: 'linear-gradient(135deg, #42c6ae 0%, #0d7a68 100%)' }}
      >
        <span className="font-display text-[18px] sm:text-[22px] font-extrabold text-[#062a3f]">Saisir</span>
      </div>
      <div className="h-20 sm:h-24 rounded-full bg-[#082b4f] text-white border border-white/15 shadow-[0_20px_44px_-14px_rgba(8,43,79,0.6)] flex items-center justify-center">
        <svg viewBox="0 0 48 24" className="w-10 h-6" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
          <path d="M4 12h38M34 5l8 7-8 7" />
        </svg>
      </div>
      <div className="h-20 sm:h-24 rounded-full bg-[#eef3f8] dark:bg-[#0b335c] border border-[var(--color-border)] flex items-center justify-center px-5">
        <span className="font-display text-[18px] sm:text-[22px] font-bold text-[var(--color-text-muted)]">Clôturer</span>
      </div>
    </div>
  );
}
