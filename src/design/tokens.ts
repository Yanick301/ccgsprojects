// Jetons de conception officiels COMPTA+ (CCGS Conseils et Expertises)
// Aucune autre teinte arbitraire n'est autorisée dans l'interface.

export const CCGS_COLORS = {
  midnightNavy: '#082b4f',
  deepNavy: '#061f3a',
  navyLine: '#1b4470',
  navyText: '#c5d4e3',

  actionBlue: '#0b4878',
  actionBlueHover: '#083a63',
  blueTint: '#e6eff7',

  mint: '#42c6ae',
  strongMint: '#0d7a68',
  mintTint: '#e2f6f2',
  onMint: '#062a3f',

  canvasLight: '#f4f7fa',
  white: '#ffffff',
  sunken: '#eef3f8',
  border: '#dce3ea',
  borderStrong: '#c4cfda',
  text: '#0f2236',
  muted: '#4f6073',

  danger: '#c21f29',
  highlightRed: '#f23436',
} as const;

// 3 courbes nommées réutilisées dans tout le logiciel
export const EASE_SETTLE: [number, number, number, number] = [0.16, 1, 0.3, 1];
export const EASE_EMERGE: [number, number, number, number] = [0.22, 1, 0.36, 1];
export const EASE_CRISP: [number, number, number, number] = [0.2, 0.8, 0.2, 1];

// 2 ressorts nommés (stiffness 260-380, damping 24-32)
export const SPRING_LIQUID = {
  type: 'spring' as const,
  stiffness: 300,
  damping: 28,
  mass: 0.9,
};

export const SPRING_SNAPPY = {
  type: 'spring' as const,
  stiffness: 360,
  damping: 26,
  mass: 0.8,
};

export const GLASS_LEVELS = {
  1: { name: 'Subtil (cartes de contenu)', blurPx: 18, lightBg: 'rgba(255,255,255,0.68)', darkBg: 'rgba(8,43,79,0.52)' },
  2: { name: 'Capsule (navigation & barres)', blurPx: 22, lightBg: 'rgba(255,255,255,0.74)', darkBg: 'rgba(8,43,79,0.66)' },
  3: { name: 'Panneau (tiroirs & inspecteurs)', blurPx: 26, lightBg: 'rgba(255,255,255,0.82)', darkBg: 'rgba(6,31,58,0.78)' },
  4: { name: 'Modale (superpositions critiques)', blurPx: 32, lightBg: 'rgba(255,255,255,0.90)', darkBg: 'rgba(6,31,58,0.88)' },
} as const;

// Direction de lumière propre à chaque page (crossfade CSS 1000ms)
export const PAGE_LIGHT_VARIANTS: Record<
  string,
  { blobA: string; blobB: string; posA: string; posB: string }
> = {
  dossiers: {
    blobA: 'rgba(11, 72, 120, 0.54)',
    blobB: 'rgba(66, 198, 174, 0.61)',
    posA: '88% 8%',
    posB: '10% 88%',
  },
  dashboard: {
    blobA: 'rgba(11, 72, 120, 0.74)',
    blobB: 'rgba(66, 198, 174, 0.4)',
    posA: '90% 10%',
    posB: '10% 90%',
  },
  saisie: {
    blobA: 'rgba(66, 198, 174, 0.74)',
    blobB: 'rgba(11, 72, 120, 0.46)',
    posA: '82% 16%',
    posB: '14% 84%',
  },
  lettrage: {
    blobA: 'rgba(66, 198, 174, 0.64)',
    blobB: 'rgba(11, 72, 120, 0.64)',
    posA: '22% 18%',
    posB: '82% 24%',
  },
  etats: {
    blobA: 'rgba(11, 72, 120, 0.61)',
    blobB: 'rgba(66, 198, 174, 0.51)',
    posA: '50% 6%',
    posB: '90% 90%',
  },
  default: {
    blobA: 'rgba(11, 72, 120, 0.51)',
    blobB: 'rgba(66, 198, 174, 0.51)',
    posA: '85% 12%',
    posB: '12% 85%',
  },
};
