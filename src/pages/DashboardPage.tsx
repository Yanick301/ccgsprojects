import React, { useMemo, useState } from 'react';
import type { DossierBundle } from '../api';
import {
  calculerDashboardStats,
  calculerEtatsFinanciers,
  formatDateFr,
  formatMontant,
} from '../lib/accounting';
import type { Exercice } from '../lib/types';
import type { NavigateOptions, RouteKey } from '../components/Shell';
import {
  GlassBadge,
  GlassButton,
  GlassKpiTile,
  GlassStepper,
  GlassSurface,
} from '../components/glass/GlassKit';
import {
  BanqueIcon,
  ClientIcon,
  DossierIcon,
  EcritureIcon,
  FlecheDroiteIcon,
  FournisseurIcon,
  ImportIcon,
  PedagogieIcon,
  ResultatIcon,
  SuccesIcon,
} from '../components/icons/ComptaIcons';

interface DashboardPageProps {
  bundle: DossierBundle;
  exercice: Exercice;
  onNavigate: (route: RouteKey, opts?: NavigateOptions) => void;
  onOpenEcriture: (ecritureId: string) => void;
}

function niceAxisMax(val: number): { max: number; ticks: number[] } {
  if (val <= 0) return { max: 6_000_000, ticks: [0, 2_000_000, 4_000_000, 6_000_000] };
  const exp = Math.pow(10, Math.floor(Math.log10(val)));
  const norm = val / exp;
  const stepUnit = norm <= 1.5 ? 0.5 : norm <= 3 ? 1 : norm <= 6 ? 2 : 3;
  const step = stepUnit * exp;
  const max = Math.ceil(val / step) * step;
  const ticks: number[] = [];
  for (let v = 0; v <= max + 1; v += step) {
    ticks.push(Math.round(v));
  }
  return { max: ticks[ticks.length - 1] || max, ticks };
}

function formatAxisTick(v: number): string {
  if (v === 0) return '0';
  if (v >= 1_000_000) {
    const m = v / 1_000_000;
    return `${Number.isInteger(m) ? m : m.toFixed(1)} M`;
  }
  if (v >= 1_000) return `${Math.round(v / 1_000)} k`;
  return String(v);
}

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
  return (words[0] || 'DOSSIER').slice(0, 10);
}

export function DashboardPage({ bundle, exercice, onNavigate, onOpenEcriture }: DashboardPageProps) {
  const [hoveredMonth, setHoveredMonth] = useState<number | null>(null);
  const [showChartTable, setShowChartTable] = useState(false);

  const stats = useMemo(
    () => calculerDashboardStats(bundle.comptes, bundle.ecritures, bundle.lignes, exercice.id),
    [bundle.comptes, bundle.ecritures, bundle.lignes, exercice.id]
  );

  const etatsEquilibres = useMemo(() => {
    const e = calculerEtatsFinanciers(
      bundle.dossier.regime === 'allege' ? 'smt' : 'normal',
      bundle.comptes,
      bundle.ecritures,
      bundle.lignes,
      exercice.id,
      bundle.journaux,
      null,
      { referentiel: bundle.dossier.referentiel, deviseCode: bundle.dossier.deviseCode }
    );
    return e.equilibreBilan && stats.ecrituresValideesCount > 0;
  }, [bundle.comptes, bundle.dossier.deviseCode, bundle.dossier.referentiel, bundle.dossier.regime, bundle.ecritures, bundle.journaux, bundle.lignes, exercice.id, stats.ecrituresValideesCount]);

  const etapesParcours = useMemo(() => {
    const hasComptes = bundle.comptes.length > 0;
    const hasEcritures = stats.ecrituresValideesCount + stats.brouillonsCount > 0;
    const noPendingDrafts = stats.ecrituresValideesCount > 0 && stats.brouillonsCount === 0;
    const hasLettrageOrPointage = bundle.lignes.some((l) => Boolean(l.lettrageCode) || l.pointee);

    return [
      {
        num: 1,
        label: 'Plan comptable chargé',
        detail: `${bundle.comptes.length.toLocaleString('fr-FR')} comptes`,
        done: hasComptes,
        onClick: () => onNavigate('plan'),
      },
      {
        num: 2,
        label: 'Écritures enregistrées',
        detail: `${stats.ecrituresValideesCount} validée(s)`,
        done: hasEcritures,
        onClick: () => onNavigate('saisie'),
      },
      {
        num: 3,
        label: 'Brouillons à valider',
        detail: stats.brouillonsCount === 0 ? 'Aucun en attente' : `${stats.brouillonsCount} à valider`,
        done: noPendingDrafts,
        onClick: () => onNavigate('saisie'),
      },
      {
        num: 4,
        label: 'Lettrage',
        detail: hasLettrageOrPointage ? 'Opérations lettrées' : 'À rapprocher',
        done: hasLettrageOrPointage,
        onClick: () => onNavigate('lettrage'),
      },
      {
        num: 5,
        label: 'Bilan équilibré',
        detail: etatsEquilibres ? 'Actif égal au passif' : 'En cours',
        done: etatsEquilibres,
        onClick: () => onNavigate('etats'),
      },
    ];
  }, [bundle.comptes.length, bundle.lignes, etatsEquilibres, onNavigate, stats.brouillonsCount, stats.ecrituresValideesCount]);

  const completedSteps = etapesParcours.filter((e) => e.done).length;

  const maxMonthly = useMemo(
    () => Math.max(...stats.mensuel.map((m) => Math.max(m.produits, m.charges)), 0),
    [stats.mensuel]
  );
  const axis = useMemo(() => niceAxisMax(maxMonthly), [maxMonthly]);

  const journalMap = useMemo(() => new Map(bundle.journaux.map((j) => [j.id, j])), [bundle.journaux]);

  const dernieresEcritures = useMemo(() => {
    const lineTotals = new Map<string, number>();
    for (const l of bundle.lignes) {
      lineTotals.set(l.ecritureId, (lineTotals.get(l.ecritureId) ?? 0) + l.debit);
    }
    return bundle.ecritures
      .filter((e) => e.exerciceId === exercice.id)
      .sort((a, b) => b.datePiece.localeCompare(a.datePiece) || (b.numero ?? 999999) - (a.numero ?? 999999))
      .slice(0, 8)
      .map((e) => ({
        ...e,
        journalCode: journalMap.get(e.journalId)?.code ?? 'OD',
        montant: lineTotals.get(e.id) ?? 0,
      }));
  }, [bundle.ecritures, bundle.lignes, exercice.id, journalMap]);

  const hoveredItem = hoveredMonth !== null ? stats.mensuel[hoveredMonth] : null;
  const sigle = computeSigle(bundle.dossier.nom);
  const refLabel =
    bundle.dossier.referentiel === 'syscebnl'
      ? bundle.dossier.type === 'projet'
        ? 'SYSCEBNL PROJETS'
        : 'SYSCEBNL ASSOCIATIONS'
      : 'SYSCOHADA RÉVISÉ';

  const produitsSeries = stats.mensuel.slice(0, 8).map((m) => m.produits || 12);
  const chargesSeries = stats.mensuel.slice(0, 8).map((m) => m.charges || 8);
  const netSeries = stats.mensuel.slice(0, 8).map((m) => Math.max(10, m.produits - m.charges));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <div className="text-[11.5px] font-bold uppercase tracking-[0.05em] text-[#0d7a68] dark:text-[#42c6ae]">
            {bundle.dossier.nom} · {exercice.libelle}
          </div>
          <h1 className="font-display text-[clamp(2rem,4vw,3rem)] leading-[1.05] tracking-tight text-[var(--color-text)]">
            <span className="font-light">Tableau de</span> <span className="font-extrabold">bord</span>
          </h1>
        </div>
        <span className="text-[11px] font-bold uppercase tracking-[0.05em] text-[var(--color-text-muted)]">
          {refLabel}
        </span>
      </div>

      {/* 4 Tuiles KPI Verre Liquide avec odomètre & sparkline */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <GlassKpiTile
          label="Résultat provisoire"
          value={stats.resultatProvisoire}
          sublabel={`Produits ${formatMontant(stats.produitsTotal)} · Charges ${formatMontant(stats.chargesTotal)}`}
          icon={<ResultatIcon className="w-5 h-5" />}
          sparkline={netSeries}
          accent={stats.resultatProvisoire >= 0 ? 'mint' : 'danger'}
          onClick={() => onNavigate('etats')}
        />
        <GlassKpiTile
          label={`Trésorerie (${bundle.dossier.deviseCode})`}
          value={stats.tresorerie}
          sublabel="Disponibilités classe 5"
          icon={<BanqueIcon className="w-5 h-5" />}
          sparkline={produitsSeries}
          accent="blue"
          onClick={() => onNavigate('lettrage')}
        />
        <GlassKpiTile
          label={`Créances clients (${bundle.dossier.deviseCode})`}
          value={stats.creancesClients}
          sublabel="Comptes 41, solde débiteur"
          icon={<ClientIcon className="w-5 h-5" />}
          sparkline={produitsSeries}
          accent="blue"
          onClick={() => onNavigate('balance')}
        />
        <GlassKpiTile
          label={`Dettes fournisseurs (${bundle.dossier.deviseCode})`}
          value={stats.dettesFournisseurs}
          sublabel="Comptes 40, solde créditeur"
          icon={<FournisseurIcon className="w-5 h-5" />}
          sparkline={chargesSeries}
          accent="blue"
          onClick={() => onNavigate('balance')}
        />
      </div>

      {/* Graphique + panneau À traiter */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <GlassSurface level={1} className="lg:col-span-8 p-7 flex flex-col">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
            <h2 className="font-display text-[12.5px] font-bold uppercase tracking-[0.05em] text-[var(--color-text-muted)]">
              Produits et charges par mois
            </h2>
            <div className="flex items-center gap-3">
              {hoveredItem && (
                <div className="hidden sm:flex items-center gap-2 text-[12px] bg-[var(--color-surface-sunken)] px-3 py-1 rounded-full text-[var(--color-text)] tabular-nums border border-[var(--color-border)]">
                  <span className="font-semibold capitalize">{hoveredItem.label}</span>
                  <span className="text-[#0d7a68] dark:text-[#42c6ae]">P : {formatMontant(hoveredItem.produits)}</span>
                  <span className="text-[#c21f29] dark:text-[#f23436]">C : {formatMontant(hoveredItem.charges)}</span>
                </div>
              )}
              <GlassButton
                variant="glass"
                size="sm"
                onClick={() => setShowChartTable((v) => !v)}
              >
                {showChartTable ? 'Vue graphique' : 'Vue tableau'}
              </GlassButton>
            </div>
          </div>

          {showChartTable ? (
            <div className="overflow-x-auto">
              <table className="w-full text-[13px]">
                <thead>
                  <tr className="border-b border-[var(--color-border)] text-[11px] uppercase tracking-wider text-[var(--color-text-muted)]">
                    <th scope="col" className="text-left py-2">Mois</th>
                    <th scope="col" className="text-right py-2">Produits (cl. 7)</th>
                    <th scope="col" className="text-right py-2">Charges (cl. 6)</th>
                    <th scope="col" className="text-right py-2">Solde</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--color-border)]/60">
                  {stats.mensuel.map((m) => (
                    <tr key={m.mois} className="hover:bg-[#0b4878]/5 dark:hover:bg-white/5">
                      <td className="py-2 font-medium capitalize text-[var(--color-text)]">{m.label}</td>
                      <td className="py-2 num text-[#0d7a68] dark:text-[#42c6ae] font-medium">
                        {formatMontant(m.produits)}
                      </td>
                      <td className="py-2 num text-[#c21f29] dark:text-[#f23436] font-medium">
                        {formatMontant(m.charges)}
                      </td>
                      <td className="py-2 num font-semibold text-[var(--color-text)]">
                        {formatMontant(m.produits - m.charges)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="flex-1 flex flex-col justify-between">
              <div className="relative w-full overflow-x-auto">
                <svg
                  viewBox="0 0 680 240"
                  className="w-full min-w-[480px] h-[230px]"
                  role="img"
                  aria-label="Graphique mensuel des produits et des charges"
                >
                  <defs>
                    <linearGradient id="gP" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#1d6fb0" /><stop offset="1" stopColor="#0b4878" /></linearGradient>
                    <linearGradient id="gC" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#f23436" /><stop offset="1" stopColor="#ff7a7c" /></linearGradient>
                  </defs>
                  {axis.ticks.map((tick) => {
                    const y = 195 - (tick / axis.max) * 168;
                    return (
                      <g key={tick}>
                        <line x1="48" y1={y} x2="664" y2={y} stroke="currentColor" strokeOpacity="0.14" strokeWidth="1" />
                        <text
                          x="40"
                          y={y + 4}
                          textAnchor="end"
                          fontSize="11"
                          fill="currentColor"
                          opacity="0.65"
                          fontFamily="var(--font-mono)"
                        >
                          {formatAxisTick(tick)}
                        </text>
                      </g>
                    );
                  })}

                  {stats.mensuel.map((m, idx) => {
                    const slotW = (664 - 56) / 12;
                    const cx = 56 + idx * slotW + slotW / 2;
                    const barW = 17;
                    const pH = Math.max(m.produits > 0 ? 4 : 0, (m.produits / axis.max) * 168);
                    const cH = Math.max(m.charges > 0 ? 4 : 0, (m.charges / axis.max) * 168);
                    const isHovered = hoveredMonth === idx;

                    return (
                      <g
                        key={m.mois}
                        onMouseEnter={() => setHoveredMonth(idx)}
                        onMouseLeave={() => setHoveredMonth(null)}
                        className="cursor-pointer"
                      >
                        {isHovered && (
                          <rect
                            x={cx - slotW / 2 + 2}
                            y={20}
                            width={slotW - 4}
                            height={180}
                            rx="8"
                            fill="currentColor"
                            opacity="0.06"
                          />
                        )}
                        {pH > 0 && (
                          <rect
                            x={cx - barW - 2}
                            y={195 - pH}
                            width={barW}
                            height={pH}
                            rx="6"
                            fill="url(#gP)"
                          >
                            <title>{`${m.label} : produits ${formatMontant(m.produits)}`}</title>
                          </rect>
                        )}
                        {cH > 0 && (
                          <rect
                            x={cx + 2}
                            y={195 - cH}
                            width={barW}
                            height={cH}
                            rx="6"
                            fill="url(#gC)"
                          >
                            <title>{`${m.label} : charges ${formatMontant(m.charges)}`}</title>
                          </rect>
                        )}
                        <text
                          x={cx}
                          y={216}
                          textAnchor="middle"
                          fontSize="11.5"
                          fill="currentColor"
                          opacity={isHovered ? '1' : '0.68'}
                          fontWeight={isHovered ? '600' : '400'}
                        >
                          {m.label}
                        </text>
                      </g>
                    );
                  })}
                </svg>
              </div>

              <div className="mt-2 pt-2 flex items-center gap-6 text-[12.5px] text-[var(--color-text-muted)]">
                <div className="flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-[4px] bg-[#1d6fb0]" aria-hidden="true" />
                  <span>Produits</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-[4px] bg-[#f23436]" aria-hidden="true" />
                  <span>Charges</span>
                </div>
              </div>
            </div>
          )}
        </GlassSurface>

        {/* Panneau À traiter */}
        <GlassSurface level={1} className="lg:col-span-4 p-7 flex flex-col justify-between gap-5">
          <div className="space-y-4">
            <h2 className="font-display text-[12.5px] font-bold uppercase tracking-[0.05em] text-[var(--color-text-muted)]">
              À traiter
            </h2>

            <ul className="divide-y divide-[var(--color-border)]/70">
              {([
                [stats.brouillonsCount > 0 ? `${stats.brouillonsCount} brouillon${stats.brouillonsCount > 1 ? 's' : ''} à valider` : 'Aucun brouillon', `${stats.ecrituresValideesCount} écritures validées`, stats.brouillonsCount > 0 ? 'À faire' : 'À jour', 'saisie'],
                ['Lettrage des tiers', 'Comptes 411 et 401', 'À faire', 'lettrage'],
                ['Contrôle de la balance', 'Équilibre débit et crédit', 'Prêt', 'balance'],
              ] as const).map(([t, sub, tag, to]) => (
                <li key={t}>
                  <button type="button" onClick={() => onNavigate(to as any)} className="w-full flex items-center justify-between gap-3 py-3.5 text-left cursor-pointer group">
                    <span className="min-w-0">
                      <span className="block text-[14.5px] font-bold text-[var(--color-text)] group-hover:text-[#0b4878] dark:group-hover:text-[#42c6ae]">{t}</span>
                      <span className="block text-[12.5px] text-[var(--color-text-muted)]">{sub}</span>
                    </span>
                    <span className={`shrink-0 px-2.5 py-1 rounded-full text-[11px] font-bold ${tag === 'À faire' ? 'bg-[#0b4878]/10 text-[#0b4878] dark:bg-white/10 dark:text-white' : 'bg-[#42c6ae]/20 text-[#0d7a68] dark:text-[#42c6ae]'}`}>{tag}</span>
                  </button>
                </li>
              ))}
            </ul>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <GlassButton variant="glass" size="sm" onClick={() => onNavigate('balance')}>
              Balance
            </GlassButton>
            <GlassButton variant="blue" size="sm" onClick={() => onNavigate('etats')}>
              États financiers
            </GlassButton>
          </div>
        </GlassSurface>
      </div>

      {/* Dernières écritures */}
      <GlassSurface level={1} className="overflow-hidden">
        <div className="px-6 py-4 border-b border-[var(--color-border)] flex items-center justify-between gap-4">
          <h2 className="font-display text-[17px] font-bold text-[var(--color-text)]">
            Dernières écritures
          </h2>
          <button
            type="button"
            onClick={() => onNavigate('saisie')}
            className="text-[13px] font-semibold text-[#0b4878] dark:text-[#42c6ae] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
          >
            Tout voir
          </button>
        </div>

        <div className="overflow-x-auto" role="region" aria-label="Dernières écritures comptables" tabIndex={0}>
          <table className="w-full text-[13.5px]">
            <thead className="bg-[var(--color-surface-sunken)] border-b border-[var(--color-border)] text-[11px] font-semibold uppercase tracking-wider text-[var(--color-text-muted)]">
              <tr>
                <th scope="col" className="text-left px-5 py-3 w-16">N°</th>
                <th scope="col" className="text-left px-4 py-3 w-28">Date</th>
                <th scope="col" className="text-left px-4 py-3 w-24">Journal</th>
                <th scope="col" className="text-left px-4 py-3">Libellé</th>
                <th scope="col" className="text-left px-4 py-3 w-32">Statut</th>
                <th scope="col" className="text-right px-5 py-3 w-36">Montant</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--color-border)]/70">
              {dernieresEcritures.map((e) => (
                <tr
                  key={e.id}
                  onClick={() => onOpenEcriture(e.id)}
                  className="hover:bg-[#0b4878]/5 dark:hover:bg-white/5 cursor-pointer transition-colors"
                >
                  <td className="px-5 py-3 font-mono-num text-[var(--color-text-muted)]">
                    {e.numero ?? '—'}
                  </td>
                  <td className="px-4 py-3 font-mono-num text-[var(--color-text)]">
                    {formatDateFr(e.datePiece)}
                  </td>
                  <td className="px-4 py-3 font-mono-num font-bold text-[#0b4878] dark:text-[#42c6ae]">
                    {e.journalCode}
                  </td>
                  <td className="px-4 py-3 font-medium text-[var(--color-text)]">{e.libelle}</td>
                  <td className="px-4 py-3">
                    {e.statut === 'validee' ? (
                      <GlassBadge tone="mint">
                        <SuccesIcon className="w-3 h-3" />
                        <span>Validée</span>
                      </GlassBadge>
                    ) : e.statut === 'soumise' ? (
                      <GlassBadge tone="blue">Soumise</GlassBadge>
                    ) : (
                      <GlassBadge tone="neutral">Brouillon</GlassBadge>
                    )}
                  </td>
                  <td className="px-5 py-3 num font-mono-num font-semibold text-[var(--color-text)]">
                    {formatMontant(e.montant)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </GlassSurface>
    </div>
  );
}
