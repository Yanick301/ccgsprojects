import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { AnimatePresence } from 'motion/react';
import { api, getAuthToken, setAuthToken, type DossierBundle, type DossierSummary } from './api';
import { CommandPalette } from './components/CommandPalette';
import { GlassSkeleton, GlassSvgFilters, GlassToast } from './components/glass/GlassKit';
import { Shell, type NavigateOptions, type RouteKey } from './components/Shell';
import { t, type Locale } from './i18n';
import type { RoleMembre, UtilisateurCompte } from './lib/types';
import { AuditTrailPage } from './pages/AuditTrailPage';
import { BalanceGrandLivrePage } from './pages/BalanceGrandLivrePage';
import { BudgetAnalytiquePage } from './pages/BudgetAnalytiquePage';
import { CloturePiecesPage } from './pages/CloturePiecesPage';
import { ControleConsolidationPage } from './pages/ControleConsolidationPage';
import { DashboardPage } from './pages/DashboardPage';
import { DossiersAuthPage } from './pages/DossiersAuthPage';
import { EquipePage } from './pages/EquipePage';
import { EtatsFinanciersPage } from './pages/EtatsFinanciersPage';
import { GuidePedagogiquePage } from './pages/GuidePedagogiquePage';
import { ImmobilisationsPage } from './pages/ImmobilisationsPage';
import { ImportExportPage, type ImportTab } from './pages/ImportExportPage';
import {
  InstallAppPage,
  SystemStatusPage,
  type BeforeInstallPromptEvent,
  type SystemPageKind,
} from './pages/InstallSystemPages';
import { LandingAuthPage, type AuthSuccessPayload } from './pages/LandingAuthPage';
import { FaqPage } from './pages/FaqPage';
import { routeAllowed } from './lib/permissions';
import { PlanComptablePage } from './pages/PlanComptablePage';
import { SaisiePage } from './pages/SaisiePage';
import { SettingsPage } from './pages/SettingsPage';
import { SubscriptionBillingPage } from './pages/SubscriptionBillingPage';
import { TresoreriePage } from './pages/TresoreriePage';

const VALID_ROUTES = new Set<RouteKey>([
  'dashboard',
  'faq',
  'guide',
  'saisie',
  'pieces',
  'plan',
  'journaux',
  'budget',
  'analytique',
  'balance',
  'grand-livre',
  'immobilisations',
  'cloture',
  'etats',
  'lettrage',
  'controle',
  'consolidation',
  'imports',
  'equipe',
  'dossiers',
  'audit',
  'abonnement',
  'parametres',
  'installation',
  'system-404',
  'system-500',
  'system-offline',
  'system-maintenance',
  'system-denied',
]);

function readInitialRoute(): RouteKey {
  const hash = window.location.hash.replace(/^#/, '') as RouteKey;
  return VALID_ROUTES.has(hash) ? hash : 'dashboard';
}

export default function App() {
  const [authUser, setAuthUser] = useState<UtilisateurCompte | null>(null);
  const [publicSubPage, setPublicSubPage] = useState<'none' | 'mentions-legales' | 'confidentialite' | 'cgu' | 'installation'>('none');

  const [locale, setLocale] = useState<Locale>(() => {
    try {
      const saved = localStorage.getItem('comptaplus_locale');
      return saved === 'en' ? 'en' : 'fr';
    } catch {
      return 'fr';
    }
  });

  const [isDark, setIsDark] = useState<boolean>(() => {
    try {
      return localStorage.getItem('comptaplus_theme') === 'dark';
    } catch {
      return false;
    }
  });

  const [glassIntensity, setGlassIntensity] = useState<number>(() => {
    try {
      const saved = Number(localStorage.getItem('comptaplus_glass'));
      return Number.isFinite(saved) && saved >= 0.5 && saved <= 1.4 ? saved : 1;
    } catch {
      return 1;
    }
  });

  const [isOnline, setIsOnline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isStandalone, setIsStandalone] = useState<boolean>(() =>
    typeof window !== 'undefined' && window.matchMedia?.('(display-mode: standalone)').matches
  );
  const [commandOpen, setCommandOpen] = useState(false);

  const [route, setRoute] = useState<RouteKey>(readInitialRoute);
  const [dossiers, setDossiers] = useState<DossierSummary[]>([]);
  const [activeDossierId, setActiveDossierId] = useState<string>(() => {
    try {
      return localStorage.getItem('comptaplus_dossier') || '';
    } catch {
      return '';
    }
  });
  const [bundle, setBundle] = useState<DossierBundle | null>(null);
  const [activeExerciceId, setActiveExerciceId] = useState<string>('');
  const [selectedEcritureId, setSelectedEcritureId] = useState<string | null>(null);
  const [presetJournalCode, setPresetJournalCode] = useState<string | null>(null);
  const [initialImportTab, setInitialImportTab] = useState<ImportTab | null>(null);
  const [loading, setLoading] = useState(false);
  const [toast, setToast] = useState<{ msg: string; type: 'success' | 'error' | 'info' } | null>(null);

  const notify = useCallback((msg: string, type: 'success' | 'error' | 'info' = 'info') => {
    setToast({ msg, type });
  }, []);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', isDark);
    try {
      localStorage.setItem('comptaplus_theme', isDark ? 'dark' : 'light');
    } catch {
      // ignore
    }
  }, [isDark]);

  useEffect(() => {
    document.documentElement.style.setProperty('--glass-intensity', String(glassIntensity));
    try {
      localStorage.setItem('comptaplus_glass', String(glassIntensity));
    } catch {
      // ignore
    }
  }, [glassIntensity]);

  useEffect(() => {
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };
    const onInstalled = () => {
      setIsStandalone(true);
      setDeferredPrompt(null);
      notify('COMPTA+ a bien été installé sur votre appareil.', 'success');
    };
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    window.addEventListener('beforeinstallprompt', onBeforeInstall);
    window.addEventListener('appinstalled', onInstalled);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
      window.removeEventListener('beforeinstallprompt', onBeforeInstall);
      window.removeEventListener('appinstalled', onInstalled);
    };
  }, [notify]);

  // Raccourci Ctrl/Cmd + K pour la palette de commandes
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k' && authUser) {
        e.preventDefault();
        setCommandOpen((v) => !v);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [authUser]);

  useEffect(() => {
    if (!toast || toast.type === 'error') return;
    const id = setTimeout(() => setToast(null), 4500);
    return () => clearTimeout(id);
  }, [toast]);

  const navigate = useCallback((next: RouteKey, opts?: NavigateOptions) => {
    if (opts?.journalCode) setPresetJournalCode(opts.journalCode);
    if (opts?.importTab) setInitialImportTab(opts.importTab);
    setRoute(next);
    window.location.hash = next;
  }, []);

  useEffect(() => {
    const onHash = () => setRoute(readInitialRoute());
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  const refreshDossiers = useCallback(async () => {
    const res = await api.listDossiers();
    setDossiers(res.dossiers);
    return res.dossiers;
  }, []);

  const loadBundle = useCallback(
    async (dossierId: string) => {
      setLoading(true);
      try {
        const b = await api.getDossier(dossierId);
        setBundle(b);
        setActiveExerciceId((prev) => {
          if (b.exercices.some((x) => x.id === prev)) return prev;
          return b.exercices[b.exercices.length - 1]?.id ?? '';
        });
      } catch (err) {
        notify(err instanceof Error ? err.message : 'Erreur chargement dossier', 'error');
      } finally {
        setLoading(false);
      }
    },
    [notify]
  );

  const handleAuthenticated = useCallback(
    async (payload: AuthSuccessPayload, opts?: { reprise?: boolean }) => {
      setAuthToken(payload.token);
      setAuthUser(payload.user);
      setPublicSubPage('none');
      setLoading(true);
      try {
        const list = await refreshDossiers();
        // Connexion : on affiche d'abord toutes les entités pour en choisir une.
        // Inscription (dossier créé) ou reprise de session : on ouvre directement le dossier.
        const preferred =
          payload.createdDossier?.id && list.some((d) => d.id === payload.createdDossier!.id)
            ? payload.createdDossier.id
            : opts?.reprise && activeDossierId && list.some((d) => d.id === activeDossierId)
            ? activeDossierId
            : '';

        if (preferred) {
          setActiveDossierId(preferred);
          try {
            localStorage.setItem('comptaplus_dossier', preferred);
          } catch {
            // ignore
          }
          await loadBundle(preferred);
          navigate('dashboard');
        } else {
          setLoading(false);
          navigate('dossiers');
        }
      } catch (err) {
        setLoading(false);
        notify(err instanceof Error ? err.message : 'Impossible de charger les dossiers', 'error');
      }
    },
    [activeDossierId, loadBundle, navigate, notify, refreshDossiers]
  );

  useEffect(() => {
    const existingToken = getAuthToken();
    if (existingToken && !authUser) {
      api
        .getMe()
        .then((res) => handleAuthenticated({ token: existingToken, user: res.user }, { reprise: true }))
        .catch(() => {
          setAuthToken(null);
        });
    }
  }, [authUser, handleAuthenticated]);

  const handleSelectDossier = useCallback(
    async (id: string) => {
      setActiveDossierId(id);
      try {
        localStorage.setItem('comptaplus_dossier', id);
      } catch {
        // ignore
      }
      await loadBundle(id);
      if (route === 'dossiers') navigate('dashboard');
    },
    [loadBundle, navigate, route]
  );

  const handleRefreshBundle = useCallback(async () => {
    await refreshDossiers();
    if (activeDossierId) await loadBundle(activeDossierId);
  }, [activeDossierId, loadBundle, refreshDossiers]);

  const activeDossierSummary = useMemo(
    () => dossiers.find((d) => d.id === activeDossierId) ?? dossiers[0] ?? null,
    [activeDossierId, dossiers]
  );

  const activeRole: RoleMembre = useMemo(
    () =>
      bundle?.roleUtilisateur ??
      activeDossierSummary?.roleUtilisateur ??
      authUser?.roleDefaut ??
      'lecture',
    [activeDossierSummary, authUser, bundle]
  );

  // Un rôle ne peut ouvrir que les pages qui lui sont destinées.
  useEffect(() => {
    if (bundle && authUser && !routeAllowed(activeRole, route)) {
      notify('Cette page n’est pas accessible avec votre profil.', 'info');
      navigate('dashboard');
    }
  }, [activeRole, authUser, bundle, navigate, notify, route]);

  const activeExercice = useMemo(() => {
    if (!bundle) return null;
    return (
      bundle.exercices.find((x) => x.id === activeExerciceId) ??
      bundle.exercices[bundle.exercices.length - 1] ??
      null
    );
  }, [activeExerciceId, bundle]);

  const openEcritureInSaisie = useCallback(
    (ecritureId: string) => {
      setSelectedEcritureId(ecritureId);
      navigate('saisie');
    },
    [navigate]
  );

  const handleToggleLocale = useCallback((l: Locale) => {
    setLocale(l);
    try {
      localStorage.setItem('comptaplus_locale', l);
    } catch {
      // ignore
    }
  }, []);

  const handleTriggerInstall = useCallback(async () => {
    if (!deferredPrompt) {
      notify('Utilisez le menu de votre navigateur pour ajouter COMPTA+ à votre écran.', 'info');
      return;
    }
    await deferredPrompt.prompt();
    const res = await deferredPrompt.userChoice;
    if (res.outcome === 'accepted') {
      setDeferredPrompt(null);
    }
  }, [deferredPrompt, notify]);

  const handleLogout = useCallback(() => {
    api.logout().catch(() => {});
    setAuthToken(null);
    setAuthUser(null);
    setBundle(null);
    setDossiers([]);
    setPublicSubPage('none');
    window.location.hash = '';
  }, []);

  // Pages publiques légales ou installation accessibles depuis le pied de page
  if (!authUser && publicSubPage !== 'none') {
    return (
      <>
        <GlassSvgFilters />
        <AnimatePresence>
          {toast && <GlassToast msg={toast.msg} type={toast.type} onClose={() => setToast(null)} />}
        </AnimatePresence>
        {publicSubPage === 'installation' ? (
          <div className="min-h-screen px-4 sm:px-8 lg:px-12 py-10 w-full">
            <InstallAppPage
              deferredPrompt={deferredPrompt}
              isStandalone={isStandalone}
              onTriggerInstall={handleTriggerInstall}
              onBack={() => setPublicSubPage('none')}
            />
          </div>
        ) : (
          <SystemStatusPage
            kind={publicSubPage}
            onBack={() => setPublicSubPage('none')}
          />
        )}
      </>
    );
  }

  if (!authUser) {
    return (
      <>
        <GlassSvgFilters />
        <AnimatePresence>
          {toast && <GlassToast msg={toast.msg} type={toast.type} onClose={() => setToast(null)} />}
        </AnimatePresence>
        <LandingAuthPage
          initialView="landing"
          isDark={isDark}
          onToggleTheme={() => setIsDark((v) => !v)}
          onOpenLegal={(page) => setPublicSubPage(page)}
          onAuthenticated={handleAuthenticated}
          onNotify={notify}
        />
      </>
    );
  }

  const renderSystemRoute = (kind: SystemPageKind) => (
    <SystemStatusPage
      kind={kind}
      onBack={() => navigate('dashboard')}
      onRetry={() => handleRefreshBundle()}
    />
  );

  return (
    <>
      <GlassSvgFilters />
      <CommandPalette
        open={commandOpen}
        onClose={() => setCommandOpen(false)}
        onNavigate={navigate}
        dossiers={dossiers}
        onSelectDossier={handleSelectDossier}
        bundle={bundle}
        isDark={isDark}
        onToggleTheme={() => setIsDark((v) => !v)}
      />

      <Shell
        route={route}
        onNavigate={navigate}
        dossiers={dossiers}
        activeDossier={activeDossierSummary}
        bundle={bundle}
        exercices={bundle?.exercices ?? []}
        activeExercice={activeExercice}
        onSelectDossier={handleSelectDossier}
        onSelectExercice={setActiveExerciceId}
        locale={locale}
        onToggleLocale={handleToggleLocale}
        isDark={isDark}
        onToggleTheme={() => setIsDark((v) => !v)}
        isOnline={isOnline}
        canInstallPwa={!isStandalone}
        onOpenCommandPalette={() => setCommandOpen(true)}
        userEmail={authUser.email}
        userName={authUser.nom}
        activeRole={activeRole}
        onLogout={handleLogout}
        onOpenLegal={(page) => {
          setAuthToken(null);
          setAuthUser(null);
          setPublicSubPage(page);
        }}
      >
        <AnimatePresence>
          {toast && <GlassToast msg={toast.msg} type={toast.type} onClose={() => setToast(null)} />}
        </AnimatePresence>

        {!isOnline && route !== 'installation' ? (
          <div className="mb-4 rounded-[16px] px-4 py-2.5 liquid-glass border border-[#c21f29]/30 text-[#c21f29] dark:text-[#ffb4b8] text-[13px] font-medium">
            {t(locale, 'loading') && 'Connexion interrompue : certaines synchronisations reprendront automatiquement dès le retour du réseau.'}
          </div>
        ) : null}

        {loading && !bundle ? (
          <GlassSkeleton rows={6} />
        ) : route === 'system-404' ? (
          renderSystemRoute('404')
        ) : route === 'system-500' ? (
          renderSystemRoute('500')
        ) : route === 'system-offline' ? (
          renderSystemRoute('hors-ligne')
        ) : route === 'system-maintenance' ? (
          renderSystemRoute('maintenance')
        ) : route === 'system-denied' ? (
          renderSystemRoute('acces-refuse')
        ) : route === 'installation' ? (
          <InstallAppPage
            deferredPrompt={deferredPrompt}
            isStandalone={isStandalone}
            onTriggerInstall={handleTriggerInstall}
          />
        ) : route === 'faq' ? (
          <FaqPage />
        ) : route === 'abonnement' ? (
          <SubscriptionBillingPage
            dossiersCount={dossiers.length}
            collaboratorsCount={bundle?.membres.length ?? 1}
            activeRole={activeRole}
            onNotify={notify}
          />
        ) : route === 'dossiers' || !bundle || !activeExercice ? (
          <DossiersAuthPage
            mode="dossiers"
            dossiers={dossiers}
            activeRole={activeRole}
            onLogin={() => {}}
            onSelectDossier={handleSelectDossier}
            onRefreshDossiers={async () => {
              const list = await refreshDossiers();
              if (list[0]) await loadBundle(list[0].id);
            }}
            onNotify={notify}
          />
        ) : route === 'audit' ? (
          <AuditTrailPage bundle={bundle} onNotify={notify} />
        ) : route === 'parametres' ? (
          <SettingsPage
            bundle={bundle}
            exercice={activeExercice}
            authUser={authUser}
            activeRole={activeRole}
            isDark={isDark}
            onToggleTheme={() => setIsDark((v) => !v)}
            glassIntensity={glassIntensity}
            onChangeGlassIntensity={setGlassIntensity}
            locale={locale}
            onToggleLocale={handleToggleLocale}
            onUserUpdated={setAuthUser}
            onRefresh={handleRefreshBundle}
            onNavigate={navigate}
            onNotify={notify}
          />
        ) : route === 'dashboard' ? (
          <DashboardPage
            bundle={bundle}
            exercice={activeExercice}
            onNavigate={navigate}
            onOpenEcriture={openEcritureInSaisie}
          />
        ) : route === 'guide' ? (
          <GuidePedagogiquePage
            bundle={bundle}
            onNavigate={navigate}
          />
        ) : route === 'saisie' ? (
          <SaisiePage
            bundle={bundle}
            exercice={activeExercice}
            selectedEcritureId={selectedEcritureId}
            presetJournalCode={presetJournalCode}
            onClearPresetJournal={() => setPresetJournalCode(null)}
            onClearSelected={() => setSelectedEcritureId(null)}
            onRefresh={handleRefreshBundle}
            onNotify={notify}
          />
        ) : route === 'plan' ? (
          <PlanComptablePage
            bundle={bundle}
            onRefresh={handleRefreshBundle}
            onNotify={notify}
          />
        ) : route === 'balance' || route === 'grand-livre' ? (
          <BalanceGrandLivrePage
            mode={route}
            bundle={bundle}
            exercice={activeExercice}
            onOpenEcriture={openEcritureInSaisie}
          />
        ) : route === 'etats' ? (
          <EtatsFinanciersPage
            bundle={bundle}
            exercice={activeExercice}
            onRefresh={handleRefreshBundle}
            onNotify={notify}
          />
        ) : route === 'lettrage' ? (
          <TresoreriePage
            bundle={bundle}
            exercice={activeExercice}
            onRefresh={handleRefreshBundle}
            onNotify={notify}
          />
        ) : route === 'immobilisations' ? (
          <ImmobilisationsPage
            bundle={bundle}
            exercice={activeExercice}
            onRefresh={handleRefreshBundle}
            onNotify={notify}
          />
        ) : route === 'budget' || route === 'analytique' ? (
          <BudgetAnalytiquePage
            mode={route}
            bundle={bundle}
            exercice={activeExercice}
            onRefresh={handleRefreshBundle}
            onNotify={notify}
          />
        ) : route === 'cloture' || route === 'pieces' ? (
          <CloturePiecesPage
            mode={route}
            bundle={bundle}
            exercice={activeExercice}
            onRefresh={handleRefreshBundle}
            onNotify={notify}
          />
        ) : route === 'controle' || route === 'consolidation' ? (
          <ControleConsolidationPage
            mode={route}
            bundle={bundle}
            dossiers={dossiers}
            exercice={activeExercice}
            onOpenEcriture={openEcritureInSaisie}
          />
        ) : route === 'imports' ? (
          <ImportExportPage
            bundle={bundle}
            exercice={activeExercice}
            initialTab={initialImportTab}
            onRefresh={handleRefreshBundle}
            onNotify={notify}
          />
        ) : (
          <EquipePage
            mode={route === 'journaux' ? 'journaux' : 'equipe'}
            bundle={bundle}
            dossiers={dossiers}
            exercice={activeExercice}
            authUser={authUser}
            activeRole={activeRole}
            onRefresh={handleRefreshBundle}
            onNotify={notify}
          />
        )}
      </Shell>
    </>
  );
}
