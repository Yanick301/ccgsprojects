import React, { useEffect, useRef, useState } from 'react';
import { motion } from 'motion/react';
import { TARIFS_COMPTA_PLUS } from '../config/pricing';
import { SPRING_LIQUID } from '../design/tokens';
import {
  AnalytiqueIcon,
  SuggestionIcon,
  AuditIcon,
  BalanceIcon,
  BilanIcon,
  BouclierIcon,
  BudgetIcon,
  EcritureIcon,
  EquipeIcon,
  FlecheBasIcon,
  FlecheDroiteIcon,
  GrandLivreIcon,
  ImmobilisationIcon,
  ImportIcon,
  InstallationIcon,
  LettrageIcon,
  PlanComptableIcon,
  RapprochementIcon,
  SuccesIcon,
} from '../components/icons/ComptaIcons';
import {
  AnimatedCounter,
  GlassButton,
  GlassGauge,
  GlassSegmented,
  GlassSurface,
} from '../components/glass/GlassKit';
import {
  DeviceScene,
  GlassSheetStack,
  RoadmapCircles,
} from '../components/visuals/ComptaVisuals';

const STORY_SCENES = [
  {
    id: 'saisie',
    num: '01',
    titre: 'Saisie',
    resume: 'Équilibre vérifié à chaque ligne',
    description:
      'Les totaux débit et crédit se recalculent à chaque ligne. Une écriture déséquilibrée ne peut pas être validée.',
  },
  {
    id: 'controle',
    num: '02',
    titre: 'Contrôle',
    resume: 'Débit et crédit vérifiés',
    description:
      'Avant l’enregistrement, le logiciel vérifie la partie double, la date dans l’exercice ouvert et l’existence des comptes.',
  },
  {
    id: 'lettrage',
    num: '03',
    titre: 'Lettrage',
    resume: 'Factures et règlements rapprochés',
    description:
      'Rapprochez les factures de leurs règlements pour voir les soldes restant ouverts.',
  },
  {
    id: 'referentiels',
    num: '04',
    titre: 'Référentiels',
    resume: 'SYSCOHADA et SYSCEBNL',
    description:
      'Chaque dossier utilise son plan comptable et ses états : société, association ou projet.',
  },
  {
    id: 'imputation',
    num: '05',
    titre: 'Imputation',
    resume: 'Vous décidez',
    description:
      'Le logiciel propose une imputation d’après vos écritures précédentes. Vous l’acceptez, la modifiez ou la refusez avant de valider.',
  },
] as const;

export function PinnedStorySection() {
  const [activeScene, setActiveScene] = useState(0);
  const [demoDebit, setDemoDebit] = useState(450000);
  const [demoCredit, setDemoCredit] = useState(450000);
  const [lettrageMatched, setLettrageMatched] = useState(true);
  const [refTab, setRefTab] = useState<'syscohada' | 'syscebnl'>('syscohada');
  const [decisionImputation, setDecisionImputation] = useState<'propose' | 'accepte' | 'modifie' | 'refuse'>('propose');
  const stepRefs = useRef<Array<HTMLButtonElement | null>>([]);

  useEffect(() => {
    const obs = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (e.isIntersecting) {
            const idx = Number((e.target as HTMLElement).dataset.sceneIdx);
            if (!Number.isNaN(idx)) setActiveScene(idx);
          }
        }
      },
      { rootMargin: '-38% 0px -42% 0px', threshold: 0.1 }
    );
    for (const el of stepRefs.current) {
      if (el) obs.observe(el);
    }
    return () => obs.disconnect();
  }, []);

  return (
    <section id="fonctions" className="py-16 lg:py-24 px-4 sm:px-6 lg:px-8 2xl:px-16 max-w-none mx-auto">
      <div className="max-w-2xl space-y-3 mb-10">
        <div className="text-[12px] font-bold uppercase tracking-[0.05em] text-[#0d7a68] dark:text-[#42c6ae]">
          Fonctions
        </div>
        <h2 className="font-display text-[clamp(1.75rem,3vw,2.6rem)] font-light text-[var(--color-text)] leading-[1.12]">
          Du brouillon{' '}
          <span className="font-extrabold">au bilan.</span>
        </h2>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Stepper vertical à gauche */}
        <div className="lg:col-span-5 space-y-3">
          {STORY_SCENES.map((scene, idx) => {
            const active = idx === activeScene;
            return (
              <button
                key={scene.id}
                ref={(el) => {
                  stepRefs.current[idx] = el;
                }}
                data-scene-idx={idx}
                type="button"
                onClick={() => setActiveScene(idx)}
                className={`w-full text-left rounded-[18px] p-4 sm:p-5 border transition-all cursor-pointer ${
                  active
                    ? 'liquid-glass-2 liquid-rim border-[#42c6ae]/50'
                    : 'bg-white/45 dark:bg-[#082b4f]/35 border-[var(--color-border)] opacity-75 hover:opacity-100'
                }`}
              >
                <div className="flex items-center justify-between gap-2 mb-1">
                  <span className="text-[11.5px] font-bold uppercase tracking-wider text-[#0d7a68] dark:text-[#42c6ae]">
                    {scene.num}. {scene.titre}
                  </span>
                  <span className="text-[11.5px] font-medium text-[var(--color-text-muted)]">
                    {scene.resume}
                  </span>
                </div>
                <p className="text-[13.5px] text-[var(--color-text-muted)] leading-relaxed">
                  {scene.description}
                </p>
              </button>
            );
          })}
        </div>

        {/* Scène de démonstration en verre collée à droite */}
        <div className="lg:col-span-7 lg:sticky lg:top-24">
          <GlassSurface level={2} refract className="p-6 sm:p-8 space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--color-border)] pb-4">
              <div>
                <div className="text-[11px] font-bold uppercase tracking-wider text-[#0d7a68] dark:text-[#42c6ae]">
                  Aperçu du logiciel
                </div>
                <h3 className="font-display text-[20px] font-bold text-[var(--color-text)]">
                  {STORY_SCENES[activeScene].num}. {STORY_SCENES[activeScene].titre} :{' '}
                  {STORY_SCENES[activeScene].resume}
                </h3>
              </div>
              <div className="flex items-center gap-1">
                {STORY_SCENES.map((s, i) => (
                  <button
                    key={s.id}
                    type="button"
                    aria-label={`Afficher la scène ${s.titre}`}
                    onClick={() => setActiveScene(i)}
                    className={`h-2.5 rounded-full transition-all cursor-pointer ${
                      i === activeScene ? 'w-7 bg-[#42c6ae]' : 'w-2.5 bg-[#c4cfda] dark:bg-white/25'
                    }`}
                  />
                ))}
              </div>
            </div>

            {activeScene === 0 && (
              <div className="space-y-5">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="rounded-[14px] border border-[var(--color-border)] bg-white/70 dark:bg-[#061f3a]/60 p-4 space-y-2">
                    <div className="text-[11.5px] font-semibold text-[var(--color-text-muted)]">
                      Compte 601 · Achats de marchandises (Débit)
                    </div>
                    <div className="font-mono-num text-[22px] font-bold text-[var(--color-text)]">
                      {demoDebit.toLocaleString('fr-FR')} FCFA
                    </div>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => setDemoDebit(450000)}
                        className="px-3 py-1 rounded-full text-[12px] font-semibold bg-[#e2f6f2] text-[#0d7a68] cursor-pointer"
                      >
                        450 000
                      </button>
                      <button
                        type="button"
                        onClick={() => setDemoDebit(420000)}
                        className="px-3 py-1 rounded-full text-[12px] font-semibold bg-[#fdecec] text-[#c21f29] cursor-pointer"
                      >
                        Simuler écart (420 000)
                      </button>
                    </div>
                  </div>
                  <div className="rounded-[14px] border border-[var(--color-border)] bg-white/70 dark:bg-[#061f3a]/60 p-4 space-y-2">
                    <div className="text-[11.5px] font-semibold text-[var(--color-text-muted)]">
                      Compte 401 · Fournisseur Atlantique (Crédit)
                    </div>
                    <div className="font-mono-num text-[22px] font-bold text-[var(--color-text)]">
                      {demoCredit.toLocaleString('fr-FR')} FCFA
                    </div>
                    <button
                      type="button"
                      onClick={() => setDemoCredit(demoDebit)}
                      className="px-3 py-1 rounded-full text-[12px] font-semibold bg-[#e6eff7] text-[#0b4878] cursor-pointer"
                    >
                      Aligner sur le débit
                    </button>
                  </div>
                </div>
                <GlassGauge debit={demoDebit} credit={demoCredit} />
              </div>
            )}

            {activeScene === 1 && (
              <div className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div className="rounded-[16px] bg-white/75 dark:bg-[#061f3a]/65 border border-[var(--color-border)] p-4">
                    <div className="text-[11.5px] uppercase tracking-wider text-[var(--color-text-muted)]">
                      Total Débits validés
                    </div>
                    <div className="font-display text-[28px] font-light text-[#0d7a68] dark:text-[#42c6ae] mt-1">
                      <AnimatedCounter value={14850000} /> <span className="text-[13px]">FCFA</span>
                    </div>
                  </div>
                  <div className="rounded-[16px] bg-white/75 dark:bg-[#061f3a]/65 border border-[var(--color-border)] p-4">
                    <div className="text-[11.5px] uppercase tracking-wider text-[var(--color-text-muted)]">
                      Total Crédits validés
                    </div>
                    <div className="font-display text-[28px] font-light text-[#0b4878] dark:text-white mt-1">
                      <AnimatedCounter value={14850000} /> <span className="text-[13px]">FCFA</span>
                    </div>
                  </div>
                </div>
                <div className="rounded-[14px] bg-[#e2f6f2]/85 dark:bg-[#42c6ae]/15 border border-[#0d7a68]/25 p-3.5 text-[13px] font-medium text-[#0d7a68] dark:text-[#42c6ae] flex items-center gap-2">
                  <SuccesIcon className="w-4 h-4" />
                  <span>3 contrôles réussis : partie double, exercice 2026 ouvert, numérotation continue.</span>
                </div>
              </div>
            )}

            {activeScene === 2 && (
              <div className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-center">
                  <div className="rounded-[14px] border border-[var(--color-border)] bg-white/75 dark:bg-[#061f3a]/65 p-4 flex items-center justify-between">
                    <div>
                      <div className="text-[12px] font-bold text-[var(--color-text)]">Facture F-2026-014</div>
                      <div className="text-[11.5px] text-[var(--color-text-muted)]">411 · Client Cotonou</div>
                    </div>
                    <div className="font-mono-num font-bold text-[#0b4878] dark:text-white">1 180 000</div>
                  </div>
                  <div className="rounded-[14px] border border-[var(--color-border)] bg-white/75 dark:bg-[#061f3a]/65 p-4 flex items-center justify-between">
                    <div>
                      <div className="text-[12px] font-bold text-[var(--color-text)]">Virement BOA #882</div>
                      <div className="text-[11.5px] text-[var(--color-text-muted)]">411 · Règlement reçu</div>
                    </div>
                    <div className="font-mono-num font-bold text-[#0d7a68] dark:text-[#42c6ae]">1 180 000</div>
                  </div>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                  <span className="text-[13px] font-semibold text-[var(--color-text)]">
                    Statut :{' '}
                    <span className={lettrageMatched ? 'text-[#0d7a68] dark:text-[#42c6ae]' : 'text-[#c21f29]'}>
                      {lettrageMatched ? 'Lettrées sous code AA (solde 0)' : 'Non lettrées (1 180 000 en attente)'}
                    </span>
                  </span>
                  <GlassButton
                    size="sm"
                    variant={lettrageMatched ? 'glass' : 'mint'}
                    onClick={() => setLettrageMatched((v) => !v)}
                  >
                    {lettrageMatched ? 'Délettrer AA' : 'Lettrer sous code AA'}
                  </GlassButton>
                </div>
              </div>
            )}

            {activeScene === 3 && (
              <div className="space-y-4">
                <GlassSegmented
                  ariaLabel="Référentiel d'aperçu"
                  value={refTab}
                  onChange={setRefTab}
                  options={[
                    { value: 'syscohada', label: 'SYSCOHADA Révisé' },
                    { value: 'syscebnl', label: 'SYSCEBNL Associations & Projets' },
                  ]}
                />
                <div className="rounded-[16px] border border-[var(--color-border)] bg-white/75 dark:bg-[#061f3a]/65 divide-y divide-[var(--color-border)] text-[13px]">
                  {(refTab === 'syscohada'
                    ? [
                        ['411', 'Clients et comptes rattachés', 'Bilan Actif · Circulant'],
                        ['601', 'Achats de marchandises', 'Compte de résultat · XA'],
                        ['701', 'Ventes de marchandises', 'Compte de résultat · XA'],
                      ]
                    : [
                        ['141', 'Fonds dédiés / Subventions d’équipement', 'Fonds propres EBNL'],
                        ['756', 'Cotisations et dons affectés', 'Emplois-Ressources · Ressources'],
                        ['901', 'Contributions volontaires en nature (bénévolat)', 'Classe 9 isolée du bilan'],
                      ]
                  ).map(([num, lib, note]) => (
                    <div key={num} className="px-4 py-3 flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-3">
                        <span className="font-mono-num font-bold text-[#0b4878] dark:text-[#42c6ae]">{num}</span>
                        <span className="font-medium text-[var(--color-text)]">{lib}</span>
                      </div>
                      <span className="text-[12px] text-[var(--color-text-muted)]">{note}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {activeScene === 4 && (
              <div className="space-y-4">
                <div className="rounded-[16px] border border-[var(--color-border)] bg-white/75 dark:bg-[#061f3a]/65 p-4 space-y-2">
                  <div className="text-[11.5px] font-bold uppercase tracking-wider text-[#0d7a68] dark:text-[#42c6ae]">
                    Proposition · Pièce « Facture énergie SBEE »
                  </div>
                  <p className="text-[13.5px] text-[var(--color-text)]">
                    Imputation proposée : Débit <strong>6052 (Fournitures non stockables, électricité)</strong> et Crédit{' '}
                    <strong>4011 (Fournisseurs)</strong>.
                  </p>
                  <div className="text-[12px] text-[var(--color-text-muted)]">
                    Décision :{' '}
                    <strong className="text-[var(--color-text)]">
                      {decisionImputation === 'propose'
                        ? 'Proposée, en attente de votre choix'
                        : decisionImputation === 'accepte'
                        ? 'Acceptée par vous'
                        : decisionImputation === 'modifie'
                        ? 'Modifiée avant validation'
                        : 'Refusée'}
                    </strong>
                  </div>
                </div>
                <div className="flex flex-wrap gap-2">
                  <GlassButton size="sm" variant="mint" onClick={() => setDecisionImputation('accepte')}>
                    Accepter
                  </GlassButton>
                  <GlassButton size="sm" variant="glass" onClick={() => setDecisionImputation('modifie')}>
                    Modifier
                  </GlassButton>
                  <GlassButton size="sm" variant="ghost" onClick={() => setDecisionImputation('refuse')}>
                    Refuser
                  </GlassButton>
                </div>
              </div>
            )}
          </GlassSurface>
        </div>
      </div>
    </section>
  );
}

export function BentoMosaicSection() {
  const tiles = [
    {
      span: 'lg:col-span-6',
      title: 'États financiers',
      desc: 'Bilan, SIG, TFT, tableau emplois-ressources SYSCEBNL et notes annexes.',
      icon: <BilanIcon className="w-6 h-6" />,
      preview: 'Actif = Passif · 24 850 000 FCFA (exemple)',
    },
    {
      span: 'lg:col-span-3',
      title: 'Balance et grand livre',
      desc: 'Soldes d’ouverture, mouvements et soldes de clôture par période.',
      icon: <BalanceIcon className="w-6 h-6" />,
      preview: 'Classes 1 à 9 · Export PDF/CSV',
    },
    {
      span: 'lg:col-span-3',
      title: 'Rapprochement bancaire',
      desc: 'Pointage du relevé contre le compte 521, avec l’écart affiché.',
      icon: <RapprochementIcon className="w-6 h-6" />,
      preview: 'Écart rapproché : 0',
    },
    {
      span: 'lg:col-span-4',
      title: 'Immobilisations',
      desc: 'Amortissement linéaire ou dégressif et écritures de dotation.',
      icon: <ImmobilisationIcon className="w-6 h-6" />,
      preview: '21x–28x · Cession 81x/82x',
    },
    {
      span: 'lg:col-span-4',
      title: 'Budget et analytique',
      desc: 'Ventilation par projet et par convention de financement, avec les écarts.',
      icon: <BudgetIcon className="w-6 h-6" />,
      preview: 'Prévu / Réalisé · Multi-projets',
    },
    {
      span: 'lg:col-span-4',
      title: 'Équipe et audit',
      desc: 'Profils Administration, Collaboration et Inspection, et journal d’audit.',
      icon: <EquipeIcon className="w-6 h-6" />,
      preview: '3 profils · Journal horodaté',
    },
    {
      span: 'lg:col-span-6',
      title: 'Imports et exports',
      desc: 'Modèles de colonnes pour Hypersoft, Perfecto et Sage 100, à valider avec vos fichiers. Export FEC.',
      icon: <ImportIcon className="w-6 h-6" />,
      preview: 'CSV / TSV / FEC 18 colonnes · JSON complet',
    },
    {
      span: 'lg:col-span-6',
      title: 'Lettrage et balance âgée',
      desc: 'Suivi des clients 411 et des fournisseurs 401 par tranche d’échéance.',
      icon: <GrandLivreIcon className="w-6 h-6" />,
      preview: '0–30 j · 31–60 j · 61–90 j · +90 j',
    },
  ];

  return (
    <section className="py-16 lg:py-20 px-4 sm:px-6 lg:px-8 2xl:px-16 max-w-none mx-auto">
      <div className="max-w-2xl space-y-3 mb-10">
        <div className="text-[12px] font-bold uppercase tracking-[0.05em] text-[#0d7a68] dark:text-[#42c6ae]">
          Fonctions
        </div>
        <h2 className="font-display text-[clamp(1.75rem,3vw,2.6rem)] font-light text-[var(--color-text)] leading-[1.12]">
          De la saisie{' '}
          <span className="font-extrabold">à la clôture.</span>
        </h2>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-4">
        {tiles.map((tile) => (
          <motion.div
            key={tile.title}
            whileHover={{ y: -3 }}
            transition={SPRING_LIQUID}
            className={tile.span}
          >
            <GlassSurface level={1} className="p-6 h-full flex flex-col justify-between gap-4">
              <div className="flex items-start justify-between gap-3">
                <div className="space-y-1.5">
                  <h3 className="font-display text-[17px] font-bold text-[var(--color-text)]">
                    {tile.title}
                  </h3>
                  <p className="text-[13.5px] text-[var(--color-text-muted)] leading-relaxed">
                    {tile.desc}
                  </p>
                </div>
                <span className="text-[#0b4878] dark:text-[#42c6ae] shrink-0">{tile.icon}</span>
              </div>
              <div className="pt-3 border-t border-[var(--color-border)] font-mono-num text-[12px] font-medium text-[#0d7a68] dark:text-[#42c6ae]">
                {tile.preview}
              </div>
            </GlassSurface>
          </motion.div>
        ))}
      </div>
    </section>
  );
}

export function StatementsShowcaseSection() {
  const [refMode, setRefMode] = useState<'syscohada' | 'syscebnl'>('syscohada');

  const rows =
    refMode === 'syscohada'
      ? [
          { poste: 'AD', libelle: 'Immobilisations incorporelles et corporelles', val: 14250000 },
          { poste: 'BG', libelle: 'Clients et créances rattachées', val: 4820000 },
          { poste: 'BS', libelle: 'Disponibilités (banques et caisse)', val: 6340000 },
          { poste: 'CA / XI', libelle: 'Capitaux propres et résultat net', val: 16910000 },
        ]
      : [
          { poste: 'AA', libelle: 'Immobilisations affectées aux projets', val: 9400000 },
          { poste: 'FA', libelle: 'Ressources : cotisations, dons et subventions', val: 18600000 },
          { poste: 'GA', libelle: 'Emplois : missions et fonctionnement', val: 15240000 },
          { poste: 'GZ', libelle: 'Excédent ou insuffisance de l’exercice', val: 3360000 },
        ];

  return (
    <section id="referentiels" className="py-16 lg:py-20 px-4 sm:px-6 lg:px-8 2xl:px-16 max-w-none mx-auto">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-8">
        <div className="max-w-xl space-y-2">
          <div className="text-[12px] font-bold uppercase tracking-[0.05em] text-[#0d7a68] dark:text-[#42c6ae]">
            États financiers
          </div>
          <h2 className="font-display text-[clamp(1.75rem,3vw,2.5rem)] font-light text-[var(--color-text)]">
            Bilan, résultat{' '}
            <span className="font-extrabold">et annexes.</span>
          </h2>
        </div>
        <GlassSegmented
          ariaLabel="Basculer entre SYSCOHADA et SYSCEBNL"
          value={refMode}
          onChange={setRefMode}
          options={[
            { value: 'syscohada', label: 'SYSCOHADA' },
            { value: 'syscebnl', label: 'SYSCEBNL' },
          ]}
        />
      </div>

      <GlassSheetStack>
        <GlassSurface level={2} refract className="p-6 sm:p-8 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--color-border)] pb-4">
            <div className="font-display text-[17px] font-bold text-[var(--color-text)]">
              {refMode === 'syscohada'
                ? 'Système normal : bilan et SIG (exemple)'
                : 'SYSCEBNL : bilan et emplois-ressources (exemple)'}
            </div>
            <span className="text-[12px] font-mono-num text-[#0d7a68] dark:text-[#42c6ae] font-semibold">
              Devise : FCFA (XOF)
            </span>
          </div>

          <div className="divide-y divide-[var(--color-border)]">
            {rows.map((r) => (
              <div key={r.poste} className="py-3.5 flex items-center justify-between gap-4">
                <div className="flex items-center gap-3 min-w-0">
                  <span className="font-mono-num text-[12px] font-bold text-[#0b4878] dark:text-[#42c6ae] w-14 shrink-0">
                    {r.poste}
                  </span>
                  <span className="text-[14px] font-medium text-[var(--color-text)] truncate">
                    {r.libelle}
                  </span>
                </div>
                <span className="font-mono-num text-[15px] font-bold text-[var(--color-text)] whitespace-nowrap">
                  <AnimatedCounter value={r.val} />
                </span>
              </div>
            ))}
          </div>
        </GlassSurface>
      </GlassSheetStack>
    </section>
  );
}

export function FiguresBandSection() {
  const figures = [
    { label: 'Comptes du plan SYSCOHADA révisé', val: 1333, suffix: '' },
    { label: 'Comptes du plan SYSCEBNL', val: 1130, suffix: '' },
    { label: 'Colonnes du FEC', val: 18, suffix: '' },
    { label: 'Profils d’accès', val: 3, suffix: '' },
  ];

  return (
    <section className="py-8 px-4 sm:px-6 lg:px-8 2xl:px-16 max-w-none mx-auto">
      <GlassSurface
        level={2}
        className="p-6 sm:p-8 bg-gradient-to-r from-[#e2f6f2]/85 via-white/80 to-[#e6eff7]/85 dark:from-[#082b4f]/85 dark:via-[#0b4878]/55 dark:to-[#082b4f]/85"
      >
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-6">
          {figures.map((f) => (
            <div key={f.label} className="space-y-1">
              <div className="font-display text-[clamp(1.75rem,3vw,2.5rem)] font-light text-[#082b4f] dark:text-[#42c6ae] tabular-nums">
                <AnimatedCounter value={f.val} />
                {f.suffix}
              </div>
              <div className="text-[12.5px] font-medium text-[var(--color-text-muted)]">{f.label}</div>
            </div>
          ))}
        </div>
      </GlassSurface>
    </section>
  );
}

export function SecurityCloisonnementSection() {
  const dossiers = [
    { nom: 'Dossier A · Société commerciale', ref: 'SYSCOHADA Révisé', acces: 'Administration + Saisie' },
    { nom: 'Dossier B · Association & ONG', ref: 'SYSCEBNL Associations', acces: 'Administration + Lecture' },
    { nom: 'Dossier C · Programme bailleur', ref: 'SYSCEBNL Projets', acces: 'Administration + Inspection (expire)' },
  ];

  return (
    <section id="securite" className="relative overflow-hidden py-16 lg:py-24 bg-[#061f3a] text-white">
      <div className="instrument-grid absolute inset-0 opacity-60 pointer-events-none" />
      <div className="relative z-10 max-w-none mx-auto px-4 sm:px-6 lg:px-8 2xl:px-16 space-y-16">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
          <div className="lg:col-span-5 space-y-4">
            <div className="text-[12px] font-bold uppercase tracking-[0.05em] text-[#42c6ae]">
              Sécurité
            </div>
            <h2 className="font-display text-[clamp(1.75rem,3vw,2.5rem)] font-light leading-[1.12]">
              Des droits{' '}
              <span className="font-extrabold">par dossier.</span>
            </h2>
            <div className="flex flex-wrap gap-2 pt-2">
              <span className="px-3.5 py-1.5 rounded-full bg-[#42c6ae] text-[#062a3f] text-[12px] font-bold">
                Administration
              </span>
              <span className="px-3.5 py-1.5 rounded-full liquid-glass-dark text-white text-[12px] font-semibold">
                Collaboration (Saisie ou Valideur)
              </span>
              <span className="px-3.5 py-1.5 rounded-full liquid-glass-dark text-[#c5d4e3] text-[12px] font-semibold">
                Inspection (lecture temporaire)
              </span>
            </div>
          </div>

          <div className="lg:col-span-7 space-y-3">
            {dossiers.map((d, idx) => (
              <div
                key={d.nom}
                className="liquid-glass-dark-2 liquid-rim rounded-[20px] p-5 flex flex-wrap items-center justify-between gap-3"
                style={{ transform: `translateX(${idx * 10}px)` }}
              >
                <div className="flex items-center gap-3">
                  <BouclierIcon className="w-5 h-5 text-[#42c6ae]" />
                  <div>
                    <div className="font-display font-bold text-[15px] text-white">{d.nom}</div>
                    <div className="text-[12px] text-[#c5d4e3]">{d.ref}</div>
                  </div>
                </div>
                <span className="text-[12px] font-mono-num text-[#42c6ae]">{d.acces}</span>
              </div>
            ))}
          </div>
        </div>

        <RoadmapCircles />
      </div>
    </section>
  );
}

export function ImputationSection() {
  return (
    <section className="py-16 lg:py-20 px-4 sm:px-6 lg:px-8 2xl:px-16 max-w-none mx-auto">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
        <div className="lg:col-span-5 space-y-4">
          <div className="text-[12px] font-bold uppercase tracking-[0.05em] text-[#0d7a68] dark:text-[#42c6ae]">
            Imputation
          </div>
          <h2 className="font-display text-[clamp(1.75rem,3vw,2.5rem)] font-light text-[var(--color-text)] leading-[1.12]">
            Le logiciel propose,{' '}
            <span className="font-extrabold">vous décidez.</span>
          </h2>
        </div>

        <div className="lg:col-span-7">
          <GlassSurface level={2} className="p-6 space-y-4">
            <div className="flex items-center gap-2.5 text-[13px] font-bold text-[#0b4878] dark:text-[#42c6ae]">
              <SuggestionIcon className="w-5 h-5" />
              <span>Exemple de proposition</span>
            </div>
            <div className="rounded-[16px] bg-white/75 dark:bg-[#061f3a]/70 border border-[var(--color-border)] p-4 space-y-2 text-[13.5px]">
              <div className="font-semibold text-[var(--color-text)]">
                Pièce saisie : Achat matériel informatique 850 000 FCFA HT (TVA 18 %)
              </div>
              <div className="text-[var(--color-text-muted)]">
                Base : plan SYSCOHADA, compte 2442 (matériel informatique) et TVA récupérable 4451.
              </div>
              <div className="flex flex-wrap items-center gap-3 pt-2 text-[12px] font-mono-num">
                <span className="px-2.5 py-1 rounded-full bg-[#e6eff7] text-[#0b4878] font-semibold">
                  Proposé : 2442 / 4451 / 404
                </span>
                <span className="px-2.5 py-1 rounded-full bg-[#e2f6f2] text-[#0d7a68] font-semibold">
                  Accepté par vous · Journal OD #012
                </span>
              </div>
            </div>
          </GlassSurface>
        </div>
      </div>
    </section>
  );
}

export function InstallationShowcaseSection({ onOpenInstall }: { onOpenInstall: () => void }) {
  return (
    <section className="py-14 lg:py-20 px-4 sm:px-6 lg:px-8 2xl:px-16 max-w-none mx-auto">
      <div className="text-center max-w-2xl mx-auto space-y-3 mb-8">
        <div className="text-[12px] font-bold uppercase tracking-[0.05em] text-[#0d7a68] dark:text-[#42c6ae]">
          Ordinateur, Android et iPhone
        </div>
        <h2 className="font-display text-[clamp(1.75rem,3vw,2.6rem)] font-light text-[var(--color-text)]">
          Installez-le{' '}
          <span className="font-extrabold">sur votre appareil.</span>
        </h2>
        <p className="text-[14.5px] text-[var(--color-text-muted)]">
          Une icône sur le bureau ou l&apos;écran d&apos;accueil, et une ouverture sans barre de navigateur.
        </p>
      </div>

      <DeviceScene />

      <div className="text-center mt-2">
        <GlassButton variant="blue" onClick={onOpenInstall}>
          <InstallationIcon className="w-4 h-4" />
          Voir le guide d&apos;installation
        </GlassButton>
      </div>
    </section>
  );
}

export function PricingSection({ onSelectPlan }: { onSelectPlan: () => void }) {
  const [cadence, setCadence] = useState<'mensuel' | 'annuel'>('annuel');

  return (
    <section id="tarifs" className="py-16 lg:py-24 px-4 sm:px-6 lg:px-8 2xl:px-16 max-w-none mx-auto space-y-10">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div className="max-w-xl space-y-2">
          <div className="text-[12px] font-bold uppercase tracking-[0.05em] text-[#0d7a68] dark:text-[#42c6ae]">
            Abonnement · prix indicatifs, paiement en ligne pas encore disponible
          </div>
          <h2 className="font-display text-[clamp(1.75rem,3vw,2.6rem)] font-light text-[var(--color-text)]">
            Les formules{' '}
            <span className="font-extrabold">et leurs limites.</span>
          </h2>
        </div>
        <GlassSegmented
          ariaLabel="Fréquence de facturation"
          value={cadence}
          onChange={setCadence}
          options={[
            { value: 'mensuel', label: 'Mensuel' },
            { value: 'annuel', label: 'Annuel' },
          ]}
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-stretch">
        {TARIFS_COMPTA_PLUS.map((plan) => {
          const prix = cadence === 'annuel' ? plan.prixAnnuelFcfa : plan.prixMensuelFcfa;
          return (
            <GlassSurface
              key={plan.id}
              level={plan.misEnAvant ? 2 : 1}
              refract={plan.misEnAvant}
              className={`p-6 sm:p-7 flex flex-col justify-between gap-6 ${
                plan.misEnAvant ? 'border-[#42c6ae]/60 ring-1 ring-[#42c6ae]/30' : ''
              }`}
            >
              <div className="space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <div className="text-[12px] font-semibold text-[#0d7a68] dark:text-[#42c6ae]">
                      {plan.cible}
                    </div>
                    <h3 className="font-display text-[22px] font-extrabold text-[var(--color-text)]">
                      {plan.nom}
                    </h3>
                  </div>
                  {plan.misEnAvant && (
                    <span className="px-3 py-1 rounded-full bg-[#42c6ae] text-[#062a3f] text-[11px] font-bold">
                      Recommandé
                    </span>
                  )}
                </div>
                <p className="text-[13.5px] text-[var(--color-text-muted)]">{plan.description}</p>
                <div className="pt-2">
                  <span className="font-display text-[32px] font-light text-[var(--color-text)] tabular-nums">
                    {prix.toLocaleString('fr-FR')}
                  </span>{' '}
                  <span className="text-[13px] font-medium text-[var(--color-text-muted)]">
                    FCFA / mois (exemple)
                  </span>
                </div>
                <ul className="space-y-2 pt-3 border-t border-[var(--color-border)] text-[13px] text-[var(--color-text)]">
                  <li>· {plan.limites.dossiers}</li>
                  <li>· {plan.limites.utilisateurs}</li>
                  <li>· {plan.limites.referentiels}</li>
                  <li>· {plan.limites.interop}</li>
                </ul>
              </div>
              <GlassButton
                variant={plan.misEnAvant ? 'mint' : 'blue'}
                onClick={onSelectPlan}
                className="w-full"
              >
                Ouvrir un compte ({plan.nom})
                <FlecheDroiteIcon className="w-4 h-4" />
              </GlassButton>
            </GlassSurface>
          );
        })}
      </div>

      {/* Tableau comparatif */}
      <GlassSurface level={1} className="overflow-x-auto">
        <table className="w-full text-[13px]">
          <thead className="border-b border-[var(--color-border)] text-[11.5px] uppercase tracking-wider text-[var(--color-text-muted)]">
            <tr>
              <th className="text-left px-5 py-3.5">Critère</th>
              {TARIFS_COMPTA_PLUS.map((p) => (
                <th key={p.id} className="text-left px-4 py-3.5 font-bold text-[var(--color-text)]">
                  {p.nom}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--color-border)]">
            {(
              [
                ['Dossiers', 'dossiers'],
                ['Sous-comptes', 'utilisateurs'],
                ['Référentiels', 'referentiels'],
                ['Interopérabilité', 'interop'],
                ['Imputation', 'imputation'],
                ['Accompagnement', 'support'],
              ] as const
            ).map(([label, key]) => (
              <tr key={key}>
                <td className="px-5 py-3 font-semibold text-[var(--color-text)]">{label}</td>
                {TARIFS_COMPTA_PLUS.map((p) => (
                  <td key={p.id} className="px-4 py-3 text-[var(--color-text-muted)]">
                    {p.limites[key]}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </GlassSurface>
    </section>
  );
}

const FAQ_ITEMS = [
  {
    q: 'Le logiciel gère-t-il les associations et les projets ?',
    a: 'Oui. Vous choisissez SYSCEBNL Associations, SYSCEBNL Projets ou SYSCOHADA Révisé à l’ouverture du dossier. Le plan comptable et les états suivent ce choix.',
  },
  {
    q: 'Comment fonctionnent les profils ?',
    a: 'L’administrateur crée un compte par collaborateur (Saisie ou Valideur) et des comptes d’inspection en lecture seule, avec une date d’expiration.',
  },
  {
    q: 'Puis-je importer depuis Hypersoft, Perfecto ou Sage ?',
    a: 'Des modèles de colonnes existent pour ces trois logiciels et pour le FEC. Ils restent à valider avec de vrais fichiers : essayez d’abord avec un petit export.',
  },
  {
    q: 'Le logiciel modifie-t-il mes écritures seul ?',
    a: 'Non. Il propose une imputation d’après vos écritures précédentes. Rien n’est enregistré sans votre accord.',
  },
];

export function FaqSection() {
  const [openIdx, setOpenIdx] = useState<number | null>(0);

  return (
    <section className="py-12 lg:py-16 px-4 sm:px-6 lg:px-8 2xl:px-16 max-w-none space-y-6">
      <div className="text-center space-y-2">
        <div className="text-[12px] font-bold uppercase tracking-[0.05em] text-[#0d7a68] dark:text-[#42c6ae]">
          FAQ
        </div>
        <h2 className="font-display text-[clamp(1.65rem,2.8vw,2.25rem)] font-light text-[var(--color-text)]">
          Questions <span className="font-extrabold">fréquentes</span>
        </h2>
      </div>

      <div className="space-y-3">
        {FAQ_ITEMS.map((item, idx) => {
          const open = openIdx === idx;
          return (
            <GlassSurface key={item.q} level={1} className="overflow-hidden">
              <button
                type="button"
                aria-expanded={open}
                onClick={() => setOpenIdx(open ? null : idx)}
                className="w-full px-5 py-4 text-left flex items-center justify-between gap-4 cursor-pointer"
              >
                <span className="font-display font-bold text-[15px] text-[var(--color-text)]">{item.q}</span>
                <FlecheBasIcon
                  className={`w-4 h-4 text-[#0d7a68] dark:text-[#42c6ae] transition-transform duration-200 ${
                    open ? 'rotate-180' : ''
                  }`}
                />
              </button>
              {open && (
                <motion.div
                  initial={{ opacity: 0, y: -4 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={SPRING_LIQUID}
                  className="px-5 pb-4 text-[13.5px] text-[var(--color-text-muted)] leading-relaxed border-t border-[var(--color-border)] pt-3"
                >
                  {item.a}
                </motion.div>
              )}
            </GlassSurface>
          );
        })}
      </div>
    </section>
  );
}
