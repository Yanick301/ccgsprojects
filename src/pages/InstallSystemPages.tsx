import { CGU, CONFIDENTIALITE, EDITEUR, VERSION_CGU } from '../lib/legal';
import React from 'react';
import {
  AlerteIcon,
  BouclierIcon,
  FlecheGaucheIcon,
  HorsLigneIcon,
  InstallationIcon,
  ReglagesIcon,
  SuccesIcon,
} from '../components/icons/ComptaIcons';
import { GlassBadge, GlassButton, GlassSurface } from '../components/glass/GlassKit';
import { AmbientBackground, DeviceScene } from '../components/visuals/ComptaVisuals';

export interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

interface InstallAppPageProps {
  deferredPrompt: BeforeInstallPromptEvent | null;
  isStandalone: boolean;
  onTriggerInstall: () => void;
  onBack?: () => void;
}

export function InstallAppPage({
  deferredPrompt,
  isStandalone,
  onTriggerInstall,
  onBack,
}: InstallAppPageProps) {
  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          {onBack && (
            <button
              type="button"
              onClick={onBack}
              className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-[#0b4878] dark:text-[#42c6ae] mb-3 cursor-pointer"
            >
              <FlecheGaucheIcon className="w-4 h-4" />
              <span>Retour</span>
            </button>
          )}
          <h1 className="font-display text-[26px] sm:text-[32px] font-bold text-[var(--color-text)]">
            <span className="font-light">Installer</span> COMPTA+
          </h1>
          </div>

        {isStandalone ? (
          <GlassBadge tone="mint">
            <SuccesIcon className="w-3.5 h-3.5" />
            <span>Logiciel déjà installé</span>
          </GlassBadge>
        ) : (
          <GlassButton
            variant="mint"
            size="md"
            disabled={!deferredPrompt}
            onClick={onTriggerInstall}
          >
            <InstallationIcon className="w-4 h-4" />
            <span>
              {deferredPrompt
                ? 'Installer sur cet appareil'
                : 'Installer depuis le navigateur'}
            </span>
          </GlassButton>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {[
          {
            os: 'Ordinateur (Chrome ou Edge)',
            steps: [
              'Ouvrez COMPTA+ dans Chrome ou Edge.',
              'Cliquez sur l’icône d’installation à droite de la barre d’adresse.',
              'Confirmez avec « Installer ». Le logiciel s’ajoute à vos applications.',
            ],
          },
          {
            os: 'Android (Chrome)',
            steps: [
              'Ouvrez le menu à trois points de Chrome.',
              'Sélectionnez « Ajouter à l’écran d’accueil » puis « Installer ».',
              'Lancez COMPTA+ depuis l’écran d’accueil.',
            ],
          },
          {
            os: 'iPhone et iPad (Safari)',
            steps: [
              'Ouvrez COMPTA+ dans Safari.',
              'Touchez le bouton Partager.',
              'Choisissez « Sur l’écran d’accueil » puis validez.',
            ],
          },
        ].map((card) => (
          <GlassSurface key={card.os} level={1} className="p-6 space-y-4">
            <div className="flex items-center gap-2.5">
              <InstallationIcon className="w-5 h-5 text-[#0b4878] dark:text-[#42c6ae]" />
              <h2 className="font-display text-[17px] font-bold text-[var(--color-text)]">
                {card.os}
              </h2>
            </div>
            <ol className="space-y-2.5 text-[13px] text-[var(--color-text-muted)]">
              {card.steps.map((s, idx) => (
                <li key={idx} className="flex items-start gap-2.5">
                  <span className="font-mono-num text-[11.5px] font-bold px-2 py-0.5 rounded-full bg-[#e6eff7] dark:bg-[#0b4878]/50 text-[#0b4878] dark:text-[#42c6ae] shrink-0">
                    {idx + 1}
                  </span>
                  <span>{s}</span>
                </li>
              ))}
            </ol>
          </GlassSurface>
        ))}
      </div>

      <GlassSurface level={2} className="p-6 sm:p-8 bg-[#082b4f]/95 text-white border-[#1b4470]">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-5 space-y-3">
            <GlassBadge tone="mint">Installable</GlassBadge>
            <h2 className="font-display text-[22px] font-bold text-white">
              Sur ordinateur, tablette et téléphone
            </h2>
            <p className="text-[13.5px] text-[#c5d4e3] leading-relaxed">
              Vous retrouvez vos écritures et vos états financiers sur chaque appareil, en thème clair ou sombre.
            </p>
          </div>
          <div className="lg:col-span-7">
            <DeviceScene />
          </div>
        </div>
      </GlassSurface>
    </div>
  );
}

export type SystemPageKind =
  | '404'
  | '500'
  | 'hors-ligne'
  | 'maintenance'
  | 'acces-refuse'
  | 'mentions-legales'
  | 'confidentialite'
  | 'cgu';

export function SystemStatusPage({
  kind,
  onBack,
  onRetry,
}: {
  kind: SystemPageKind;
  onBack: () => void;
  onRetry?: () => void;
}) {
  if (kind === 'mentions-legales' || kind === 'confidentialite' || kind === 'cgu') {
    const isMentions = kind === 'mentions-legales';
    return (
      <div className="relative min-h-screen bg-[#061f3a] text-white overflow-hidden px-4 py-12">
        <AmbientBackground variant="dark" />
        <div className="relative z-10 max-w-3xl mx-auto space-y-6">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-2 text-[13.5px] font-semibold text-[#42c6ae] cursor-pointer"
          >
            <FlecheGaucheIcon className="w-4 h-4" />
            <span>Retour à COMPTA+</span>
          </button>

          <GlassSurface level={2} tone="dark" className="p-8 space-y-5">
            <GlassBadge tone="mint">CCGS Conseils et Expertises</GlassBadge>
            <h1 className="font-display text-[28px] sm:text-[34px] font-bold text-white">
              {isMentions ? 'Mentions légales' : kind === 'cgu' ? 'Conditions générales d’utilisation' : 'Politique de confidentialité'}
            </h1>
            {isMentions ? (
              <div className="space-y-4 text-[14px] text-[#c5d4e3] leading-relaxed">
                {([
                  ['Éditeur', EDITEUR.denomination],
                  ['Forme juridique', EDITEUR.formeJuridique],
                  ['Capital', EDITEUR.capital],
                  ['Siège social', EDITEUR.siege],
                  ['Immatriculation (RCCM)', EDITEUR.immatriculation],
                  ['IFU', EDITEUR.ifu],
                  ['Directeur de la publication', EDITEUR.directeurPublication],
                  ['Contact', EDITEUR.contact],
                  ['Hébergement', EDITEUR.hebergeur],
                  ['Droit applicable', EDITEUR.droitApplicable],
                  ['Autorité de protection des données', EDITEUR.autoriteProtection],
                ] as const).map(([k, v]) => (
                  <p key={k}>
                    <strong className="text-white">{k} :</strong> {v || <em className="text-[#8fa6bd]">à compléter</em>}
                  </p>
                ))}
                <p>
                  <strong className="text-white">Logiciel :</strong> COMPTA+, logiciel comptable dédié aux référentiels SYSCOHADA révisé et SYSCEBNL, appuyé par le cabinet <strong>CCGS Conseils et Expertises</strong>.
                </p>
                <p>
                  <strong className="text-white">Propriété intellectuelle :</strong> La marque COMPTA+, son interface et ses modèles d’états sont protégés par le droit de la propriété intellectuelle.
                </p>
              </div>
            ) : (
              <div className="space-y-5 text-[14px] text-[#c5d4e3] leading-relaxed">
                {kind === 'cgu' && <p className="text-[12.5px] text-[#8fa6bd]">Version {VERSION_CGU}</p>}
                {(kind === 'cgu' ? CGU : CONFIDENTIALITE).map((sec) => (
                  <section key={sec.titre} className="space-y-2">
                    <h2 className="font-display text-[16px] font-bold text-white">{sec.titre}</h2>
                    {sec.paragraphes.map((t) => (
                      <p key={t}>{t}</p>
                    ))}
                  </section>
                ))}
              </div>
            )}
          </GlassSurface>
        </div>
      </div>
    );
  }

  const copy: Record<
    Exclude<SystemPageKind, 'mentions-legales' | 'confidentialite' | 'cgu'>,
    { code: string; title: string; desc: string; icon: React.ComponentType<{ className?: string }> }
  > = {
    '404': {
      code: '404',
      title: 'Page introuvable',
      desc: 'Cette adresse ne correspond à aucune page du logiciel.',
      icon: AlerteIcon,
    },
    '500': {
      code: '500',
      title: 'Erreur technique',
      desc: 'Une erreur est survenue. Vos écritures validées sont conservées.',
      icon: AlerteIcon,
    },
    'hors-ligne': {
      code: 'Hors ligne',
      title: 'Connexion interrompue',
      desc: 'Vous êtes hors ligne. Vérifiez votre connexion puis actualisez la page.',
      icon: HorsLigneIcon,
    },
    maintenance: {
      code: 'Maintenance',
      title: 'Maintenance en cours',
      desc: 'Le logiciel est en maintenance. Réessayez dans quelques minutes.',
      icon: ReglagesIcon,
    },
    'acces-refuse': {
      code: '403',
      title: 'Accès refusé',
      desc: 'Votre profil (Inspection ou lecture seule) ne permet pas d’ouvrir cette page.',
      icon: BouclierIcon,
    },
  };

  const info = copy[kind];
  const Icon = info.icon;

  return (
    <div className="min-h-[65vh] flex items-center justify-center p-4">
      <GlassSurface level={2} className="max-w-lg w-full p-8 text-center space-y-5">
        <div className="mx-auto w-14 h-14 rounded-2xl bg-[#0b4878]/10 dark:bg-[#42c6ae]/15 text-[#0b4878] dark:text-[#42c6ae] flex items-center justify-center">
          <Icon className="w-7 h-7" />
        </div>
        <div className="space-y-2">
          <div className="font-mono-num text-[12px] font-bold uppercase tracking-widest text-[#0d7a68] dark:text-[#42c6ae]">
            {info.code}
          </div>
          <h1 className="font-display text-[24px] font-bold text-[var(--color-text)]">
            {info.title}
          </h1>
          <p className="text-[14px] text-[var(--color-text-muted)] leading-relaxed">
            {info.desc}
          </p>
        </div>
        <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
          {onRetry && (
            <GlassButton variant="mint" size="sm" onClick={onRetry}>
              Réessayer
            </GlassButton>
          )}
          <GlassButton variant="blue" size="sm" onClick={onBack}>
            Retour au tableau de bord
          </GlassButton>
        </div>
      </GlassSurface>
    </div>
  );
}
