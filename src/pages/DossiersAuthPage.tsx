import React, { useMemo, useState } from 'react';
import { api, type DossierSummary } from '../api';
import { ComptaPlusMark } from '../components/Shell';
import type { Referentiel, RegimeFiscal, RoleMembre, TypeDossier } from '../lib/types';
import {
  GlassBadge,
  GlassButton,
  GlassDrawer,
  GlassEmptyState,
  GlassInput,
  GlassSegmented,
  GlassSelect,
  GlassSurface,
} from '../components/glass/GlassKit';
import {
  AnalytiqueIcon,
  BouclierIcon,
  DossierIcon,
  EquipeIcon,
  FlecheDroiteIcon,
  GrandLivreIcon,
  ImmobilisationIcon,
  PlusIcon,
  SuccesIcon,
  SyncIcon,
} from '../components/icons/ComptaIcons';

interface DossiersAuthPageProps {
  mode: 'auth' | 'dossiers';
  dossiers: DossierSummary[];
  activeRole?: RoleMembre;
  onLogin: (email: string) => void;
  onSelectDossier: (id: string) => void;
  onRefreshDossiers: () => Promise<void>;
  onNotify: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

const PROFILS = [
  {
    id: 'admin',
    label: 'Administration',
    email: 'direction@ccgs.example',
    desc: 'Gère les dossiers, la clôture et les accès.',
    icon: BouclierIcon,
  },
  {
    id: 'collab',
    label: 'Collaboration',
    email: 'collaboration@ccgs.example',
    desc: 'Saisit les écritures, lettre et édite les états.',
    icon: EquipeIcon,
  },
  {
    id: 'inspection',
    label: 'Inspection',
    email: 'audit@ccgs.example',
    desc: 'Consulte la balance, le grand-livre et l’audit.',
    icon: GrandLivreIcon,
  },
] as const;

const REFERENTIELS_CARDS: Array<{
  id: 'syscebnl-asso' | 'syscebnl-projet' | 'syscohada';
  titre: string;
  sousTitre: string;
  pourQui: string;
  typeDossier: TypeDossier;
  referentiel: Referentiel;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  {
    id: 'syscebnl-asso',
    titre: 'SYSCEBNL ASSOCIATIONS',
    sousTitre: 'Associations, ONG et fondations',
    pourQui: 'Emplois et ressources, cotisations, bénévolat en classe 9.',
    typeDossier: 'association',
    referentiel: 'syscebnl',
    icon: EquipeIcon,
  },
  {
    id: 'syscebnl-projet',
    titre: 'SYSCEBNL PROJETS',
    sousTitre: 'Projets et bailleurs',
    pourQui: 'Plusieurs financements, fonds dédiés, imputation analytique.',
    typeDossier: 'projet',
    referentiel: 'syscebnl',
    icon: AnalytiqueIcon,
  },
  {
    id: 'syscohada',
    titre: 'SYSCOHADA RÉVISÉ',
    sousTitre: 'Entreprises commerciales et industrielles',
    pourQui: 'Bilan SN et SMT, SIG, flux de trésorerie, notes annexes, TVA.',
    typeDossier: 'entreprise',
    referentiel: 'syscohada',
    icon: ImmobilisationIcon,
  },
];

function computeSigle(nom: string): string {
  const clean = nom
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toUpperCase()
    .replace(/[^A-Z0-9 ]/g, ' ')
    .trim();
  const words = clean.split(/\s+/).filter(Boolean);
  if (words.length >= 2) {
    return words.slice(0, 3).map((w) => w.slice(0, 3)).join('');
  }
  return (words[0] || 'ENT').slice(0, 10);
}

export function DossiersAuthPage({
  mode,
  dossiers,
  activeRole = 'admin',
  onLogin,
  onSelectDossier,
  onRefreshDossiers,
  onNotify,
}: DossiersAuthPageProps) {
  const isAdmin = activeRole === 'admin';
  const [email, setEmail] = useState('');
  const [selectedProfil, setSelectedProfil] = useState<string>('admin');
  const [ccgsBroken, setCcgsBroken] = useState(false);

  const [viewMode, setViewMode] = useState<'table' | 'cards'>('cards');
  const [filterMode, setFilterMode] = useState<'tous' | TypeDossier>('tous');
  const [searchQuery, setSearchQuery] = useState('');
  const [drawerOpen, setDrawerOpen] = useState(false);

  // Formulaire vide sans aucune donnée d'exemple pré-remplie
  const [nom, setNom] = useState('');
  const [type, setType] = useState<TypeDossier>('entreprise');
  const [referentiel, setReferentiel] = useState<Referentiel>('syscohada');
  const [regime, setRegime] = useState<RegimeFiscal>('normal');
  const [pays, setPays] = useState('BJ');
  const [debut, setDebut] = useState('2026-01-01');
  const [fin, setFin] = useState('2026-12-31');
  const [nif, setNif] = useState('');
  const [creating, setCreating] = useState(false);

  const filteredDossiers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return dossiers
      .filter((d) => (filterMode === 'tous' ? true : d.type === filterMode))
      .filter((d) =>
        !q
          ? true
          : d.nom.toLowerCase().includes(q) ||
            d.referentiel.toLowerCase().includes(q) ||
            computeSigle(d.nom).toLowerCase().includes(q)
      );
  }, [dossiers, filterMode, searchQuery]);

  if (mode === 'auth') {
    return (
      <div className="min-h-screen grid grid-cols-1 lg:grid-cols-12 bg-[var(--color-canvas)]">
        <div className="lg:col-span-5 bg-[#082b4f] text-white p-8 lg:p-12 flex flex-col justify-between">
          <div>
            <div className="flex items-center gap-3">
              <ComptaPlusMark className="w-10 h-10" />
              <span className="font-display text-[24px] font-extrabold tracking-tight">
                COMPTA<span className="text-[#42c6ae]">+</span>
              </span>
            </div>
            <h1 className="font-display text-[30px] sm:text-[32px] font-bold leading-tight mt-8">
              <span className="font-light">Votre</span> référentiel comptable
            </h1>
            <p className="text-[#c5d4e3] text-[14.5px] mt-3 leading-relaxed">
              SYSCOHADA révisé ou SYSCEBNL, selon votre entité.
            </p>
          </div>
          <div className="pt-6 mt-6 border-t border-[#1b4470] flex items-center gap-3">
            {!ccgsBroken ? (
              <img
                src="/assets/img/ccgs.jpg"
                alt="CCGS Conseils et Expertises"
                referrerPolicy="no-referrer"
                onError={() => setCcgsBroken(true)}
                className="w-10 h-10 rounded-lg bg-white p-1 object-contain"
              />
            ) : (
              <div className="w-10 h-10 rounded-lg bg-white text-[#082b4f] font-bold flex items-center justify-center">
                CCGS
              </div>
            )}
            <div className="text-[12.5px] text-[#c5d4e3]">
              Avec le soutien de <strong className="text-white">CCGS Conseils et Expertises</strong>
            </div>
          </div>
        </div>

        <div className="lg:col-span-7 flex items-center justify-center p-6 sm:p-12">
          <GlassSurface level={2} className="p-7 sm:p-8 max-w-lg w-full space-y-5">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!email.trim()) return;
                onLogin(email.trim());
              }}
              className="space-y-5"
            >
              <div>
                <h2 className="font-display text-[22px] font-bold text-[var(--color-text)]">
                  Accéder à votre comptabilité
                </h2>
                <p className="text-[13.5px] text-[var(--color-text-muted)] mt-1">
                  Choisissez un profil ou saisissez votre adresse e-mail.
                </p>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                {PROFILS.map((p) => {
                  const Icon = p.icon;
                  const active = selectedProfil === p.id;
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => {
                        setSelectedProfil(p.id);
                        setEmail(p.email);
                      }}
                      className={`text-left p-3 rounded-[14px] border transition-colors cursor-pointer ${
                        active
                          ? 'border-[#42c6ae] bg-[#e2f6f2]/70 dark:bg-[#42c6ae]/15 text-[var(--color-text)]'
                          : 'border-[var(--color-border)] bg-[var(--color-surface-solid)] text-[var(--color-text)]'
                      }`}
                    >
                      <Icon className="w-4 h-4 mb-1.5 text-[#0b4878] dark:text-[#42c6ae]" />
                      <div className="text-[13px] font-bold">{p.label}</div>
                      <div className="text-[11px] text-[var(--color-text-muted)] mt-0.5 leading-snug">{p.desc}</div>
                    </button>
                  );
                })}
              </div>

              <GlassInput
                label="Adresse e-mail"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />

              <GlassButton type="submit" variant="blue" className="w-full">
                <span>Ouvrir l&apos;espace de travail</span>
                <FlecheDroiteIcon className="w-4 h-4" />
              </GlassButton>
            </form>
          </GlassSurface>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* En-tête */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <div className="text-[11.5px] font-bold tracking-wider uppercase text-[#0d7a68] dark:text-[#42c6ae] mb-1">
            Entités
          </div>
          <h1 className="font-display text-[clamp(2rem,4vw,3rem)] leading-[1.05] tracking-tight text-[var(--color-text)]">
            <span className="font-light">Tous vos</span> <span className="font-extrabold">dossiers</span>
          </h1>
          </div>

        {isAdmin && (
          <div className="flex flex-wrap items-center gap-2.5">
            <GlassButton variant="mint" size="sm" onClick={() => setDrawerOpen(true)}>
              <PlusIcon className="w-4 h-4" />
              <span>Nouvelle comptabilité</span>
            </GlassButton>
          </div>
        )}
      </div>

      {/* 3 cartes lanceurs de référentiels */}
      <section aria-label="Choisissez votre référentiel">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {REFERENTIELS_CARDS.map((card) => {
            const Icon = card.icon;
            const isFiltered = filterMode === card.typeDossier;
            const matchingCount = dossiers.filter((d) => d.type === card.typeDossier).length;
            return (
              <GlassSurface
                key={card.id}
                level={isFiltered ? 2 : 1}
                className={`p-5 flex flex-col justify-between gap-4 ${
                  isFiltered ? 'border-[#42c6ae]' : ''
                }`}
              >
                <div className="space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <Icon className="w-6 h-6 text-[#0b4878] dark:text-[#42c6ae]" />
                    <GlassBadge tone="neutral">
                      {matchingCount} dossier{matchingCount > 1 ? 's' : ''}
                    </GlassBadge>
                  </div>
                  <div>
                    <h2 className="font-display font-bold text-[18px] text-[var(--color-text)]">
                      {card.titre}
                    </h2>
                    <div className="text-[12.5px] font-semibold text-[#0d7a68] dark:text-[#42c6ae]">
                      {card.sousTitre}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <GlassButton
                    variant={isFiltered ? 'blue' : 'glass'}
                    size="sm"
                    onClick={() => {
                      setFilterMode((cur) => (cur === card.typeDossier ? 'tous' : card.typeDossier));
                      setType(card.typeDossier);
                      setReferentiel(card.referentiel);
                    }}
                    className="flex-1"
                  >
                    {isFiltered ? 'Tout voir' : 'Filtrer'}
                  </GlassButton>
                  {isAdmin && (
                    <GlassButton
                      variant="mint"
                      size="sm"
                      onClick={() => {
                        setType(card.typeDossier);
                        setReferentiel(card.referentiel);
                        setDrawerOpen(true);
                      }}
                    >
                      Démarrer
                    </GlassButton>
                  )}
                </div>
              </GlassSurface>
            );
          })}
        </div>
      </section>

      {/* Liste / Cartes des entités */}
      <GlassSurface level={1} className="overflow-hidden">
        <div className="px-5 py-4 border-b border-[var(--color-border)] flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-[12.5px] font-bold uppercase tracking-[0.05em] text-[var(--color-text-muted)]">
              Comptabilités
            </h2>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <div className="w-60">
              <GlassInput
                label="Rechercher un dossier"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
            </div>
            <GlassSegmented
              value={viewMode}
              onChange={setViewMode}
              ariaLabel="Mode d'affichage des dossiers"
              options={[
                { value: 'table', label: 'Tableau' },
                { value: 'cards', label: 'Cartes' },
              ]}
            />
          </div>
        </div>

        {filteredDossiers.length === 0 ? (
          <div className="p-6">
            <GlassEmptyState
              title="Aucun dossier trouvé"
              description="Aucun dossier ne correspond à votre recherche."
              actionLabel="Réinitialiser les filtres"
              onAction={() => {
                setFilterMode('tous');
                setSearchQuery('');
              }}
            />
          </div>
        ) : viewMode === 'cards' ? (
          <div className="p-5 grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
            {filteredDossiers.map((d) => (
              <button
                key={d.id}
                type="button"
                onClick={() => onSelectDossier(d.id)}
                className="text-left rounded-[22px] p-6 space-y-5 bg-white/70 dark:bg-white/5 border border-white/80 dark:border-white/10 shadow-[0_24px_50px_-30px_rgba(8,43,79,0.45)] hover:-translate-y-1 hover:shadow-[0_34px_56px_-26px_rgba(8,43,79,0.5)] transition-all duration-300 cursor-pointer"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className={`px-2.5 py-1 rounded-full text-[11px] font-bold tracking-wide ${d.referentiel === 'syscohada' ? 'bg-[#0b4878]/10 text-[#0b4878] dark:bg-white/10 dark:text-white' : 'bg-[#42c6ae]/20 text-[#0d7a68] dark:text-[#42c6ae]'}`}>
                    {d.referentiel.toUpperCase()}
                  </span>
                  <span className="text-[11px] font-bold uppercase tracking-[0.05em] text-[var(--color-text-muted)]">{d.regime === 'normal' ? 'Normal' : 'Allégé'}</span>
                </div>
                <div className="font-display text-[22px] font-bold leading-tight text-[var(--color-text)]">{d.nom}</div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="rounded-[18px] bg-[#0b4878]/6 dark:bg-white/8 px-4 py-3">
                    <div className="text-[10.5px] font-bold uppercase tracking-[0.05em] text-[var(--color-text-muted)]">Écritures</div>
                    <div className="font-display text-[22px] font-bold tabular-nums">{d.ecrituresCount.toLocaleString('fr-FR')}</div>
                  </div>
                  <div className="rounded-[18px] bg-[#0b4878]/6 dark:bg-white/8 px-4 py-3">
                    <div className="text-[10.5px] font-bold uppercase tracking-[0.05em] text-[var(--color-text-muted)]">Comptes</div>
                    <div className="font-display text-[22px] font-bold tabular-nums">{d.comptesCount.toLocaleString('fr-FR')}</div>
                  </div>
                </div>
                <div className="flex items-center justify-between text-[13px] text-[var(--color-text-muted)]">
                  <span>{d.pays} · {d.deviseCode}</span>
                  <span className="px-2.5 py-1 rounded-full bg-[#42c6ae]/20 text-[#0d7a68] dark:text-[#42c6ae] text-[11px] font-bold">Ouvrir</span>
                </div>
              </button>
            ))}
            {isAdmin && (
              <button
                type="button"
                onClick={() => setDrawerOpen(true)}
                className="rounded-[22px] min-h-[220px] border-2 border-dashed border-[#0b4878]/25 dark:border-white/20 flex flex-col items-center justify-center gap-3 text-[var(--color-text-muted)] hover:text-[#0d7a68] hover:border-[#42c6ae] transition-colors cursor-pointer"
              >
                <PlusIcon className="w-7 h-7" />
                <span className="font-semibold">Créer un dossier</span>
              </button>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-[13.5px]">
              <thead className="bg-[var(--color-surface-sunken)] border-b border-[var(--color-border)] text-[11px] font-semibold uppercase tracking-wider text-[var(--color-text-muted)]">
                <tr>
                  <th scope="col" className="text-left px-5 py-3">Sigle</th>
                  <th scope="col" className="text-left px-4 py-3">Intitulé</th>
                  <th scope="col" className="text-left px-4 py-3">Référentiel</th>
                  <th scope="col" className="text-left px-4 py-3">Exercice</th>
                  <th scope="col" className="text-left px-4 py-3">Volume</th>
                  <th scope="col" className="text-right px-5 py-3">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--color-border)]/70">
                {filteredDossiers.map((d) => (
                  <tr key={d.id} className="hover:bg-[#0b4878]/5 dark:hover:bg-white/5">
                    <td className="px-5 py-3.5 font-mono-num font-bold text-[#0b4878] dark:text-[#42c6ae]">
                      {computeSigle(d.nom)}
                    </td>
                    <td className="px-4 py-3.5">
                      <div className="font-semibold text-[var(--color-text)]">{d.nom}</div>
                      <div className="text-[12px] text-[var(--color-text-muted)]">
                        {d.type.toUpperCase()} · {d.pays} · {d.deviseCode}
                      </div>
                    </td>
                    <td className="px-4 py-3.5">
                      <GlassBadge tone="mint">
                        {d.referentiel.toUpperCase()} · {d.regime === 'normal' ? 'SN' : 'SMT'}
                      </GlassBadge>
                    </td>
                    <td className="px-4 py-3.5 text-[13px]">
                      {d.exerciceCourant ? (
                        <span className="inline-flex items-center gap-1.5 text-[#0d7a68] dark:text-[#42c6ae] font-medium">
                          <SuccesIcon className="w-3.5 h-3.5" />
                          {d.exerciceCourant.libelle} ({d.exerciceCourant.statut})
                        </span>
                      ) : (
                        '—'
                      )}
                    </td>
                    <td className="px-4 py-3.5 text-[var(--color-text-muted)] font-mono-num">
                      {d.comptesCount.toLocaleString('fr-FR')} comptes · {d.ecrituresCount} écritures
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      <GlassButton variant="blue" size="sm" onClick={() => onSelectDossier(d.id)}>
                        <span>Ouvrir</span>
                        <FlecheDroiteIcon className="w-3.5 h-3.5" />
                      </GlassButton>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </GlassSurface>

      {!isAdmin && (
        <GlassSurface level={1} className="p-5 text-[13.5px] text-[var(--color-text-muted)]">
          Votre profil ne permet pas de créer une comptabilité. Seule l&apos;<strong>Administration</strong> le peut.
        </GlassSurface>
      )}

      {/* Tiroir latéral de création de dossier */}
      <GlassDrawer
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        title="Nouvelle comptabilité"
        subtitle="Le plan de comptes est créé avec le dossier."
      >
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (!nom.trim()) return;
            setCreating(true);
            try {
              const res = await api.createDossier({
                nom: nom.trim(),
                type,
                referentiel,
                regime,
                pays,
                debut,
                fin,
                nif,
              });
              setNom('');
              setNif('');
              setDrawerOpen(false);
              await onRefreshDossiers();
              onSelectDossier(res.dossier.id);
              onNotify(
                `Dossier « ${res.dossier.nom} » créé avec ${res.comptesCount} comptes (${res.dossier.referentiel.toUpperCase()}).`,
                'success'
              );
            } catch (err) {
              onNotify(err instanceof Error ? err.message : 'Création du dossier impossible', 'error');
            } finally {
              setCreating(false);
            }
          }}
          className="space-y-4"
        >
          <GlassInput
            label="Dénomination de l’entité"
            required
            value={nom}
            onChange={(e) => setNom(e.target.value)}
          />

          <GlassSelect
            label="Type d’entité"
            value={type}
            onChange={(e) => {
              const v = e.target.value as TypeDossier;
              setType(v);
              setReferentiel(v === 'association' || v === 'projet' ? 'syscebnl' : 'syscohada');
            }}
          >
            <option value="entreprise">Entreprise (SYSCOHADA)</option>
            <option value="association">Association ou ONG (SYSCEBNL)</option>
            <option value="projet">Projet de développement (SYSCEBNL)</option>
          </GlassSelect>

          <GlassSelect
            label="Référentiel comptable"
            value={referentiel}
            onChange={(e) => setReferentiel(e.target.value as Referentiel)}
          >
            <option value="syscohada">SYSCOHADA révisé (1 333 comptes)</option>
            <option value="syscebnl">SYSCEBNL (1 130 comptes)</option>
          </GlassSelect>

          <div className="grid grid-cols-2 gap-3">
            <GlassSelect
              label="Régime"
              value={regime}
              onChange={(e) => setRegime(e.target.value as RegimeFiscal)}
            >
              <option value="normal">Système normal (SN)</option>
              <option value="allege">Système allégé (SMT)</option>
            </GlassSelect>

            <GlassInput
              label="Pays (code OHADA)"
              value={pays}
              maxLength={2}
              onChange={(e) => setPays(e.target.value.toUpperCase())}
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <GlassInput
              label="Début d’exercice"
              type="date"
              required
              value={debut}
              onChange={(e) => setDebut(e.target.value)}
            />
            <GlassInput
              label="Fin d’exercice"
              type="date"
              required
              value={fin}
              onChange={(e) => setFin(e.target.value)}
            />
          </div>

          <GlassInput
            label="Numéro IFU ou NIF (facultatif)"
            value={nif}
            onChange={(e) => setNif(e.target.value)}
          />

          <div className="pt-3 flex justify-end gap-2">
            <GlassButton variant="ghost" onClick={() => setDrawerOpen(false)}>
              Annuler
            </GlassButton>
            <GlassButton type="submit" variant="mint" disabled={creating}>
              <PlusIcon className="w-4 h-4" />
              <span>{creating ? 'Création…' : 'Créer le dossier'}</span>
            </GlassButton>
          </div>
        </form>
      </GlassDrawer>
    </div>
  );
}
