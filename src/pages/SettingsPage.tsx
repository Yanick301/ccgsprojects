import React, { useEffect, useState } from 'react';
import { api, type DossierBundle } from '../api';
import type { Exercice, IdentiteEntite, RegimeFiscal, RoleMembre, UtilisateurCompte } from '../lib/types';
import type { Locale } from '../i18n';
import { ROLE_LABEL } from '../lib/permissions';
import type { RouteKey } from '../components/Shell';
import {
  BouclierIcon,
  LuneIcon,
  ReglagesIcon,
  SoleilIcon,
} from '../components/icons/ComptaIcons';
import {
  GlassBadge,
  GlassButton,
  GlassInput,
  GlassSegmented,
  GlassSelect,
  GlassSurface,
  GlassTabs,
  GlassToggle,
} from '../components/glass/GlassKit';

interface SettingsPageProps {
  bundle: DossierBundle;
  exercice: Exercice;
  authUser: UtilisateurCompte;
  activeRole: RoleMembre;
  isDark: boolean;
  onToggleTheme: () => void;
  glassIntensity: number;
  onChangeGlassIntensity: (v: number) => void;
  locale: Locale;
  onToggleLocale: (l: Locale) => void;
  onUserUpdated: (user: UtilisateurCompte) => void;
  onRefresh: () => Promise<void>;
  onNavigate: (r: RouteKey) => void;
  onNotify: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

export function SettingsPage({
  bundle,
  exercice,
  authUser,
  activeRole,
  isDark,
  onToggleTheme,
  glassIntensity,
  onChangeGlassIntensity,
  locale,
  onToggleLocale,
  onUserUpdated,
  onRefresh,
  onNavigate,
  onNotify,
}: SettingsPageProps) {
  const [tab, setTab] = useState<'apparence' | 'entite' | 'securite' | 'notifications'>('apparence');
  const [alertTva, setAlertTva] = useState(authUser.preferences?.alertTva ?? true);
  const [alertBrouillons, setAlertBrouillons] = useState(authUser.preferences?.alertBrouillons ?? true);
  const [alertCloture, setAlertCloture] = useState(authUser.preferences?.alertCloture ?? false);

  const [userName, setUserName] = useState(authUser.nom);
  const [structureNom, setStructureNom] = useState(authUser.structureNom);
  const [dossierNom, setDossierNom] = useState(bundle.dossier.nom);
  const [dossierNif, setDossierNif] = useState(bundle.dossier.nif ?? '');
  const [dossierRegime, setDossierRegime] = useState<RegimeFiscal>(bundle.dossier.regime);
  const [dossierDevise, setDossierDevise] = useState(bundle.dossier.deviseCode);
  const [intangibilite, setIntangibilite] = useState(bundle.dossier.intangibiliteApresValidation);
  const [identite, setIdentite] = useState<IdentiteEntite>(bundle.dossier.identite ?? {});
  const [savingEntity, setSavingEntity] = useState(false);
  const [savingProfile, setSavingProfile] = useState(false);

  useEffect(() => {
    setUserName(authUser.nom);
    setStructureNom(authUser.structureNom);
    setAlertTva(authUser.preferences?.alertTva ?? true);
    setAlertBrouillons(authUser.preferences?.alertBrouillons ?? true);
    setAlertCloture(authUser.preferences?.alertCloture ?? false);
  }, [authUser]);

  useEffect(() => {
    setDossierNom(bundle.dossier.nom);
    setDossierNif(bundle.dossier.nif ?? '');
    setDossierRegime(bundle.dossier.regime);
    setDossierDevise(bundle.dossier.deviseCode);
    setIntangibilite(bundle.dossier.intangibiliteApresValidation);
    setIdentite(bundle.dossier.identite ?? {});
  }, [bundle.dossier]);

  const isAdmin = activeRole === 'admin';

  const handleSaveEntity = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAdmin) return;
    setSavingEntity(true);
    try {
      await api.updateDossier(bundle.dossier.id, {
        nom: dossierNom.trim(),
        nif: dossierNif.trim() || undefined,
        regime: dossierRegime,
        deviseCode: dossierDevise.trim().toUpperCase() || 'XOF',
        intangibiliteApresValidation: intangibilite,
        identite,
      });
      await onRefresh();
      onNotify('Paramètres du dossier enregistrés.', 'success');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Enregistrement impossible', 'error');
    } finally {
      setSavingEntity(false);
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingProfile(true);
    try {
      const res = await api.updateProfile({ nom: userName, structureNom });
      onUserUpdated(res.user);
      onNotify('Profil utilisateur mis à jour.', 'success');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Mise à jour impossible', 'error');
    } finally {
      setSavingProfile(false);
    }
  };

  const handlePrefToggle = async (key: 'alertTva' | 'alertBrouillons' | 'alertCloture', value: boolean) => {
    if (key === 'alertTva') setAlertTva(value);
    if (key === 'alertBrouillons') setAlertBrouillons(value);
    if (key === 'alertCloture') setAlertCloture(value);
    try {
      const res = await api.updateProfile({
        preferences: {
          alertTva: key === 'alertTva' ? value : alertTva,
          alertBrouillons: key === 'alertBrouillons' ? value : alertBrouillons,
          alertCloture: key === 'alertCloture' ? value : alertCloture,
        },
      });
      onUserUpdated(res.user);
      onNotify('Préférence d’alerte enregistrée.', 'success');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Enregistrement impossible', 'error');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="text-[11.5px] font-bold uppercase tracking-[0.05em] text-[#0d7a68] dark:text-[#42c6ae] mb-1">
            Réglages
          </div>
          <h1 className="font-display text-[clamp(2rem,4vw,3rem)] leading-[1.05] tracking-tight font-light text-[var(--color-text)]">
            <span className="font-extrabold">Paramètres</span>
          </h1>
        </div>
        <GlassBadge tone="mint">
          Profil : {ROLE_LABEL[activeRole] ?? activeRole}
        </GlassBadge>
      </div>

      <GlassTabs
        value={tab}
        onChange={setTab}
        tabs={[
          { id: 'apparence', label: 'Apparence' },
          { id: 'entite', label: 'Entité et exercice' },
          { id: 'securite', label: 'Profil et accès' },
          { id: 'notifications', label: 'Alertes' },
        ]}
      />

      {tab === 'apparence' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <GlassSurface level={1} className="p-6 space-y-5">
            <div className="flex items-center gap-3">
              {isDark ? (
                <LuneIcon className="w-5 h-5 text-[#42c6ae]" />
              ) : (
                <SoleilIcon className="w-5 h-5 text-[#0b4878]" />
              )}
              <div>
                <h2 className="font-display text-[17px] font-bold text-[var(--color-text)]">
                  Thème
                </h2>
                <p className="text-[12.5px] text-[var(--color-text-muted)]">
                  Clair ou sombre.
                </p>
              </div>
            </div>

            <GlassSegmented
              value={isDark ? 'sombre' : 'clair'}
              onChange={(v) => {
                if ((v === 'sombre') !== isDark) onToggleTheme();
              }}
              ariaLabel="Choix du thème"
              options={[
                { value: 'clair', label: 'Mode clair' },
                { value: 'sombre', label: 'Mode sombre' },
              ]}
            />

            <div className="pt-4 border-t border-[var(--color-border)] space-y-2.5">
              <div className="flex items-center justify-between text-[13px]">
                <span className="font-semibold text-[var(--color-text)]">
                  Effet de transparence
                </span>
                <span className="font-mono-num font-bold text-[#0d7a68] dark:text-[#42c6ae]">
                  {Math.round(glassIntensity * 100)} %
                </span>
              </div>
              <input
                type="range"
                min={0.5}
                max={1.4}
                step={0.1}
                aria-label="Intensité de l’effet de transparence"
                value={glassIntensity}
                onChange={(e) => onChangeGlassIntensity(Number(e.target.value))}
                className="w-full accent-[#42c6ae] cursor-pointer"
              />
            </div>
          </GlassSurface>

          <GlassSurface level={1} className="p-6 space-y-5">
            <div className="flex items-center gap-3">
              <ReglagesIcon className="w-5 h-5 text-[#0b4878] dark:text-[#42c6ae]" />
              <div>
                <h2 className="font-display text-[17px] font-bold text-[var(--color-text)]">
                  Langue et installation
                </h2>
                <p className="text-[12.5px] text-[var(--color-text-muted)]">
                  Langue du logiciel et installation sur votre appareil.
                </p>
              </div>
            </div>

            <GlassSegmented
              value={locale}
              onChange={onToggleLocale}
              ariaLabel="Langue de l'interface"
              options={[
                { value: 'fr', label: 'Français' },
                { value: 'en', label: 'English' },
              ]}
            />

            <div className="pt-4 border-t border-[var(--color-border)] flex flex-wrap items-center justify-between gap-3">
              <div className="text-[13px] text-[var(--color-text-muted)]">
                Installez COMPTA+ comme une application.
              </div>
              <GlassButton variant="blue" size="sm" onClick={() => onNavigate('installation')}>
                Voir comment installer
              </GlassButton>
            </div>
          </GlassSurface>
        </div>
      )}

      {tab === 'entite' && (
        <GlassSurface level={1} className="p-6 space-y-5">
          <form onSubmit={handleSaveEntity} className="space-y-5">
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              <GlassInput
                label="Raison sociale du dossier"
                required
                disabled={!isAdmin}
                value={dossierNom}
                onChange={(e) => setDossierNom(e.target.value)}
              />
              <GlassInput
                label="Identifiant fiscal (IFU / NIF)"
                disabled={!isAdmin}
                value={dossierNif}
                onChange={(e) => setDossierNif(e.target.value)}
              />
              <GlassSelect
                label="Régime fiscal"
                disabled={!isAdmin}
                value={dossierRegime}
                onChange={(e) => setDossierRegime(e.target.value as RegimeFiscal)}
              >
                <option value="normal">Système normal (SN)</option>
                <option value="allege">Système allégé</option>
                <option value="smt">Système minimal de trésorerie (SMT)</option>
              </GlassSelect>
              <GlassSelect
                label="Devise principale"
                disabled={!isAdmin}
                value={dossierDevise}
                onChange={(e) => setDossierDevise(e.target.value)}
              >
                <option value="XOF">XOF · Franc CFA UEMOA</option>
                <option value="XAF">XAF · Franc CFA CEMAC</option>
                <option value="GNF">GNF · Franc guinéen</option>
                <option value="CDF">CDF · Franc congolais</option>
                <option value="EUR">EUR · Euro</option>
              </GlassSelect>
              <div className="rounded-[16px] p-3.5 bg-[var(--color-surface-sunken)] border border-[var(--color-border)]">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--color-text-muted)]">
                  Référentiel
                </div>
                <div className="text-[14.5px] font-bold text-[var(--color-text)] mt-0.5">
                  {bundle.dossier.referentiel.toUpperCase()} ({bundle.dossier.pays})
                </div>
              </div>
              <div className="rounded-[16px] p-3.5 bg-[var(--color-surface-sunken)] border border-[var(--color-border)]">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--color-text-muted)]">
                  Exercice actif
                </div>
                <div className="text-[14.5px] font-bold text-[var(--color-text)] mt-0.5">
                  {exercice.libelle} ({exercice.statut})
                </div>
              </div>
            </div>


            <div className="pt-4 border-t border-[var(--color-border)] space-y-3">
              <div>
                <h3 className="font-display text-[15px] font-bold text-[var(--color-text)]">Identité de l’entité (e-bilan)</h3>
                <p className="text-[12.5px] text-[var(--color-text-muted)]">Ces informations alimentent la page de garde et la fiche R1 de la liasse.</p>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                <GlassInput
                  label="Sigle"
                  disabled={!isAdmin}
                  value={identite.sigle ?? ''}
                  onChange={(e) => setIdentite((v) => ({ ...v, sigle: e.target.value }))}
                />
                <GlassInput
                  label="Adresse"
                  disabled={!isAdmin}
                  value={identite.adresse ?? ''}
                  onChange={(e) => setIdentite((v) => ({ ...v, adresse: e.target.value }))}
                />
                <GlassInput
                  label="Boîte postale"
                  disabled={!isAdmin}
                  value={identite.bp ?? ''}
                  onChange={(e) => setIdentite((v) => ({ ...v, bp: e.target.value }))}
                />
                <GlassInput
                  label="Ville"
                  disabled={!isAdmin}
                  value={identite.ville ?? ''}
                  onChange={(e) => setIdentite((v) => ({ ...v, ville: e.target.value }))}
                />
                <GlassInput
                  label="Téléphone"
                  disabled={!isAdmin}
                  value={identite.telephone ?? ''}
                  onChange={(e) => setIdentite((v) => ({ ...v, telephone: e.target.value }))}
                />
                <GlassInput
                  label="E-mail"
                  disabled={!isAdmin}
                  value={identite.email ?? ''}
                  onChange={(e) => setIdentite((v) => ({ ...v, email: e.target.value }))}
                />
                <GlassInput
                  label="N° RCCM"
                  disabled={!isAdmin}
                  value={identite.rccm ?? ''}
                  onChange={(e) => setIdentite((v) => ({ ...v, rccm: e.target.value }))}
                />
                <GlassInput
                  label="Greffe"
                  disabled={!isAdmin}
                  value={identite.greffe ?? ''}
                  onChange={(e) => setIdentite((v) => ({ ...v, greffe: e.target.value }))}
                />
                <GlassInput
                  label="N° caisse sociale"
                  disabled={!isAdmin}
                  value={identite.caisseSociale ?? ''}
                  onChange={(e) => setIdentite((v) => ({ ...v, caisseSociale: e.target.value }))}
                />
                <GlassInput
                  label="Activité principale"
                  disabled={!isAdmin}
                  value={identite.activite ?? ''}
                  onChange={(e) => setIdentite((v) => ({ ...v, activite: e.target.value }))}
                />
                <GlassInput
                  label="Code activité"
                  disabled={!isAdmin}
                  value={identite.codeActivite ?? ''}
                  onChange={(e) => setIdentite((v) => ({ ...v, codeActivite: e.target.value }))}
                />
                <GlassInput
                  label="Centre des impôts"
                  disabled={!isAdmin}
                  value={identite.centreImpots ?? ''}
                  onChange={(e) => setIdentite((v) => ({ ...v, centreImpots: e.target.value }))}
                />
                <GlassInput
                  label="Dirigeant"
                  disabled={!isAdmin}
                  value={identite.dirigeantNom ?? ''}
                  onChange={(e) => setIdentite((v) => ({ ...v, dirigeantNom: e.target.value }))}
                />
                <GlassInput
                  label="Signataire"
                  disabled={!isAdmin}
                  value={identite.signataireNom ?? ''}
                  onChange={(e) => setIdentite((v) => ({ ...v, signataireNom: e.target.value }))}
                />
                <GlassInput
                  label="Qualité du signataire"
                  disabled={!isAdmin}
                  value={identite.signataireQualite ?? ''}
                  onChange={(e) => setIdentite((v) => ({ ...v, signataireQualite: e.target.value }))}
                />
              </div>
            </div>

            <div className="pt-4 border-t border-[var(--color-border)] flex flex-wrap gap-6">
              <GlassToggle
                checked={intangibilite}
                disabled={!isAdmin}
                onChange={setIntangibilite}
                label="Interdire la modification d’une écriture validée"
              />
            </div>

            {isAdmin && (
              <div className="flex justify-end">
                <GlassButton type="submit" variant="mint" disabled={savingEntity}>
                  {savingEntity ? 'Enregistrement…' : 'Enregistrer les paramètres'}
                </GlassButton>
              </div>
            )}
          </form>
        </GlassSurface>
      )}

      {tab === 'securite' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <GlassSurface level={1} className="p-6 space-y-4">
            <h2 className="font-display text-[17px] font-bold text-[var(--color-text)]">
              Profil connecté
            </h2>
            <form onSubmit={handleSaveProfile} className="space-y-4">
              <GlassInput
                label="Nom complet"
                required
                value={userName}
                onChange={(e) => setUserName(e.target.value)}
              />
              <GlassInput
                label="Structure ou cabinet"
                required
                value={structureNom}
                onChange={(e) => setStructureNom(e.target.value)}
              />
              <GlassButton type="submit" variant="blue" size="sm" disabled={savingProfile}>
                {savingProfile ? 'Mise à jour…' : 'Mettre à jour mon profil'}
              </GlassButton>
            </form>
          </GlassSurface>

          <GlassSurface level={1} className="p-6 space-y-5">
            <div className="flex items-start gap-3">
              <BouclierIcon className="w-5 h-5 text-[#0d7a68] dark:text-[#42c6ae] shrink-0 mt-0.5" />
              <div>
                <h2 className="font-display text-[17px] font-bold text-[var(--color-text)]">
                  Votre accès
                </h2>
                <p className="text-[13px] text-[var(--color-text-muted)] mt-1">
                  Identifiant : <strong>{authUser.email}</strong> · Profil{' '}
                  <strong>{authUser.profil}</strong>.
                </p>
              </div>
            </div>
            <div className="flex flex-wrap gap-3">
              <GlassButton variant="blue" size="sm" onClick={() => onNavigate('equipe')}>
                Gérer l’équipe
              </GlassButton>
              <GlassButton variant="glass" size="sm" onClick={() => onNavigate('audit')}>
                Ouvrir la piste d’audit
              </GlassButton>
            </div>
          </GlassSurface>
        </div>
      )}

      {tab === 'notifications' && (
        <GlassSurface level={1} className="p-6 space-y-4">
          <GlassToggle
            checked={alertTva}
            onChange={(v) => handlePrefToggle('alertTva', v)}
            label="Rappel mensuel de TVA"
          />
          <GlassToggle
            checked={alertBrouillons}
            onChange={(v) => handlePrefToggle('alertBrouillons', v)}
            label="Prévenir quand un brouillon attend une validation"
          />
          <GlassToggle
            checked={alertCloture}
            onChange={(v) => handlePrefToggle('alertCloture', v)}
            label="Rappel 30 jours avant la clôture"
          />
        </GlassSurface>
      )}
    </div>
  );
}
