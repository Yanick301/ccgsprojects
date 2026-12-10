import React, { useEffect, useState } from 'react';
import { TutorialTour } from '../components/TutorialTour';
import { TOURS, type TourId } from '../lib/tutorial';
import { motion } from 'motion/react';
import { api } from '../api';
import { EASE_SETTLE, SPRING_LIQUID } from '../design/tokens';
import type {
  Dossier,
  Exercice,
  ProfilConnexion,
  RegimeFiscal,
  TypeComptabiliteChoice,
  UtilisateurCompte,
} from '../lib/types';
import {
  AnalytiqueIcon,
  SuggestionIcon,
  BouclierIcon,
  DossierIcon,
  EquipeIcon,
  FlecheDroiteIcon,
  FlecheGaucheIcon,
  InstallationIcon,
  LettrageIcon,
  LuneIcon,
  OeilIcon,
  PlanComptableIcon,
  SoleilIcon,
  SuccesIcon,
} from '../components/icons/ComptaIcons';
import {
  GlassButton,
  GlassInput,
  GlassSelect,
  GlassSurface,
} from '../components/glass/GlassKit';
import {
  AmbientBackground,
  HeroGlassPlus3D,
  ZenrixaWorkflowBand,
} from '../components/visuals/ComptaVisuals';
import {
  ImputationSection,
  BentoMosaicSection,
  FaqSection,
  FiguresBandSection,
  InstallationShowcaseSection,
  PinnedStorySection,
  PricingSection,
  SecurityCloisonnementSection,
  StatementsShowcaseSection,
} from './LandingSections';
import { StandardsMarquee, BalancePlayground, RolesSection, JourneySection } from './LandingWow';
import { FaqPage } from './FaqPage';
import { HeroFinanceScene } from '../components/visuals/HeroFinanceScene';

export interface AuthSuccessPayload {
  token: string;
  user: UtilisateurCompte;
  createdDossier?: Dossier;
  createdExercice?: Exercice;
}

interface LandingAuthPageProps {
  initialView?: 'landing' | 'auth';
  isDark?: boolean;
  onToggleTheme?: () => void;
  onOpenLegal?: (page: 'mentions-legales' | 'confidentialite' | 'cgu' | 'installation') => void;
  onAuthenticated: (payload: AuthSuccessPayload) => void;
  onNotify: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

type AuthTab = 'register' | 'admin' | 'collab' | 'inspection' | 'forgot';

const TYPES_COMPTABILITE: Array<{
  id: TypeComptabiliteChoice;
  titre: string;
  sousTitre: string;
  description: string;
  points: string[];
}> = [
  {
    id: 'syscebnl-asso',
    titre: 'SYSCEBNL Associations',
    sousTitre: 'Associations, ONG, fondations et ordres',
    description:
      'Tableau emplois-ressources, cotisations, dons, subventions et valorisation du bénévolat en classe 9.',
    points: ['Plan SYSCEBNL de 1 130 comptes', 'Classe 9 séparée du bilan', 'Fonds dédiés et reportables'],
  },
  {
    id: 'syscebnl-projet',
    titre: 'SYSCEBNL Projets',
    sousTitre: 'Projets de développement et programmes',
    description:
      'Plusieurs projets et bailleurs, conventions de financement, ventilation analytique et suivi du budget.',
    points: ['Plusieurs projets et bailleurs', 'Ventilation analytique par ligne', 'Rapports bailleurs et FEC'],
  },
  {
    id: 'syscohada',
    titre: 'SYSCOHADA Révisé',
    sousTitre: 'Sociétés commerciales, PME et cabinets',
    description:
      'Système normal et SMT : bilan, compte de résultat, SIG, TFT, TVA et notes annexes.',
    points: ['Plan SYSCOHADA de 1 333 comptes', 'Imports Hypersoft, Perfecto et Sage (modèles)', 'Balance âgée et cessions 81x/82x'],
  },
];

export function ComptaPlusMark({ className = 'w-8 h-8' }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" className={className} role="img" aria-label="Logo COMPTA+">
      <rect x="2" y="2" width="60" height="60" rx="16" fill="#0b4878" stroke="rgba(255,255,255,0.28)" strokeWidth="1.5" />
      <rect x="27" y="14" width="10" height="36" rx="5" fill="#ffffff" />
      <rect x="14" y="27" width="36" height="10" rx="5" fill="#42c6ae" />
      <circle cx="48" cy="16" r="5.5" fill="#f23436" />
    </svg>
  );
}

const LIVE_AMOUNTS = ['2 360 000', '1 180 000', '845 500', '3 920 000', '612 000'];
function LiveBalance() {
  const [i, setI] = useState(0);
  useEffect(() => {
    const t = setInterval(() => setI((x) => (x + 1) % LIVE_AMOUNTS.length), 2400);
    return () => clearInterval(t);
  }, []);
  return (
    <motion.div
      key={i}
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35 }}
      className="font-mono-num text-[14px] font-bold text-white mt-1 whitespace-nowrap"
    >
      {LIVE_AMOUNTS[i]} = {LIVE_AMOUNTS[i]} <span className="text-[#42c6ae]">✓</span>
    </motion.div>
  );
}

export function LandingAuthPage({
  initialView = 'landing',
  isDark = false,
  onToggleTheme,
  onOpenLegal,
  onAuthenticated,
  onNotify,
}: LandingAuthPageProps) {
  const [view, setView] = useState<'landing' | 'types' | 'auth' | 'faq'>(initialView);
  const [selectedType, setSelectedType] = useState<TypeComptabiliteChoice>('syscohada');
  const [authTab, setAuthTab] = useState<AuthTab>('admin');

  // Champs STRICTEMENT VIDES au montage (aucun pré-remplissage ni placeholder textuel)
  const [nom, setNom] = useState('');
  const [structureNom, setStructureNom] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [passwordConfirm, setPasswordConfirm] = useState('');
  const [pays, setPays] = useState('BJ');
  const [regime, setRegime] = useState<RegimeFiscal>('normal');
  const [showPassword, setShowPassword] = useState(false);
  const [forgotSent, setForgotSent] = useState(false);
  const [resetCode, setResetCode] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  // Parallax du héros & capsule navigation au défilement
  const [pointer, setPointer] = useState({ x: 0, y: 0 });
  const [scrollProgress, setScrollProgress] = useState(0);
  const [navCondensed, setNavCondensed] = useState(false);
  const [navHidden, setNavHidden] = useState(false);

  useEffect(() => {
    let lastY = window.scrollY;
    let raf = 0;
    const onScroll = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        const y = window.scrollY;
        const max = Math.max(document.documentElement.scrollHeight - window.innerHeight, 1);
        setScrollProgress(Math.min(1, y / max));
        setNavCondensed(y > 60);
        if (y > 220 && y > lastY + 8) {
          setNavHidden(true);
        } else if (y < lastY - 6 || y < 120) {
          setNavHidden(false);
        }
        lastY = y;
      });
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('scroll', onScroll);
    };
  }, []);

  const [typeChosen, setTypeChosen] = useState(false);
  /** Étape 1 : page « Choisissez votre logiciel », avant la connexion ou l'inscription. */
  const openAuth = (tab: AuthTab, type?: TypeComptabiliteChoice) => {
    if (type) {
      setSelectedType(type);
      setTypeChosen(true);
    }
    setAuthTab(tab);
    setForgotSent(false);
    setAuthError(null);
    setView('types');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };
  /** Étape 2 : formulaire de connexion ou d'inscription une fois le logiciel choisi. */
  const goAuth = (tab: AuthTab) => {
    setAuthTab(tab);
    setAuthError(null);
    setForgotSent(false);
    setView('auth');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const [authTour, setAuthTour] = useState<TourId | null>(null);

  const [cguOk, setCguOk] = useState(false);

  const handleRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    if (password.length < 6) {
      setAuthError('Le mot de passe doit contenir au moins 6 caractères.');
      return;
    }
    if (password !== passwordConfirm) {
      setAuthError('La confirmation du mot de passe ne correspond pas.');
      return;
    }
    if (!cguOk) {
      setAuthError('Veuillez accepter les conditions d’utilisation pour créer votre compte.');
      return;
    }
    setSubmitting(true);
    try {
      const res = await api.register({
        acceptCgu: true,
        nom,
        structureNom,
        email,
        password,
        typeComptabilite: selectedType,
        pays,
        regime,
      });
      onAuthenticated({
        token: res.token,
        user: res.user,
        createdDossier: res.dossier,
        createdExercice: res.exercice,
      });
      onNotify(`Compte d'administration créé et dossier « ${res.dossier.nom} » prêt.`, 'success');
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : "Erreur lors de l'inscription.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    const profil: ProfilConnexion =
      authTab === 'admin' ? 'admin' : authTab === 'inspection' ? 'inspection' : 'collab';
    setSubmitting(true);
    try {
      const res = await api.login({ email, password, profil });
      onAuthenticated({ token: res.token, user: res.user });
      onNotify(`Bienvenue ${res.user.nom}.`, 'success');
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Identifiants invalides.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleForgotSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    if (!email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setAuthError('Veuillez saisir une adresse e-mail valide.');
      return;
    }
    setSubmitting(true);
    try {
      const res = await api.forgotPassword(email.trim());
      setForgotSent(true);
      onNotify('Code de vérification généré pour votre compte.', 'success');
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Impossible de préparer la réinitialisation.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleResetSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    if (!resetCode.trim()) {
      setAuthError('Saisissez le code de vérification.');
      return;
    }
    if (newPassword.length < 6) {
      setAuthError('Le nouveau mot de passe doit contenir au moins 6 caractères.');
      return;
    }
    setSubmitting(true);
    try {
      const res = await api.resetPassword({
        email: email.trim(),
        code: resetCode.trim(),
        newPassword,
      });
      setForgotSent(false);
      setResetCode('');
      setNewPassword('');
      onAuthenticated({ token: res.token, user: res.user });
      onNotify('Mot de passe réinitialisé. Connexion réussie.', 'success');
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Code invalide ou expiré.');
    } finally {
      setSubmitting(false);
    }
  };

  // =========================================================================
  // VUE « CHOISISSEZ VOTRE LOGICIEL » (étape avant connexion / inscription)
  // =========================================================================
  if (view === 'faq') {
    return (
      <div className="relative min-h-[100svh] bg-[#061f3a] text-white overflow-x-hidden">
        <AmbientBackground variant="dark" />
        <div className="relative z-10 max-w-none px-4 sm:px-8 lg:px-12 2xl:px-20 py-8">
          <button type="button" onClick={() => setView('landing')} className="inline-flex items-center gap-1.5 text-[13.5px] font-semibold text-[#c5d4e3] hover:text-white cursor-pointer mb-6">
            ← Retour
          </button>
          <FaqPage dark />
          <div className="mt-10 flex gap-3">
            <button type="button" onClick={() => openAuth('register', selectedType)} className="rounded-full bg-[#42c6ae] px-6 py-3 text-[14px] font-bold text-[#062a3f] cursor-pointer">Accéder au logiciel</button>
          </div>
        </div>
      </div>
    );
  }

  if (view === 'types') {
    const chosen = TYPES_COMPTABILITE.find((c) => c.id === selectedType)!;
    return (
      <div className="relative min-h-[100svh] flex flex-col bg-[#061f3a] text-white overflow-x-hidden">
        <AmbientBackground variant="dark" />
        <header className="relative z-20 px-4 sm:px-6 lg:px-10 h-16 flex items-center justify-between gap-4 border-b border-white/10">
          <button type="button" onClick={() => setView('landing')} className="flex items-center gap-2.5 cursor-pointer">
            <ComptaPlusMark className="w-8 h-8" />
            <span className="font-display font-extrabold text-[19px] tracking-tight">
              COMPTA<span className="text-[#42c6ae]">+</span>
            </span>
          </button>
          <div className="flex items-center gap-3">
            {onToggleTheme && (
              <button type="button" onClick={onToggleTheme} aria-label="Basculer le thème clair ou sombre" className="h-9 w-9 rounded-full liquid-glass-dark inline-flex items-center justify-center text-white cursor-pointer">
                {isDark ? <SoleilIcon className="w-4 h-4" /> : <LuneIcon className="w-4 h-4" />}
              </button>
            )}
            <button type="button" onClick={() => setView('landing')} className="inline-flex items-center gap-1.5 text-[13.5px] font-semibold text-[#c5d4e3] hover:text-white cursor-pointer">
              <FlecheGaucheIcon className="w-4 h-4" />
              Retour
            </button>
          </div>
        </header>

        <main className="relative z-10 flex-1 w-full px-4 sm:px-8 lg:px-12 2xl:px-20 py-10 lg:py-14 flex flex-col gap-10">
          <div className="space-y-3 max-w-[720px]">
            <div className="text-[11.5px] font-bold uppercase tracking-[0.05em] text-[#42c6ae]">Étape 1 sur 3</div>
            <h1 className="font-display text-[clamp(2.2rem,5vw,3.6rem)] leading-[1.03] tracking-tight">
              <span className="font-light">Choisissez votre</span> <span className="font-extrabold text-[#42c6ae]">logiciel</span>
            </h1>
            <p className="text-[15px] text-[#c5d4e3] leading-relaxed">
              Un logiciel par type de comptabilité. Choisissez celui de votre structure, puis connectez-vous ou créez un compte.
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-5" role="radiogroup" aria-label="Type de comptabilité">
            {TYPES_COMPTABILITE.map((t) => {
              const active = typeChosen && t.id === selectedType;
              return (
                <button
                  key={t.id}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  onClick={() => { setSelectedType(t.id); setTypeChosen(true); }}
                  className={`text-left rounded-[26px] p-7 flex flex-col gap-5 border backdrop-blur-xl transition-all duration-300 cursor-pointer ${
                    active
                      ? 'bg-white/[0.14] border-[#42c6ae] shadow-[0_0_0_1px_#42c6ae,0_40px_80px_-30px_rgba(66,198,174,0.55)] -translate-y-1'
                      : 'bg-white/[0.06] border-white/15 hover:bg-white/[0.1] hover:-translate-y-1'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="grid place-items-center h-12 w-12 rounded-[16px] bg-gradient-to-br from-[#42c6ae] to-[#0b4878]">
                      <ComptaPlusMark className="w-7 h-7" />
                    </span>
                    <span className={`h-6 w-6 rounded-full border-2 grid place-items-center ${active ? 'border-[#42c6ae] bg-[#42c6ae]' : 'border-white/35'}`} aria-hidden="true">
                      {active && <SuccesIcon className="w-3.5 h-3.5 text-[#062a3f]" />}
                    </span>
                  </div>
                  <div>
                    <div className="font-display text-[24px] font-extrabold leading-tight">{t.titre}</div>
                    <div className="text-[13.5px] text-[#9fb4c8] mt-1">{t.sousTitre}</div>
                  </div>
                  <p className="text-[14px] leading-relaxed text-[#d6e2ee]">{t.description}</p>
                  <ul className="space-y-2 mt-auto pt-2 border-t border-white/10">
                    {t.points.map((p) => (
                      <li key={p} className="flex gap-2.5 text-[13px] text-[#c5d4e3]">
                        <SuccesIcon className="w-4 h-4 text-[#42c6ae] shrink-0 mt-0.5" />
                        <span>{p}</span>
                      </li>
                    ))}
                  </ul>
                </button>
              );
            })}
          </div>

          <div className={`rounded-[24px] border border-white/15 bg-white/[0.07] backdrop-blur-xl p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 transition-opacity ${typeChosen ? 'opacity-100' : 'opacity-60'}`}>
            <div>
              <div className="text-[11px] font-bold uppercase tracking-[0.05em] text-[#9fb4c8]">Étape 2 sur 3</div>
              <div className="font-display text-[19px] font-bold">
                {typeChosen ? chosen.titre : 'Sélectionnez un logiciel ci-dessus'}
              </div>
            </div>
            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                disabled={!typeChosen}
                onClick={() => goAuth('admin')}
                className="h-12 px-7 rounded-full bg-[#42c6ae] hover:bg-[#52d1ba] disabled:opacity-40 disabled:cursor-not-allowed text-[#062a3f] text-[14px] font-bold cursor-pointer shadow-[0_16px_30px_-14px_rgba(66,198,174,0.9)]"
              >
                Se connecter
              </button>
              <button
                type="button"
                disabled={!typeChosen}
                onClick={() => goAuth('register')}
                className="h-12 px-7 rounded-full border border-white/30 hover:border-white/60 disabled:opacity-40 disabled:cursor-not-allowed text-white text-[14px] font-bold cursor-pointer"
              >
                Créer un compte
              </button>
            </div>
          </div>
        </main>
      </div>
    );
  }

  // =========================================================================
  // VUE CONNEXION / INSCRIPTION / MOT DE PASSE OUBLIÉ (Écran scindé Liquid Glass)
  // =========================================================================
  if (view === 'auth') {
    const activeTypeCard = TYPES_COMPTABILITE.find((c) => c.id === selectedType) ?? TYPES_COMPTABILITE[2];
    const tabMeta: Array<{ id: AuthTab; label: string; desc: string }> = [
      { id: 'admin', label: 'Administration', desc: 'Compte principal : dossiers et sous-comptes' },
      { id: 'collab', label: 'Collaboration', desc: 'Sous-compte Saisie ou Valideur' },
      { id: 'inspection', label: 'Inspection', desc: 'Sous-compte temporaire, lecture et audit' },
      { id: 'register', label: 'Inscription', desc: 'Créer un compte d’administration' },
    ];

    return (
      <div className="relative min-h-[100svh] flex flex-col bg-[#061f3a] text-white overflow-x-hidden">
        <AmbientBackground variant="dark" />

        <header className="relative z-20 px-4 sm:px-6 lg:px-10 h-16 flex items-center justify-between gap-4 border-b border-white/10">
          <button
            type="button"
            onClick={() => setView('landing')}
            className="flex items-center gap-2.5 text-left cursor-pointer"
          >
            <ComptaPlusMark className="w-8 h-8" />
            <span className="font-display font-extrabold text-[19px] tracking-tight text-white">
              COMPTA<span className="text-[#42c6ae]">+</span>
            </span>
          </button>

          <div className="flex items-center gap-3">
            {onToggleTheme && (
              <button
                type="button"
                onClick={onToggleTheme}
                aria-label="Basculer le thème clair ou sombre"
                className="h-9 w-9 rounded-full liquid-glass-dark inline-flex items-center justify-center text-white cursor-pointer"
              >
                {isDark ? <SoleilIcon className="w-4 h-4" /> : <LuneIcon className="w-4 h-4" />}
              </button>
            )}
            <button
              type="button"
              onClick={() => setAuthTour(authTab === 'register' ? 'inscription' : 'connexion')}
              className="h-9 px-4 rounded-full bg-[#42c6ae] text-[#062a3f] text-[13px] font-bold cursor-pointer"
            >
              Visite guidée
            </button>
            <button
              type="button"
              onClick={() => setView('types')}
              className="inline-flex items-center gap-1.5 text-[13.5px] font-semibold text-[#c5d4e3] hover:text-white cursor-pointer"
            >
              <FlecheGaucheIcon className="w-4 h-4" />
              Changer de logiciel
            </button>
          </div>
        </header>

        <main className="relative z-10 flex-1 max-w-none w-full mx-auto px-4 sm:px-8 lg:px-12 2xl:px-20 py-6 lg:py-8 grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
          <aside className="lg:col-span-6 space-y-7">
            <div className="hidden lg:flex justify-center -mb-4 scale-90 origin-top">
              <HeroGlassPlus3D />
            </div>
            <h2 className="font-display text-[36px] sm:text-[44px] leading-[1.05] tracking-tight">
              <span className="font-light">La comptabilité SYSCOHADA,</span>
              <br />
              <span className="font-extrabold text-[#42c6ae]">sans complication.</span>
            </h2>
            <div data-tour="auth-type" className="flex flex-wrap gap-2" role="radiogroup" aria-label="Type de comptabilité">
              {TYPES_COMPTABILITE.map((t) => {
                const active = t.id === selectedType;
                return (
                  <button
                    key={t.id}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    onClick={() => setSelectedType(t.id)}
                    className={`h-10 px-4 rounded-full border text-[13px] font-semibold transition-all inline-flex items-center gap-2 cursor-pointer backdrop-blur-md ${
                      active
                        ? 'bg-[#42c6ae] border-[#42c6ae] text-[#062a3f]'
                        : 'bg-white/8 border-white/20 text-white hover:border-[#42c6ae]/70'
                    }`}
                  >
                    {active && <SuccesIcon className="w-4 h-4" />}
                    {t.titre}
                  </button>
                );
              })}
            </div>
          </aside>

          {/* Colonne droite en verre clair/adaptatif : Formulaires vides */}
          <section className="lg:col-span-6 lg:max-w-[520px] lg:ml-auto w-full">
            <GlassSurface level={4} refract className="p-6 sm:p-9 space-y-6 text-[var(--color-text)] rounded-[28px]">
              <div>
                <div className="text-[11.5px] font-bold uppercase tracking-[0.05em] text-[#0d7a68] dark:text-[#42c6ae] mb-1.5">
                  {authTab === 'register' ? 'Inscription' : authTab === 'forgot' ? 'Accès' : 'Connexion'}
                </div>
                <h1 className="font-display text-[28px] leading-tight">
                  <span className="font-light">
                    {authTab === 'register' ? 'Créer un' : authTab === 'forgot' ? 'Nouveau' : 'Se'}
                  </span>{' '}
                  <span className="font-extrabold">
                    {authTab === 'register' ? 'compte' : authTab === 'forgot' ? 'mot de passe' : 'connecter'}
                  </span>
                </h1>
              </div>

              {authTab !== 'forgot' && (
                <div data-tour="auth-tabs" className="flex flex-wrap gap-1.5 p-1 rounded-full bg-[#082b4f]/8 dark:bg-white/10 w-fit max-w-full" role="tablist" aria-label="Mode d'accès">
                  {tabMeta.map((tab) => {
                    const active = authTab === tab.id;
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        role="tab"
                        aria-selected={active}
                        onClick={() => {
                          setAuthTab(tab.id);
                          setAuthError(null);
                        }}
                        className={`h-9 px-4 rounded-full text-[13px] font-semibold transition-colors cursor-pointer ${
                          active
                            ? 'bg-[#082b4f] text-white shadow-[0_8px_20px_-10px_rgba(8,43,79,0.8)]'
                            : 'text-[var(--color-text)] hover:bg-[#0b4878]/10'
                        }`}
                      >
                        {tab.label}
                      </button>
                    );
                  })}
                </div>
              )}

              {authError && (
                <div
                  role="alert"
                  className="rounded-[14px] border border-[#c21f29]/40 bg-[#fdecec] dark:bg-[#c21f29]/20 px-4 py-3 text-[13px] font-medium text-[#c21f29] dark:text-[#ffb4b8]"
                >
                  {authError}
                </div>
              )}

              {authTab === 'register' ? (
                <form onSubmit={handleRegisterSubmit} className="space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    <GlassInput
                      id="reg-nom"
                      label="Nom complet"
                      required
                      value={nom}
                      onChange={(e) => setNom(e.target.value)}
                    />
                    <GlassInput
                      id="reg-structure"
                      label="Nom de l'entité ou du cabinet"
                      required
                      value={structureNom}
                      onChange={(e) => setStructureNom(e.target.value)}
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-12 gap-3.5">
                    <div className="sm:col-span-5">
                      <GlassSelect
                        id="reg-type"
                        label="Type de comptabilité"
                        value={selectedType}
                        onChange={(e) => setSelectedType(e.target.value as TypeComptabiliteChoice)}
                      >
                        <option value="syscebnl-asso">SYSCEBNL Associations</option>
                        <option value="syscebnl-projet">SYSCEBNL Projets</option>
                        <option value="syscohada">SYSCOHADA Révisé</option>
                      </GlassSelect>
                    </div>
                    <div className="sm:col-span-4">
                      <GlassSelect
                        id="reg-regime"
                        label="Système"
                        value={regime}
                        onChange={(e) => setRegime(e.target.value as RegimeFiscal)}
                      >
                        <option value="normal">Normal (SN)</option>
                        <option value="allege">Allégé (SMT)</option>
                      </GlassSelect>
                    </div>
                    <div className="sm:col-span-3">
                      <GlassSelect
                        id="reg-pays"
                        label="Pays OHADA"
                        value={pays}
                        onChange={(e) => setPays(e.target.value)}
                      >
                        <option value="BJ">Bénin (BJ)</option>
                        <option value="CI">Côte d&apos;Ivoire (CI)</option>
                        <option value="SN">Sénégal (SN)</option>
                        <option value="TG">Togo (TG)</option>
                        <option value="BF">Burkina Faso (BF)</option>
                        <option value="ML">Mali (ML)</option>
                        <option value="NE">Niger (NE)</option>
                        <option value="CM">Cameroun (CM)</option>
                        <option value="GA">Gabon (GA)</option>
                        <option value="CD">RD Congo (CD)</option>
                      </GlassSelect>
                    </div>
                  </div>

                  <GlassInput
                    id="reg-email"
                    type="email"
                    label="Adresse e-mail professionnelle"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                  />

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    <GlassInput
                      id="reg-pass"
                      type={showPassword ? 'text' : 'password'}
                      label="Mot de passe"
                          required
                      minLength={6}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      rightAdornment={
                        <button
                          type="button"
                          onClick={() => setShowPassword((v) => !v)}
                          aria-label={showPassword ? 'Masquer le mot de passe' : 'Afficher le mot de passe'}
                          className="p-1.5 text-[var(--color-text-muted)] cursor-pointer"
                        >
                          <OeilIcon className="w-4 h-4" />
                        </button>
                      }
                    />
                    <GlassInput
                      id="reg-pass2"
                      type={showPassword ? 'text' : 'password'}
                      label="Confirmer le mot de passe"
                      required
                      minLength={6}
                      value={passwordConfirm}
                      onChange={(e) => setPasswordConfirm(e.target.value)}
                    />
                  </div>

                  <label className="flex items-start gap-2.5 text-[13px] text-[#c5d4e3] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={cguOk}
                      onChange={(e) => setCguOk(e.target.checked)}
                      className="mt-0.5 h-4 w-4 accent-[#42c6ae]"
                    />
                    <span>
                      J’ai lu et j’accepte les{' '}
                      <button type="button" onClick={() => onOpenLegal?.('cgu')} className="underline text-[#42c6ae] cursor-pointer">
                        conditions d’utilisation
                      </button>{' '}
                      et la{' '}
                      <button type="button" onClick={() => onOpenLegal?.('confidentialite')} className="underline text-[#42c6ae] cursor-pointer">
                        politique de confidentialité
                      </button>.
                    </span>
                  </label>

                  <GlassButton type="submit" variant="mint" size="lg" disabled={submitting} className="w-full">
                    {submitting ? 'Création en cours...' : "Créer le compte"}
                    <FlecheDroiteIcon className="w-4 h-4" />
                  </GlassButton>
                </form>
              ) : authTab === 'forgot' ? (
                forgotSent ? (
                  <form onSubmit={handleResetSubmit} className="space-y-4">
                    <div className="rounded-[16px] border border-[#0d7a68]/35 bg-[#e2f6f2] dark:bg-[#42c6ae]/15 p-4 space-y-2">
                      <div className="flex items-center gap-2 font-bold text-[#0d7a68] dark:text-[#42c6ae]">
                        <SuccesIcon className="w-5 h-5" />
                        <span>Code envoyé par e-mail</span>
                      </div>
                      <p className="text-[12.5px] text-[var(--color-text-muted)]">
                        Saisissez le code à 6 chiffres pour <strong>{email}</strong> et votre nouveau mot de passe.
                      </p>
                    </div>
                    <GlassInput
                      id="reset-code"
                      label="Code de vérification (6 chiffres)"
                      required
                      value={resetCode}
                      onChange={(e) => setResetCode(e.target.value)}
                    />
                    <GlassInput
                      id="reset-new-pw"
                      type={showPassword ? 'text' : 'password'}
                      label="Nouveau mot de passe (min. 6 car.)"
                      required
                      minLength={6}
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                    />
                    <div className="flex flex-wrap gap-2">
                      <GlassButton type="submit" variant="mint" disabled={submitting}>
                        {submitting ? 'Validation...' : 'Valider le nouveau mot de passe'}
                      </GlassButton>
                      <GlassButton
                        variant="ghost"
                        onClick={() => {
                          setAuthTab('admin');
                          setForgotSent(false);
                                            }}
                      >
                        Annuler
                      </GlassButton>
                    </div>
                  </form>
                ) : (
                  <form onSubmit={handleForgotSubmit} className="space-y-4">
                    <GlassInput
                      id="forgot-email"
                      type="email"
                      label="Adresse e-mail du compte"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                    />
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <GlassButton type="submit" variant="blue" disabled={submitting}>
                        {submitting ? 'Envoi...' : 'Obtenir un code de réinitialisation'}
                      </GlassButton>
                      <button
                        type="button"
                        onClick={() => setAuthTab('admin')}
                        className="text-[13px] font-semibold text-[#0b4878] dark:text-[#42c6ae] cursor-pointer"
                      >
                        Revenir à la connexion
                      </button>
                    </div>
                  </form>
                )
              ) : (
                <form onSubmit={handleLoginSubmit} className="space-y-4">
                  <GlassInput
                    id="login-email"
                    type="email"
                    label="Adresse e-mail"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                  />
                  <GlassInput
                    id="login-pass"
                    type={showPassword ? 'text' : 'password'}
                    label="Mot de passe"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    rightAdornment={
                      <button
                        type="button"
                        onClick={() => setShowPassword((v) => !v)}
                        aria-label={showPassword ? 'Masquer le mot de passe' : 'Afficher le mot de passe'}
                        className="p-1.5 text-[var(--color-text-muted)] cursor-pointer"
                      >
                        <OeilIcon className="w-4 h-4" />
                      </button>
                    }
                  />

                  <div className="flex flex-wrap items-center justify-between gap-2 text-[13px]">
                    <button
                      type="button"
                      onClick={() => {
                        setAuthTab('forgot');
                        setAuthError(null);
                      }}
                      className="font-semibold text-[#0b4878] dark:text-[#42c6ae] hover:underline cursor-pointer"
                    >
                      Mot de passe oublié
                    </button>
                    <button
                      type="button"
                      onClick={() => setAuthTab('register')}
                      className="font-semibold text-[var(--color-text-muted)] hover:text-[var(--color-text)] cursor-pointer"
                    >
                      Inscription
                    </button>
                  </div>

                  <GlassButton type="submit" variant="blue" size="lg" disabled={submitting} className="w-full">
                    {submitting ? 'Connexion...' : 'Se connecter'}
                    <FlecheDroiteIcon className="w-4 h-4" />
                  </GlassButton>
                </form>
              )}
            </GlassSurface>
          </section>
        </main>
        {authTour && (
          <TutorialTour
            titre={TOURS[authTour].titre}
            steps={TOURS[authTour].steps}
            onClose={() => setAuthTour(null)}
          />
        )}
      </div>
    );
  }

  // =========================================================================
  // PAGE D'ACCUEIL COMPLÈTE (13 SECTIONS LIQUID GLASS CCGS)
  // =========================================================================
  const heroWords = ['La', 'comptabilité'];
  const heroBoldWords = ['SYSCOHADA,', 'sans', 'complication.'];

  return (
    <div className="min-h-[100svh] flex flex-col text-[var(--color-text)] overflow-x-hidden">
      <a
        href="#contenu"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:px-4 focus:py-2 focus:bg-[#0b4878] focus:text-white focus:rounded-full"
      >
        Aller au contenu principal
      </a>

      {/* 1. Capsule de navigation flottante en verre (se condense et disparaît vers le bas, revient vers le haut) */}
      <div
        className={`fixed top-3 inset-x-0 z-40 px-4 transition-transform duration-300 ${
          navHidden ? '-translate-y-24' : 'translate-y-0'
        }`}
      >
        <header
          className={`mx-auto rounded-full liquid-glass-dark-2 liquid-rim text-white transition-all duration-300 relative overflow-hidden ${
            navCondensed ? 'max-w-[920px] h-13 px-4' : 'max-w-[1180px] 2xl:max-w-[1600px] h-15 px-5 sm:px-6'
          } flex items-center justify-between gap-4 sm:gap-8`}
        >
          <a href="#contenu" className="flex items-center gap-2.5 whitespace-nowrap shrink-0">
            <ComptaPlusMark className="w-7 h-7" />
            <span className="font-display font-extrabold text-[17px] tracking-tight">
              COMPTA<span className="text-[#42c6ae]">+</span>
            </span>
          </a>

          <nav aria-label="Navigation principale" className="hidden md:flex items-center gap-6 text-[13px] font-medium text-[#c5d4e3]">
            <a href="#fonctions" className="hover:text-white whitespace-nowrap shrink-0 transition-colors">
              Fonctions
            </a>
            <a href="#referentiels" className="hover:text-white whitespace-nowrap shrink-0 transition-colors">
              Référentiels
            </a>
            <a href="#tarifs" className="hover:text-white whitespace-nowrap shrink-0 transition-colors">
              Tarifs
            </a>
            <a href="#securite" className="hover:text-white whitespace-nowrap shrink-0 transition-colors">
              Sécurité
            </a>
            <button type="button" onClick={() => { setView('faq'); window.scrollTo({ top: 0 }); }} className="hover:text-white whitespace-nowrap shrink-0 transition-colors cursor-pointer">
              FAQ
            </button>
          </nav>

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => openAuth('admin')}
              className="hidden sm:inline-flex items-center h-9 px-3.5 rounded-full text-[13px] font-semibold text-[#c5d4e3] hover:text-white whitespace-nowrap cursor-pointer"
            >
              Se connecter
            </button>
            <GlassButton variant="mint" size="sm" magnetic onClick={() => openAuth('register', selectedType)}>
              Accéder au logiciel
            </GlassButton>
          </div>

          {/* Fine ligne de progression menthe */}
          <div
            aria-hidden="true"
            className="absolute bottom-0 left-0 h-[2px] bg-[#42c6ae] transition-all duration-100"
            style={{ width: `${Math.round(scrollProgress * 100)}%` }}
          />
        </header>
      </div>

      <main id="contenu" className="flex-1">
        {/* 2. HÉROS SOMBRE LIQUID GLASS + COMPOSITIONS FLOTTANTES */}
        <section
          onPointerMove={(e) => {
            const r = e.currentTarget.getBoundingClientRect();
            const nx = ((e.clientX - r.left) / Math.max(r.width, 1) - 0.5) * 2;
            const ny = ((e.clientY - r.top) / Math.max(r.height, 1) - 0.5) * 2;
            setPointer({ x: nx, y: ny });
          }}
          className="relative min-h-[100svh] pt-28 pb-16 bg-[#061f3a] text-white overflow-hidden flex flex-col justify-between"
        >
          <AmbientBackground variant="dark" />

          {/* Typographie fantôme géante inspirée de Kinetic / Zenrixa & du prototype HTML */}
          <div
            aria-hidden="true"
            className="pointer-events-none select-none absolute inset-x-0 bottom-2 text-center font-display font-extrabold tracking-[-0.05em] leading-none whitespace-nowrap opacity-45"
            style={{
              fontSize: 'clamp(5.5rem, 19vw, 17rem)',
              background: 'linear-gradient(180deg, rgba(66,198,174,0.16) 0%, transparent 78%)',
              WebkitBackgroundClip: 'text',
              backgroundClip: 'text',
              color: 'transparent',
            }}
          >
            COMPTA+
          </div>


          <div className="relative z-10 max-w-none w-full mx-auto px-4 sm:px-6 lg:px-8 2xl:px-16 min-[1800px]:[zoom:1.25] min-[2300px]:[zoom:1.55] grid grid-cols-1 lg:grid-cols-12 gap-10 items-center my-auto">
            {/* Gauche : Titre à deux graisses + 2 actions + sélecteur type de comptabilité */}
            <div className="lg:col-span-6 space-y-6">
              <div className="text-[12px] font-bold uppercase tracking-[0.05em] text-[#42c6ae]">
                Logiciel comptable SYSCOHADA et SYSCEBNL
              </div>

              <h1
                className="font-display leading-[1.03] tracking-[-0.02em] text-white text-balance"
                style={{ fontSize: 'clamp(2.2rem, 4.1vw, 4.1rem)' }}
              >
                <span className="font-light block">
                  {heroWords.map((w, i) => (
                    <motion.span
                      key={w}
                      initial={{ opacity: 0, y: 18 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.45, delay: i * 0.06, ease: EASE_SETTLE }}
                      className="inline-block mr-3"
                    >
                      {w}{' '}
                    </motion.span>
                  ))}
                </span>
                <span className="font-extrabold block text-white">
                  {heroBoldWords.map((w, i) => (
                    <motion.span
                      key={w}
                      initial={{ opacity: 0, y: 20 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.5, delay: 0.14 + i * 0.06, ease: EASE_SETTLE }}
                      className={`inline-block mr-3 ${w === 'complication.' ? 'text-[#42c6ae]' : ''}`}
                    >
                      {w}{' '}
                    </motion.span>
                  ))}
                </span>
              </h1>

              <p className="text-[15.5px] text-[#c5d4e3] leading-relaxed max-w-xl">
                Saisie en partie double, états financiers SYSCOHADA et SYSCEBNL, équipe avec droits par profil.
              </p>

              <div className="flex flex-wrap items-center gap-3">
                <GlassButton variant="mint" size="lg" magnetic onClick={() => openAuth('register', selectedType)}>
                  Accéder au logiciel
                  <FlecheDroiteIcon className="w-4 h-4" />
                </GlassButton>
                <GlassButton
                  variant="glass-dark"
                  size="lg"
                  onClick={() => onOpenLegal?.('installation')}
                >
                  <InstallationIcon className="w-4 h-4" />
                  Télécharger le logiciel
                </GlassButton>
              </div>

              {/* Sélection directe du type de comptabilité */}
              <div className="pt-2 space-y-2">
                <div className="text-[11.5px] font-semibold uppercase tracking-wider text-[#c5d4e3]">
                  Sélectionnez votre type de comptabilité :
                </div>
                <div className="flex flex-wrap gap-2">
                  {TYPES_COMPTABILITE.map((type) => {
                    const active = type.id === selectedType;
                    return (
                      <button
                        key={type.id}
                        type="button"
                        onClick={() => setSelectedType(type.id)}
                        className={`px-3.5 py-2 rounded-full text-[12.5px] font-semibold border transition-all cursor-pointer whitespace-nowrap ${
                          active
                            ? 'bg-[#42c6ae] text-[#062a3f] border-[#42c6ae]'
                            : 'liquid-glass-dark text-[#c5d4e3] border-white/15 hover:border-[#42c6ae]/60'
                        }`}
                      >
                        {type.titre}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Droite : cockpit financier en verre liquide (journal en direct, courbe, bilan, TVA) */}
            <div className="lg:col-span-6 relative flex items-center justify-center lg:justify-end min-h-[470px]">
              <div className="hidden sm:block lg:[zoom:.7] xl:[zoom:.9] min-[1360px]:[zoom:1]"><HeroFinanceScene pointerX={pointer.x} pointerY={pointer.y} /></div>
              <div className="sm:hidden"><HeroGlassPlus3D pointerX={pointer.x} pointerY={pointer.y} /></div>
            </div>
          </div>

          <div className="relative z-10 text-center pt-6">
            <a
              href="#confiance"
              className="inline-flex items-center gap-2 text-[12px] font-semibold tracking-wider uppercase text-[#c5d4e3] hover:text-white"
            >
              <span>Faites défiler</span>
            </a>
          </div>
        </section>

        {/* 3. BANDE DE CONFIANCE CCGS */}
        <section id="confiance" className="py-7 px-4 sm:px-6 lg:px-8 border-b border-[var(--color-border)] bg-white/75 dark:bg-[#082b4f]/80">
          <div className="max-w-none mx-auto flex flex-wrap items-center justify-between gap-6">
            <div className="flex items-center gap-3.5">
              <img
                src="/assets/img/ccgs.jpg"
                alt="CCGS Conseils et Expertises"
                referrerPolicy="no-referrer"
                className="h-11 w-11 rounded-[10px] object-cover border border-[var(--color-border)]"
              />
              <div>
                <div className="text-[11.5px] uppercase tracking-wider text-[var(--color-text-muted)]">
                  Avec le soutien de
                </div>
                <div className="font-display font-bold text-[15px] text-[var(--color-text)]">
                  CCGS Conseils et Expertises
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-[13px] font-medium text-[var(--color-text-muted)]">
              <span className="inline-flex items-center gap-2 text-[var(--color-text)] font-semibold">
                <PlanComptableIcon className="w-4 h-4 text-[#0d7a68] dark:text-[#42c6ae]" />
                SYSCOHADA Révisé et SYSCEBNL
              </span>
              <span aria-hidden="true">·</span>
              <span>Fonctionne sur ordinateur, Android et iPhone</span>
            </div>
          </div>
        </section>

        {/* 3B. MANIFESTE ÉDITORIAL & CHAÎNE DE FLUX (inspirés Kinetic & Zenrixa) */}
        <section className="py-14 lg:py-20 px-4 sm:px-6 lg:px-8 max-w-none mx-auto space-y-10">
          <div className="max-w-4xl space-y-4">
            <div className="text-[11.5px] font-bold uppercase tracking-[0.05em] text-[#0d7a68] dark:text-[#42c6ae]">
              Le logiciel
            </div>
            <p
              className="font-display font-light text-[var(--color-text)] leading-[1.22] tracking-[-0.02em]"
              style={{ fontSize: 'clamp(1.65rem, 3.2vw, 2.75rem)' }}
            >
              Un logiciel où chaque écriture est{' '}
              <span className="inline-flex items-center gap-2 align-middle px-4 py-1 mx-1 rounded-full bg-gradient-to-r from-[#0b4878] to-[#42c6ae] text-white text-[0.58em] font-bold shadow-[0_10px_28px_-8px_rgba(66,198,174,0.65)]">
                équilibrée
              </span>{' '}
              et chaque clôture{' '}
              <span className="inline-flex items-center gap-2 align-middle px-4 py-1 mx-1 rounded-full liquid-glass-2 liquid-rim text-[#082b4f] dark:text-white text-[0.58em] font-extrabold">
                contrôlée
              </span>{' '}
              avant validation.
            </p>
          </div>
          <ZenrixaWorkflowBand />
        </section>

        <StandardsMarquee />

        {/* 4. RÉCIT SCROLL-DRIVEN EN 5 SCÈNES */}
        <PinnedStorySection />

        {/* 5. MOSAÏQUE BENTO */}
        <BentoMosaicSection />

        {/* 6. VITRINE DES ÉTATS FINANCIERS */}
        <StatementsShowcaseSection />

        {/* 7. CHIFFRES CLÉS */}
        <FiguresBandSection />

        {/* 8. SÉCURITÉ, CLOISONNEMENT & FEUILLE DE ROUTE */}
        <SecurityCloisonnementSection />

        {/* 9. IMPUTATION */}
        <ImputationSection />

        {/* 10. INSTALLATION MULTI-APPAREILS */}
        <InstallationShowcaseSection onOpenInstall={() => onOpenLegal?.('installation')} />

        <BalancePlayground />
        <RolesSection />
        <JourneySection />

        {/* 11. ABONNEMENT & TABLEAU COMPARATIF */}
        <PricingSection onSelectPlan={() => openAuth('register', selectedType)} />

        {/* 12. QUESTIONS FRÉQUENTES */}
        <FaqSection />

        {/* 13. APPEL FINAL & PIED DE PAGE */}
        <section className="relative overflow-hidden py-20 px-4 sm:px-6 lg:px-8 bg-[#061f3a] text-white">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -bottom-28 left-1/2 -translate-x-1/2 h-[320px] w-[760px] rounded-full blur-[110px]"
            style={{ background: 'radial-gradient(circle, rgba(66,198,174,0.34), transparent 70%)' }}
          />
          <div className="relative z-10 max-w-[920px] mx-auto text-center space-y-6">
            <h2
              className="font-display font-light text-white leading-[1.08]"
              style={{ fontSize: 'clamp(2rem, 4vw, 3.2rem)' }}
            >
              Prêt à <span className="font-extrabold text-[#42c6ae]">commencer ?</span>
            </h2>
            <p className="text-[15px] text-[#c5d4e3] max-w-xl mx-auto">
              Ouvrez un dossier SYSCOHADA ou SYSCEBNL, ou installez le logiciel sur votre poste et votre téléphone.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-3">
              <GlassButton variant="mint" size="lg" magnetic onClick={() => openAuth('register', selectedType)}>
                Accéder au logiciel
                <FlecheDroiteIcon className="w-4 h-4" />
              </GlassButton>
              <GlassButton variant="glass-dark" size="lg" onClick={() => onOpenLegal?.('installation')}>
                <InstallationIcon className="w-4 h-4" />
                Télécharger le logiciel
              </GlassButton>
            </div>
          </div>
        </section>
      </main>

      <footer className="bg-[#061f3a] border-t border-white/10 text-[#c5d4e3] py-8 px-4 sm:px-6 lg:px-8">
        <div className="max-w-none mx-auto flex flex-col md:flex-row items-center justify-between gap-4 text-[13px]">
          <div className="flex items-center gap-3">
            <img
              src="/assets/img/ccgs.jpg"
              alt="CCGS Conseils et Expertises"
              referrerPolicy="no-referrer"
              className="h-9 w-9 rounded-lg object-cover border border-white/15"
            />
            <span>
              Avec le soutien de <strong className="text-white">CCGS Conseils et Expertises</strong>
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-5">
            <button
              type="button"
              onClick={() => onOpenLegal?.('mentions-legales')}
              className="hover:text-white cursor-pointer"
            >
              Mentions légales
            </button>
            <button
              type="button"
              onClick={() => onOpenLegal?.('confidentialite')}
              className="hover:text-white cursor-pointer"
            >
              Politique de confidentialité
            </button>
            <button
              type="button"
              onClick={() => onOpenLegal?.('cgu')}
              className="hover:text-white cursor-pointer"
            >
              Conditions d’utilisation
            </button>
            <button
              type="button"
              onClick={() => openAuth('admin')}
              className="hover:text-white cursor-pointer"
            >
              Contact &amp; Support
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}
