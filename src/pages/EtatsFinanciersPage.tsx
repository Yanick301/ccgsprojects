import React, { useEffect, useMemo, useState } from 'react';
import { Calculator, CheckCircle2, FileDown, ShieldAlert } from 'lucide-react';
import { api, type DossierBundle } from '../api';
import {
  calculerDeclarationTva,
  calculerEtatsFinanciers,
  formatDateFr,
  formatMontant,
} from '../lib/accounting';
import type { Exercice, RegimeFiscal } from '../lib/types';
import { NOTES_ACTIF, NOTES_PASSIF, NOTES_RESULTAT } from '../lib/liasseNotes';

interface EtatsFinanciersPageProps {
  bundle: DossierBundle;
  exercice: Exercice;
  onRefresh: () => Promise<void>;
  onNotify: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

type EtatsTab = 'bilan' | 'resultat' | 'tft' | 'syscebnl' | 'notes' | 'tva' | 'editions';

export function EtatsFinanciersPage({
  bundle,
  exercice,
  onRefresh,
  onNotify,
}: EtatsFinanciersPageProps) {
  const [tab, setTab] = useState<EtatsTab>('bilan');
  const [regime, setRegime] = useState<RegimeFiscal>(bundle.dossier.regime);
  const [resultatView, setResultatView] = useState<'sig' | 'colonnes'>('sig');
  const [tvaDebut, setTvaDebut] = useState(exercice.debut);
  const [tvaFin, setTvaFin] = useState(exercice.fin);
  const [tvaBusy, setTvaBusy] = useState(false);

  useEffect(() => {
    setRegime(bundle.dossier.regime);
    if (bundle.dossier.referentiel !== 'syscebnl' && tab === 'syscebnl') {
      setTab('bilan');
    }
  }, [bundle.dossier.id, bundle.dossier.referentiel, bundle.dossier.regime]);

  useEffect(() => {
    setTvaDebut(exercice.debut);
    setTvaFin(exercice.fin);
  }, [exercice.id, exercice.debut, exercice.fin]);

  const prevExercice = useMemo(() => {
    const idx = bundle.exercices.findIndex((x) => x.id === exercice.id);
    return idx > 0 ? bundle.exercices[idx - 1] : null;
  }, [bundle.exercices, exercice.id]);

  const etatsPrec = useMemo(() => {
    if (!prevExercice) return null;
    const idx = bundle.exercices.findIndex((x) => x.id === prevExercice.id);
    const avant = idx > 0 ? bundle.exercices[idx - 1] : null;
    return calculerEtatsFinanciers(regime, bundle.comptes, bundle.ecritures, bundle.lignes, prevExercice.id, bundle.journaux, avant?.id, {
      referentiel: bundle.dossier.referentiel,
      deviseCode: bundle.dossier.deviseCode,
      immobilisations: bundle.immobilisations,
    });
  }, [bundle.comptes, bundle.dossier.deviseCode, bundle.dossier.referentiel, bundle.ecritures, bundle.exercices, bundle.immobilisations, bundle.journaux, bundle.lignes, prevExercice, regime]);

  const etats = useMemo(
    () =>
      calculerEtatsFinanciers(
        regime,
        bundle.comptes,
        bundle.ecritures,
        bundle.lignes,
        exercice.id,
        bundle.journaux,
        prevExercice?.id,
        {
          referentiel: bundle.dossier.referentiel,
          deviseCode: bundle.dossier.deviseCode,
          immobilisations: bundle.immobilisations,
        }
      ),
    [
      bundle.comptes,
      bundle.dossier.deviseCode,
      bundle.dossier.referentiel,
      bundle.ecritures,
      bundle.immobilisations,
      bundle.journaux,
      bundle.lignes,
      exercice.id,
      prevExercice?.id,
      regime,
    ]
  );

  const declTva = useMemo(
    () =>
      calculerDeclarationTva(
        bundle.comptes,
        bundle.ecritures,
        bundle.lignes,
        exercice.id,
        tvaDebut,
        tvaFin
      ),
    [bundle.comptes, bundle.ecritures, bundle.lignes, exercice.id, tvaDebut, tvaFin]
  );

  const handleChangeRegime = async (r: RegimeFiscal) => {
    setRegime(r);
    try {
      await api.updateDossier(bundle.dossier.id, { regime: r });
      await onRefresh();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Erreur', 'error');
    }
  };

  const handleLiquiderTva = async () => {
    setTvaBusy(true);
    try {
      await api.genererLiquidationTva(bundle.dossier.id, exercice.id, tvaFin);
      await onRefresh();
      onNotify("Brouillon d'OD de liquidation TVA généré dans le journal OD.", 'success');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Erreur', 'error');
    } finally {
      setTvaBusy(false);
    }
  };

  const tabsList: Array<{ id: EtatsTab; label: string }> = [
    { id: 'bilan', label: 'Bilan' },
    { id: 'resultat', label: 'Compte de résultat' },
    { id: 'tft', label: 'Flux de trésorerie' },
    ...(bundle.dossier.referentiel === 'syscebnl'
      ? [{ id: 'syscebnl' as const, label: 'Emplois, ressources et classe 9' }]
      : []),
    { id: 'notes', label: 'Notes annexes' },
    { id: 'tva', label: 'Déclaration TVA' },
    { id: 'editions', label: 'Éditions et FEC' },
  ];

  const isSmt = regime === 'smt' || regime === 'allege';

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <div className="text-[12px] font-semibold tracking-wider uppercase text-[#0D7A68] mb-1">
            États · {bundle.dossier.referentiel.toUpperCase()}
          </div>
          <h1 className="font-display text-[clamp(2rem,4vw,3rem)] leading-[1.05] tracking-tight font-extrabold text-[var(--color-text)]">
            États financiers
          </h1>
          </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-lg border border-[#DCE3EA] bg-white p-0.5">
            {(
              [
                { id: 'normal', label: 'Système normal (SN)' },
                { id: 'smt', label: 'SMT (trésorerie)' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => handleChangeRegime(opt.id)}
                className={`px-3 py-1.5 rounded-md text-[12.5px] font-semibold transition-colors whitespace-nowrap ${
                  (opt.id === 'normal' && !isSmt) || (opt.id === 'smt' && isSmt)
                    ? 'bg-[#0B4878] text-white'
                    : 'text-[#4F6073] hover:text-[#0F2236]'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() =>
              api
                .downloadFile(`/api/dossiers/${bundle.dossier.id}/export/ebilan?exerciceId=${exercice.id}`, 'e-bilan.xlsm')
                .catch((err) => onNotify(err instanceof Error ? err.message : 'Export impossible', 'error'))
            }
            disabled={bundle.dossier.referentiel !== 'syscohada' || bundle.dossier.regime !== 'normal'}
            title={bundle.dossier.referentiel !== 'syscohada' || bundle.dossier.regime !== 'normal' ? 'La liasse e-bilan disponible est celle du Système normal SYSCOHADA.' : undefined}
            className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-lg border border-[#0B4878] text-[#0B4878] hover:bg-[#0B4878]/5 text-[13px] font-semibold whitespace-nowrap shrink-0 disabled:opacity-40 disabled:cursor-not-allowed"
          >
            <FileDown className="w-4 h-4" />
            Version e-bilan (.xlsm)
          </button>

          <button
            type="button"
            onClick={() =>
              api.downloadFile(`/api/dossiers/${bundle.dossier.id}/export/etats?exerciceId=${exercice.id}&format=pdf`, 'etats-financiers.pdf')
                .catch((err) => onNotify(err instanceof Error ? err.message : 'Export impossible', 'error'))
            }
            className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-lg bg-[#0B4878] hover:bg-[#083A63] text-white text-[13px] font-semibold whitespace-nowrap shrink-0"
          >
            <FileDown className="w-4 h-4" />
            Exporter en PDF
          </button>
        </div>
      </div>

      {(bundle.dossier.referentiel !== 'syscohada' || bundle.dossier.regime !== 'normal') && (
        <div className="rounded-[10px] border border-[#F0D9A8] bg-[#FFF8E6] px-4 py-3 text-[13px] text-[#7A5600]">
          La liasse e-bilan officielle (.xlsm) n’est disponible que pour le Système normal SYSCOHADA. Pour ce dossier
          ({bundle.dossier.referentiel === 'syscebnl' ? 'SYSCEBNL' : bundle.dossier.regime === 'smt' ? 'SMT' : 'Système allégé'}),
          les états ci-dessous restent calculés et exportables en PDF ; le modèle officiel correspondant n’est pas encore intégré.
        </div>
      )}

      {/* Status banner */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-[10px] border border-[#DCE3EA] bg-white px-4 py-3">
        <div className="flex items-center gap-2.5 text-[13.5px]">
          {etats.equilibreBilan ? (
            <>
              <CheckCircle2 className="w-4 h-4 text-[#0D7A68] shrink-0" />
              <span className="font-semibold text-[#0D7A68]">
                Bilan équilibré : Actif net ({formatMontant(etats.totalActifNet)}) = Passif ({formatMontant(etats.totalPassif)})
              </span>
            </>
          ) : (
            <>
              <ShieldAlert className="w-4 h-4 text-[#C21F29] shrink-0" />
              <span className="font-semibold text-[#C21F29]">
                Écart Actif / Passif : {formatMontant(etats.totalActifNet - etats.totalPassif)}
              </span>
            </>
          )}
        </div>
        <div className="text-[12.5px] text-[#4F6073]">
          Statut : <strong>{exercice.statut === 'clos' ? 'Définitif (exercice clos)' : 'Provisoire'}</strong>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-1.5 border-b border-[#DCE3EA] pb-2" role="tablist" aria-label="Sections des états financiers">
        {tabsList.map((item) => (
          <button
            key={item.id}
            type="button"
            role="tab"
            aria-selected={tab === item.id}
            onClick={() => setTab(item.id)}
            className={`px-3 py-1.5 rounded-lg text-[12.5px] font-semibold transition-colors whitespace-nowrap ${
              tab === item.id
                ? 'bg-[#0B4878] text-white'
                : 'bg-white border border-[#DCE3EA] text-[#4F6073] hover:text-[#0F2236]'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {(tab === 'bilan' || tab === 'resultat' || tab === 'tft') && (
        <div className="card-surface px-4 py-3 grid gap-x-6 gap-y-1 text-[12.5px] sm:grid-cols-2 xl:grid-cols-4">
          <div><span className="text-[#5A6C7F]">Dénomination sociale : </span><strong>{bundle.dossier.nom}</strong></div>
          <div><span className="text-[#5A6C7F]">Identifiant fiscal unique (IFU) : </span><strong className="font-mono-num">{bundle.dossier.nif || 'non renseigné'}</strong></div>
          <div><span className="text-[#5A6C7F]">Exercice clos le : </span><strong>{formatDateFr(exercice.fin)}</strong></div>
          <div><span className="text-[#5A6C7F]">Durée (en mois) : </span><strong>{Math.max(1, Math.round(((new Date(exercice.fin).getTime() - new Date(exercice.debut).getTime()) / 86400000 + 1) / 30.4375))}</strong></div>
        </div>
      )}

      {tab === 'bilan' && (
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
          {/* Actif */}
          <section className="card-surface overflow-hidden">
            <div className="px-4 py-3 bg-[#082B4F] text-white font-display font-bold text-[15px] flex items-center justify-between">
              <span>BILAN : ACTIF</span>
              <span className="font-mono-num text-[13px] text-[#42C6AE]">Net : {formatMontant(etats.totalActifNet)}</span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[520px] text-[12.5px]">
                <thead className="bg-[#EEF3F8] border-b border-[#DCE3EA] text-[10.5px] font-semibold uppercase tracking-wider text-[#5A6C7F]">
                  <tr>
                    <th scope="col" className="whitespace-nowrap text-left px-3 py-2.5 w-12">Réf</th>
                    <th scope="col" className="whitespace-nowrap text-left px-2 py-2.5">Actif</th>
                    <th scope="col" className="whitespace-nowrap text-center px-2 py-2.5">Note</th>
                    <th scope="col" className="whitespace-nowrap text-right px-2 py-2.5">Brut</th>
                    <th scope="col" className="whitespace-nowrap text-right px-2 py-2.5">Amort. / dépr.</th>
                    <th scope="col" className="whitespace-nowrap text-right px-2 py-2.5">Net N</th>
                    <th scope="col" className="whitespace-nowrap text-right px-3 py-2.5">Net N-1</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EEF3F8]">
                  {etats.bilanActif.map((p) => {
                    const rowClass = p.isTotal
                      ? 'bg-[#E2F6F2] font-bold text-[#082B4F]'
                      : p.isSubtotal
                      ? 'bg-[#EEF3F8] font-bold text-[#0F2236]'
                      : p.net === 0 && (p.brut ?? 0) === 0
                      ? 'text-[#7A8A9A]'
                      : 'text-[#0F2236]';
                    return (
                      <React.Fragment key={p.ref}>
                        {p.section && (
                          <tr className="bg-[#F4F7FA]">
                            <td colSpan={7} className="px-3 py-1.5 text-[11px] font-bold uppercase tracking-wider text-[#0B4878]">
                              {p.section}
                            </td>
                          </tr>
                        )}
                        <tr className={rowClass}>
                          <td className="px-3 py-2 font-mono-num font-bold">{p.ref}</td>
                          <td className="px-2 py-2">{p.libelle}</td>
                          <td className="px-2 py-2 text-center font-mono-num text-[#5A6C7F]">{NOTES_ACTIF[p.ref] ?? ''}</td>
                          <td className="px-2 py-2 num">{formatMontant(p.brut ?? 0)}</td>
                          <td className="px-2 py-2 num">{formatMontant(p.amortProv ?? 0)}</td>
                          <td className="px-2 py-2 num font-semibold">{formatMontant(p.net)}</td>
                          <td className="px-3 py-2 num">{formatMontant(p.netPrecedent ?? 0)}</td>
                        </tr>
                      </React.Fragment>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>

          {/* Passif */}
          <section className="card-surface overflow-hidden">
            <div className="px-4 py-3 bg-[#082B4F] text-white font-display font-bold text-[15px] flex items-center justify-between">
              <span>BILAN : PASSIF</span>
              <span className="font-mono-num text-[13px] text-[#42C6AE]">Total : {formatMontant(etats.totalPassif)}</span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[520px] text-[12.5px]">
                <thead className="bg-[#EEF3F8] border-b border-[#DCE3EA] text-[10.5px] font-semibold uppercase tracking-wider text-[#5A6C7F]">
                  <tr>
                    <th scope="col" className="whitespace-nowrap text-left px-3 py-2.5 w-12">Réf</th>
                    <th scope="col" className="whitespace-nowrap text-left px-2 py-2.5">Passif</th>
                    <th scope="col" className="whitespace-nowrap text-center px-2 py-2.5">Note</th>
                    <th scope="col" className="whitespace-nowrap text-right px-3 py-2.5">Net N</th>
                    <th scope="col" className="whitespace-nowrap text-right px-3 py-2.5">Net N-1</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EEF3F8]">
                  {etats.bilanPassif.map((p) => {
                    const rowClass = p.isTotal
                      ? 'bg-[#E2F6F2] font-bold text-[#082B4F]'
                      : p.isSubtotal
                      ? 'bg-[#EEF3F8] font-bold text-[#0F2236]'
                      : p.net === 0
                      ? 'text-[#7A8A9A]'
                      : 'text-[#0F2236]';
                    return (
                      <React.Fragment key={p.ref}>
                        {p.section && (
                          <tr className="bg-[#F4F7FA]">
                            <td colSpan={5} className="px-3 py-1.5 text-[11px] font-bold uppercase tracking-wider text-[#0B4878]">
                              {p.section}
                            </td>
                          </tr>
                        )}
                        <tr className={rowClass}>
                          <td className="px-3 py-2 font-mono-num font-bold">{p.ref}</td>
                          <td className="px-2 py-2">{p.libelle}</td>
                          <td className="px-2 py-2 text-center font-mono-num text-[#5A6C7F]">{NOTES_PASSIF[p.ref] ?? ''}</td>
                          <td className="px-3 py-2 num font-semibold">{formatMontant(p.net)}</td>
                          <td className="px-3 py-2 num">{formatMontant(p.netPrecedent ?? 0)}</td>
                        </tr>
                      </React.Fragment>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      )}

      {tab === 'resultat' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="text-[13.5px] font-semibold text-[#0F2236]">
              {bundle.dossier.referentiel === 'syscebnl' ? 'Excédent / Déficit net :' : 'Résultat net :'}{' '}
              <span className={etats.resultatNet >= 0 ? 'text-[#0D7A68] font-mono-num' : 'text-[#C21F29] font-mono-num'}>
                {formatMontant(etats.resultatNet, true)} {bundle.dossier.deviseCode}
              </span>
            </div>
            <div className="inline-flex rounded-lg border border-[#DCE3EA] bg-white p-0.5">
              <button
                type="button"
                onClick={() => setResultatView('sig')}
                className={`px-3 py-1.5 rounded-md text-[12.5px] font-semibold ${
                  resultatView === 'sig' ? 'bg-[#0B4878] text-white' : 'text-[#4F6073]'
                }`}
              >
                Cascade SIG (XA–XI)
              </button>
              <button
                type="button"
                onClick={() => setResultatView('colonnes')}
                className={`px-3 py-1.5 rounded-md text-[12.5px] font-semibold ${
                  resultatView === 'colonnes' ? 'bg-[#0B4878] text-white' : 'text-[#4F6073]'
                }`}
              >
                Charges / Produits
              </button>
            </div>
          </div>

          {resultatView === 'sig' ? (
            <section className="card-surface overflow-hidden">
              <div className="px-4 py-3 bg-[#082B4F] text-white font-display font-bold text-[15px] flex items-center justify-between">
                <span>COMPTE DE RÉSULTAT PAR SOLDES INTERMÉDIAIRES DE GESTION</span>
                <span className="font-mono-num text-[13px] text-[#42C6AE]">XI : {formatMontant(etats.resultatNet)}</span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-[13px]">
                  <thead className="bg-[#EEF3F8] border-b border-[#DCE3EA] text-[11px] font-semibold uppercase tracking-wider text-[#5A6C7F]">
                    <tr>
                      <th scope="col" className="whitespace-nowrap text-left px-4 py-2.5 w-14">Réf</th>
                      <th scope="col" className="whitespace-nowrap text-left px-3 py-2.5">Libellé</th>
                      <th scope="col" className="whitespace-nowrap text-center px-2 py-2.5 w-12">Signe</th>
                      <th scope="col" className="whitespace-nowrap text-center px-2 py-2.5 w-14">Note</th>
                      <th scope="col" className="whitespace-nowrap text-right px-4 py-2.5">Exercice N</th>
                      <th scope="col" className="whitespace-nowrap text-right px-4 py-2.5">Exercice N-1</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EEF3F8]">
                    {etats.resultatSig.map((s) => (
                      <React.Fragment key={s.ref}>
                        {s.section && (
                          <tr className="bg-[#F4F7FA]">
                            <td colSpan={6} className="px-4 py-1.5 text-[11px] font-bold uppercase tracking-wider text-[#0B4878]">
                              {s.section}
                            </td>
                          </tr>
                        )}
                        <tr
                          className={
                            s.ref === 'XI'
                              ? 'bg-[#E2F6F2] font-bold text-[#082B4F]'
                              : s.isSubtotal
                              ? 'bg-[#EEF3F8] font-bold text-[#0B4878]'
                              : s.net === 0
                              ? 'text-[#7A8A9A]'
                              : 'text-[#0F2236]'
                          }
                        >
                          <td className="px-4 py-2 font-mono-num font-bold">{s.ref}</td>
                          <td className="px-3 py-2">{s.libelle}</td>
                          <td className="px-2 py-2 text-center font-mono-num">{s.signe ?? ''}</td>
                          <td className="px-2 py-2 text-center font-mono-num text-[#5A6C7F]">{NOTES_RESULTAT[s.ref] ?? ''}</td>
                          <td className="px-4 py-2 num font-semibold">{formatMontant(s.net)}</td>
                          <td className="px-4 py-2 num">{formatMontant(s.netPrecedent ?? 0)}</td>
                        </tr>
                      </React.Fragment>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          ) : (
            <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
              <section className="card-surface overflow-hidden">
                <div className="px-4 py-3 bg-[#082B4F] text-white font-display font-bold text-[15px] flex items-center justify-between">
                  <span>COMPTE DE RÉSULTAT : CHARGES</span>
                  <span className="font-mono-num text-[13px] text-[#F23436] bg-white px-2 py-0.5 rounded">
                    {formatMontant(etats.totalCharges)}
                  </span>
                </div>
                <table className="w-full min-w-[520px] text-[12.5px]">
                  <tbody className="divide-y divide-[#EEF3F8]">
                    {etats.resultatCharges.map((p) => (
                      <React.Fragment key={p.ref}>
                        {p.section && (
                          <tr className="bg-[#F4F7FA]">
                            <td colSpan={3} className="px-3 py-1.5 text-[11px] font-bold uppercase tracking-wider text-[#0B4878]">
                              {p.section}
                            </td>
                          </tr>
                        )}
                        <tr className={p.net === 0 ? 'text-[#7A8A9A]' : 'text-[#0F2236]'}>
                          <td className="px-3 py-2 font-mono-num font-bold w-12">{p.ref}</td>
                          <td className="px-2 py-2">{p.libelle}</td>
                          <td className="px-3 py-2 num font-semibold">{formatMontant(p.net)}</td>
                        </tr>
                      </React.Fragment>
                    ))}
                  </tbody>
                  <tfoot className="bg-[#EEF3F8] border-t border-[#C4CFDA] font-bold">
                    <tr>
                      <td colSpan={2} className="px-3 py-3">TOTAL CHARGES</td>
                      <td className="px-3 py-3 num">{formatMontant(etats.totalCharges)}</td>
                    </tr>
                  </tfoot>
                </table>
              </section>

              <section className="card-surface overflow-hidden">
                <div className="px-4 py-3 bg-[#082B4F] text-white font-display font-bold text-[15px] flex items-center justify-between">
                  <span>COMPTE DE RÉSULTAT : PRODUITS</span>
                  <span className="font-mono-num text-[13px] text-[#42C6AE]">
                    {formatMontant(etats.totalProduits)}
                  </span>
                </div>
                <table className="w-full min-w-[520px] text-[12.5px]">
                  <tbody className="divide-y divide-[#EEF3F8]">
                    {etats.resultatProduits.map((p) => (
                      <React.Fragment key={p.ref}>
                        {p.section && (
                          <tr className="bg-[#F4F7FA]">
                            <td colSpan={3} className="px-3 py-1.5 text-[11px] font-bold uppercase tracking-wider text-[#0B4878]">
                              {p.section}
                            </td>
                          </tr>
                        )}
                        <tr className={p.net === 0 ? 'text-[#7A8A9A]' : 'text-[#0F2236]'}>
                          <td className="px-3 py-2 font-mono-num font-bold w-12">{p.ref}</td>
                          <td className="px-2 py-2">{p.libelle}</td>
                          <td className="px-3 py-2 num font-semibold">{formatMontant(p.net)}</td>
                        </tr>
                      </React.Fragment>
                    ))}
                  </tbody>
                  <tfoot className="bg-[#EEF3F8] border-t border-[#C4CFDA] font-bold">
                    <tr>
                      <td colSpan={2} className="px-3 py-3">TOTAL PRODUITS · RÉSULTAT NET</td>
                      <td className="px-3 py-3 num text-[#0D7A68]">
                        {formatMontant(etats.totalProduits)} (Net : {formatMontant(etats.resultatNet)})
                      </td>
                    </tr>
                  </tfoot>
                </table>
              </section>
            </div>
          )}
        </div>
      )}

      {tab === 'tft' && (
        <section className="card-surface overflow-hidden">
          <div className="px-5 py-3.5 bg-[#082B4F] text-white font-display font-bold text-[15px] flex flex-wrap items-center justify-between gap-2">
            <span>TABLEAU DES FLUX DE TRÉSORERIE (ZA à ZH)</span>
            <span className="text-[12.5px] font-mono-num text-[#42C6AE]">
              Trésorerie réelle cl. 5 : {formatMontant(etats.flux.tresorerieReelleCloture)}
            </span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-[13px]">
              <thead className="bg-[#EEF3F8] border-b border-[#DCE3EA] text-[11px] font-semibold uppercase tracking-wider text-[#5A6C7F]">
                <tr>
                  <th scope="col" className="whitespace-nowrap text-left px-4 py-2.5 w-14">Réf</th>
                  <th scope="col" className="whitespace-nowrap text-left px-3 py-2.5">Rubrique</th>
                  <th scope="col" className="whitespace-nowrap text-right px-4 py-2.5">Exercice N</th>
                  <th scope="col" className="whitespace-nowrap text-right px-4 py-2.5">Exercice N-1</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EEF3F8]">
                {etats.tftLignes.map((t) => (
                  <React.Fragment key={t.ref}>
                    {t.section && (
                      <tr className="bg-[#F4F7FA]">
                        <td colSpan={4} className="px-4 py-1.5 text-[11px] font-bold uppercase tracking-wider text-[#0B4878]">
                          {t.section}
                        </td>
                      </tr>
                    )}
                    <tr
                      className={
                        t.isTotal
                          ? 'bg-[#E2F6F2] font-bold text-[#082B4F]'
                          : t.isSubtotal
                          ? 'bg-[#EEF3F8] font-bold text-[#0B4878]'
                          : t.net === 0
                          ? 'text-[#7A8A9A]'
                          : 'text-[#0F2236]'
                      }
                    >
                      <td className="px-4 py-2 font-mono-num font-bold">{t.ref}</td>
                      <td className="px-3 py-2">{t.libelle}</td>
                      <td className="px-4 py-2 num font-semibold">{formatMontant(t.net)}</td>
                      <td className="px-4 py-2 num text-[#5A6C7F]">{formatMontant(etatsPrec?.tftLignes.find((x) => x.ref === t.ref)?.net ?? 0)}</td>
                    </tr>
                  </React.Fragment>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {tab === 'syscebnl' && etats.syscebnl && (
        <div className="space-y-6">
          <div className="rounded-[10px] border border-[#DCE3EA] bg-white px-4 py-3 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-[13.5px]">
              {etats.syscebnl.controleEquilibre ? (
                <>
                  <CheckCircle2 className="w-4 h-4 text-[#0D7A68]" />
                  <span className="font-semibold text-[#0D7A68]">
                    Tableau Emplois-Ressources réconcilié : Encaisse nette GX ({formatMontant(etats.syscebnl.encaisseNette)}) = Disponible fin GY ({formatMontant(etats.syscebnl.fondsFin)})
                  </span>
                </>
              ) : (
                <>
                  <ShieldAlert className="w-4 h-4 text-[#C21F29]" />
                  <span className="font-semibold text-[#C21F29]">
                    Écart de réconciliation trésorerie : {formatMontant(etats.syscebnl.encaisseNette - etats.syscebnl.fondsFin)}
                  </span>
                </>
              )}
            </div>
            <span className="text-[12px] text-[#4F6073]">Selon l’application 21 du SYSCEBNL</span>
          </div>

          <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
            <section className="xl:col-span-7 card-surface overflow-hidden">
              <div className="px-4 py-3 bg-[#082B4F] text-white font-display font-bold text-[15px]">
                TABLEAU EMPLOIS-RESSOURCES (FA–GZ)
              </div>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[520px] text-[12.5px]">
                  <thead className="bg-[#EEF3F8] border-b border-[#DCE3EA] text-[10.5px] font-semibold uppercase tracking-wider text-[#5A6C7F]">
                    <tr>
                      <th scope="col" className="whitespace-nowrap text-left px-3 py-2.5 w-12">Réf</th>
                      <th scope="col" className="whitespace-nowrap text-left px-2 py-2.5">Libellé</th>
                      <th scope="col" className="whitespace-nowrap text-right px-4 py-2.5">Montant N</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EEF3F8]">
                    {etats.syscebnl.emploisRessources.map((l) => (
                      <React.Fragment key={l.ref}>
                        {l.section && (
                          <tr className="bg-[#F4F7FA]">
                            <td colSpan={3} className="px-3 py-1.5 text-[11px] font-bold uppercase tracking-wider text-[#0B4878]">
                              {l.section}
                            </td>
                          </tr>
                        )}
                        <tr
                          className={
                            l.isTotal
                              ? 'bg-[#E2F6F2] font-bold text-[#082B4F]'
                              : l.isSubtotal
                              ? 'bg-[#EEF3F8] font-bold text-[#0B4878]'
                              : l.net === 0
                              ? 'text-[#7A8A9A]'
                              : 'text-[#0F2236]'
                          }
                        >
                          <td className="px-3 py-2 font-mono-num font-bold">{l.ref}</td>
                          <td className="px-2 py-2">{l.libelle}</td>
                          <td className="px-4 py-2 num font-semibold">{formatMontant(l.net)}</td>
                        </tr>
                      </React.Fragment>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>

            <div className="xl:col-span-5 space-y-5">
              {/* Classe 9 Contributions volontaires en nature */}
              <section className="card-surface overflow-hidden">
                <div className="px-4 py-3 bg-[#0B4878] text-white font-display font-bold text-[14.5px] flex items-center justify-between">
                  <span>CLASSE 9 : CONTRIBUTIONS VOLONTAIRES EN NATURE</span>
                  <span className="text-[11px] uppercase tracking-wider text-[#42C6AE]">Hors bilan</span>
                </div>
                <div className="p-4 space-y-4 text-[13px]">
                  <p className="text-[12px] text-[#4F6073]">
                    Les comptes 90 (emplois des contributions) et 91 (ressources en nature : bénévolat, mises à disposition) sont suivis au pied du compte de résultat sans impacter l&apos;actif ni le passif.
                  </p>
                  <div className="grid grid-cols-1 gap-3">
                    <div className="rounded-lg border border-[#DCE3EA] overflow-hidden">
                      <div className="px-3 py-2 bg-[#F4F7FA] font-bold text-[12px] text-[#0F2236] flex justify-between">
                        <span>Emplois des contributions (900–904)</span>
                        <span className="font-mono-num">{formatMontant(etats.syscebnl.contributionsVolontaires.totalEmplois)}</span>
                      </div>
                      {etats.syscebnl.contributionsVolontaires.emplois.length === 0 ? (
                        <div className="px-3 py-2.5 text-[12px] text-[#7A8A9A]">Aucune contribution enregistrée.</div>
                      ) : (
                        <div className="divide-y divide-[#EEF3F8]">
                          {etats.syscebnl.contributionsVolontaires.emplois.map((c) => (
                            <div key={c.numero} className="px-3 py-2 flex justify-between">
                              <span><strong className="font-mono-num text-[#0B4878]">{c.numero}</strong> {c.libelle}</span>
                              <span className="num font-semibold">{formatMontant(c.montant)}</span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>

                    <div className="rounded-lg border border-[#DCE3EA] overflow-hidden">
                      <div className="px-3 py-2 bg-[#F4F7FA] font-bold text-[12px] text-[#0F2236] flex justify-between">
                        <span>Ressources en nature (910–914)</span>
                        <span className="font-mono-num">{formatMontant(etats.syscebnl.contributionsVolontaires.totalRessources)}</span>
                      </div>
                      {etats.syscebnl.contributionsVolontaires.ressources.length === 0 ? (
                        <div className="px-3 py-2.5 text-[12px] text-[#7A8A9A]">Aucune ressource en nature enregistrée.</div>
                      ) : (
                        <div className="divide-y divide-[#EEF3F8]">
                          {etats.syscebnl.contributionsVolontaires.ressources.map((c) => (
                            <div key={c.numero} className="px-3 py-2 flex justify-between">
                              <span><strong className="font-mono-num text-[#0D7A68]">{c.numero}</strong> {c.libelle}</span>
                              <span className="num font-semibold">{formatMontant(c.montant)}</span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </section>

              {/* Fonds affectés et reportés */}
              <section className="card-surface overflow-hidden">
                <div className="px-4 py-3 bg-[#EEF3F8] border-b border-[#DCE3EA] font-display font-bold text-[14px] text-[#0F2236]">
                  Fonds affectés &amp; reportés (comptes 16 / 17)
                </div>
                <div className="divide-y divide-[#EEF3F8] text-[13px]">
                  {etats.syscebnl.fondsAffectesEtReportes.length === 0 ? (
                    <div className="p-4 text-[#7A8A9A] text-[12.5px]">Aucun solde sur les comptes 16–17.</div>
                  ) : (
                    etats.syscebnl.fondsAffectesEtReportes.map((f) => (
                      <div key={f.numero} className="px-4 py-2.5 flex justify-between gap-2">
                        <span><strong className="font-mono-num text-[#0B4878]">{f.numero}</strong> {f.libelle}</span>
                        <span className="num font-bold text-[#0F2236]">{formatMontant(f.montant)}</span>
                      </div>
                    ))
                  )}
                </div>
              </section>
            </div>
          </div>
        </div>
      )}

      {tab === 'notes' && (
        <div className="space-y-5">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            {/* Note 1 */}
            <section className="card-surface p-5 space-y-3">
              <h2 className="font-display text-[16px] font-bold text-[#0F2236]">
                Note 1 : Règles et méthodes comptables
              </h2>
              <div className="grid grid-cols-3 gap-2 text-[12.5px] bg-[#F4F7FA] p-3 rounded-lg">
                <div>
                  <span className="text-[#5A6C7F] block">Référentiel</span>
                  <strong className="text-[#0F2236]">{etats.notesAnnexes.note1Methodes.referentiel}</strong>
                </div>
                <div>
                  <span className="text-[#5A6C7F] block">Régime</span>
                  <strong className="text-[#0F2236]">{etats.notesAnnexes.note1Methodes.regime}</strong>
                </div>
                <div>
                  <span className="text-[#5A6C7F] block">Devise</span>
                  <strong className="text-[#0F2236]">{etats.notesAnnexes.note1Methodes.devise}</strong>
                </div>
              </div>
              <ul className="list-disc pl-5 space-y-1.5 text-[13px] text-[#4F6073]">
                {etats.notesAnnexes.note1Methodes.principes.map((p) => (
                  <li key={p}>{p}</li>
                ))}
              </ul>
            </section>

            {/* Note 3 */}
            <section className="card-surface p-5 space-y-3">
              <h2 className="font-display text-[16px] font-bold text-[#0F2236]">
                Note 3 : État des créances et des dettes
              </h2>
              <table className="w-full text-[13px]">
                <tbody className="divide-y divide-[#EEF3F8]">
                  <tr>
                    <td className="py-2 text-[#4F6073]">Créances clients (compte 41)</td>
                    <td className="py-2 num font-semibold">{formatMontant(etats.notesAnnexes.note3CreancesDettes.creancesClients)}</td>
                  </tr>
                  <tr>
                    <td className="py-2 text-[#4F6073]">Autres créances &amp; HAO (409, 42–48)</td>
                    <td className="py-2 num font-semibold">{formatMontant(etats.notesAnnexes.note3CreancesDettes.autresCreances)}</td>
                  </tr>
                  <tr>
                    <td className="py-2 text-[#4F6073]">Dettes fournisseurs (compte 40)</td>
                    <td className="py-2 num font-semibold">{formatMontant(etats.notesAnnexes.note3CreancesDettes.dettesFournisseurs)}</td>
                  </tr>
                  <tr>
                    <td className="py-2 text-[#4F6073]">Dettes fiscales &amp; sociales (42–44)</td>
                    <td className="py-2 num font-semibold">{formatMontant(etats.notesAnnexes.note3CreancesDettes.dettesFiscalesSociales)}</td>
                  </tr>
                  <tr>
                    <td className="py-2 text-[#4F6073]">Emprunts &amp; dettes financières (16–19)</td>
                    <td className="py-2 num font-semibold">{formatMontant(etats.notesAnnexes.note3CreancesDettes.empruntsDettesFinancieres)}</td>
                  </tr>
                </tbody>
              </table>
            </section>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            {/* Note 2 */}
            <section className="card-surface overflow-hidden">
              <div className="px-5 py-3 bg-[#EEF3F8] border-b border-[#DCE3EA] font-display font-bold text-[15px] text-[#0F2236]">
                Note 2 : Mouvements des immobilisations &amp; amortissements
              </div>
              <table className="w-full min-w-[520px] text-[12.5px]">
                <thead className="bg-[#F4F7FA] border-b border-[#DCE3EA] text-[10.5px] uppercase text-[#5A6C7F]">
                  <tr>
                    <th scope="col" className="whitespace-nowrap text-left px-4 py-2">Poste</th>
                    <th scope="col" className="whitespace-nowrap text-right px-3 py-2">Brut</th>
                    <th scope="col" className="whitespace-nowrap text-right px-3 py-2">Amort.</th>
                    <th scope="col" className="whitespace-nowrap text-right px-4 py-2">Net</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EEF3F8]">
                  {etats.notesAnnexes.note2Immobilisations.length === 0 ? (
                    <tr>
                      <td colSpan={4} className="px-4 py-4 text-center text-[#7A8A9A]">Aucune immobilisation comptabilisée.</td>
                    </tr>
                  ) : (
                    etats.notesAnnexes.note2Immobilisations.map((im) => (
                      <tr key={im.compteNumero}>
                        <td className="px-4 py-2"><strong className="font-mono-num text-[#0B4878]">{im.compteNumero}</strong> {im.libelle}</td>
                        <td className="px-3 py-2 num">{formatMontant(im.brut)}</td>
                        <td className="px-3 py-2 num">{formatMontant(im.amortissements)}</td>
                        <td className="px-4 py-2 num font-bold">{formatMontant(im.net)}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </section>

            {/* Note 4 & Note 5 */}
            <div className="space-y-5">
              <section className="card-surface p-5 space-y-3">
                <h2 className="font-display text-[16px] font-bold text-[#0F2236]">
                  Note 4 : Trésorerie détaillée (classe 5)
                </h2>
                <div className="divide-y divide-[#EEF3F8] text-[13px]">
                  {etats.notesAnnexes.note4Tresorerie.map((tr) => (
                    <div key={tr.numero} className="py-2 flex justify-between">
                      <span><strong className="font-mono-num text-[#0B4878]">{tr.numero}</strong> {tr.libelle}</span>
                      <span className="num font-bold text-[#0D7A68]">{formatMontant(tr.solde)}</span>
                    </div>
                  ))}
                </div>
              </section>

              {etats.notesAnnexes.note5HaoCessions.length > 0 && (
                <section className="card-surface p-5 space-y-2">
                  <h2 className="font-display text-[16px] font-bold text-[#0F2236]">
                    Note 5 : Cessions d&apos;immobilisations (HAO)
                  </h2>
                  <div className="divide-y divide-[#EEF3F8] text-[13px]">
                    {etats.notesAnnexes.note5HaoCessions.map((c, idx) => (
                      <div key={idx} className="py-2 flex justify-between gap-2">
                        <span>{c.designation} ({formatDateFr(c.dateCession)})</span>
                        <span className="num">Orig. {formatMontant(c.valeurOrigine)} · Cession {formatMontant(c.prixCession)}</span>
                      </div>
                    ))}
                  </div>
                </section>
              )}
            </div>
          </div>

          <p className="text-[12px] text-[#5A6C7F] italic">
            Ces états et notes sont à faire revoir par un professionnel comptable habilité avant toute remise.
          </p>
        </div>
      )}

      {tab === 'tva' && (
        <div className="space-y-5">
          <div className="card-surface p-4 flex flex-wrap items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-3 text-[13px]">
              <label htmlFor="tva-deb" className="font-semibold text-[#4F6073]">Période du</label>
              <input
                id="tva-deb"
                type="date"
                value={tvaDebut}
                onChange={(e) => setTvaDebut(e.target.value)}
                className="h-9 px-2.5 rounded-lg border border-[#C4CFDA] text-[13px]"
              />
              <label htmlFor="tva-fin" className="font-semibold text-[#4F6073]">au</label>
              <input
                id="tva-fin"
                type="date"
                value={tvaFin}
                onChange={(e) => setTvaFin(e.target.value)}
                className="h-9 px-2.5 rounded-lg border border-[#C4CFDA] text-[13px]"
              />
            </div>
            <button
              type="button"
              disabled={tvaBusy || exercice.statut === 'clos'}
              onClick={handleLiquiderTva}
              className="inline-flex items-center gap-2 h-9 px-4 rounded-lg bg-[#0D7A68] hover:bg-[#096153] disabled:opacity-50 text-white text-[13px] font-semibold"
            >
              <Calculator className="w-4 h-4" />
              Passer l&apos;OD de liquidation TVA
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="card-surface p-4">
              <div className="text-[11.5px] font-semibold uppercase tracking-wider text-[#5A6C7F]">TVA collectée (443*)</div>
              <div className="font-mono-num text-[22px] font-extrabold text-[#0B4878] mt-1">
                {formatMontant(declTva.tvaCollectee)}
              </div>
              <div className="text-[12px] text-[#4F6073] mt-0.5">CA estimé (70*) : {formatMontant(declTva.chiffreAffairesEstime)}</div>
            </div>
            <div className="card-surface p-4">
              <div className="text-[11.5px] font-semibold uppercase tracking-wider text-[#5A6C7F]">TVA déductible (445*)</div>
              <div className="font-mono-num text-[22px] font-extrabold text-[#0F2236] mt-1">
                {formatMontant(declTva.tvaDeductible)}
              </div>
              <div className="text-[12px] text-[#4F6073] mt-0.5">Crédit antérieur (4449) : {formatMontant(declTva.creditAnterieur)}</div>
            </div>
            <div className="card-surface p-4">
              <div className="text-[11.5px] font-semibold uppercase tracking-wider text-[#5A6C7F]">TVA à payer (4441)</div>
              <div className="font-mono-num text-[22px] font-extrabold text-[#C21F29] mt-1">
                {formatMontant(declTva.tvaAPayer)}
              </div>
              <div className="text-[12px] text-[#4F6073] mt-0.5">Collectée moins déductible moins crédit</div>
            </div>
            <div className="card-surface p-4">
              <div className="text-[11.5px] font-semibold uppercase tracking-wider text-[#5A6C7F]">Crédit de TVA à reporter (4449)</div>
              <div className="font-mono-num text-[22px] font-extrabold text-[#0D7A68] mt-1">
                {formatMontant(declTva.creditAReporter)}
              </div>
              <div className="text-[12px] text-[#4F6073] mt-0.5">{bundle.dossier.deviseCode}</div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <section className="card-surface overflow-hidden">
              <div className="px-4 py-3 bg-[#EEF3F8] border-b border-[#DCE3EA] font-display font-bold text-[14.5px] text-[#0F2236]">
                Détail TVA collectée (comptes 443*)
              </div>
              <table className="w-full text-[13px]">
                <tbody className="divide-y divide-[#EEF3F8]">
                  {declTva.detailsCollectee.length === 0 ? (
                    <tr><td className="px-4 py-4 text-center text-[#7A8A9A]">Aucun mouvement sur les comptes 443.</td></tr>
                  ) : (
                    declTva.detailsCollectee.map((c) => (
                      <tr key={c.compteId}>
                        <td className="px-4 py-2 font-mono-num font-bold text-[#0B4878]">{c.numero}</td>
                        <td className="px-2 py-2">{c.libelle}</td>
                        <td className="px-4 py-2 num font-semibold">{formatMontant(c.montant)}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </section>

            <section className="card-surface overflow-hidden">
              <div className="px-4 py-3 bg-[#EEF3F8] border-b border-[#DCE3EA] font-display font-bold text-[14.5px] text-[#0F2236]">
                Détail TVA déductible (comptes 445*)
              </div>
              <table className="w-full text-[13px]">
                <tbody className="divide-y divide-[#EEF3F8]">
                  {declTva.detailsDeductible.length === 0 ? (
                    <tr><td className="px-4 py-4 text-center text-[#7A8A9A]">Aucun mouvement sur les comptes 445.</td></tr>
                  ) : (
                    declTva.detailsDeductible.map((c) => (
                      <tr key={c.compteId}>
                        <td className="px-4 py-2 font-mono-num font-bold text-[#0B4878]">{c.numero}</td>
                        <td className="px-2 py-2">{c.libelle}</td>
                        <td className="px-4 py-2 num font-semibold">{formatMontant(c.montant)}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </section>
          </div>
        </div>
      )}

      {tab === 'editions' && (
        <section className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {[
            {
              title: 'Version e-bilan (.xlsm)',
              desc: 'Identification, bilan, compte de résultat, soldes de gestion, flux et contrôles dans un seul classeur.',
              href: '',
              btn: 'Télécharger l’e-bilan',
              ebilan: true,
            },
            {
              title: 'Fichier des écritures comptables (FEC)',
              desc: '18 colonnes séparées par des tabulations, en UTF-8.',
              href: `/api/dossiers/${bundle.dossier.id}/export/fec?exerciceId=${exercice.id}`,
              btn: 'Télécharger le FEC (.txt)',
            },
            {
              title: 'États financiers (PDF)',
              desc: 'Bilan, compte de résultat, flux de trésorerie, SYSCEBNL et notes annexes.',
              href: `/api/dossiers/${bundle.dossier.id}/export/etats?exerciceId=${exercice.id}&format=pdf`,
              btn: 'Télécharger le PDF',
            },
            {
              title: 'Balance générale (PDF)',
              desc: 'Comptes mouvementés sur la période.',
              href: `/api/dossiers/${bundle.dossier.id}/export/balance?exerciceId=${exercice.id}&format=pdf`,
              btn: 'Balance PDF',
            },
            {
              title: 'Balance à 2 chiffres (PDF)',
              desc: 'Comptes regroupés à 2 chiffres.',
              href: `/api/dossiers/${bundle.dossier.id}/export/principaux?exerciceId=${exercice.id}&format=pdf`,
              btn: 'Principaux PDF',
            },
            {
              title: 'Journal des écritures (PDF)',
              desc: 'Toutes les pièces de l’exercice.',
              href: `/api/dossiers/${bundle.dossier.id}/export/ecritures?exerciceId=${exercice.id}&format=pdf`,
              btn: 'Journal PDF',
            },
            {
              title: 'Export Hypersoft (.csv)',
              desc: 'Écritures en colonnes de type Hypersoft, à valider dans votre outil.',
              href: `/api/dossiers/${bundle.dossier.id}/export/hypersoft?exerciceId=${exercice.id}`,
              btn: 'Exporter (.csv)',
            },
            {
              title: 'Export Perfecto (.csv)',
              desc: 'Écritures en colonnes de type Perfecto, à valider dans votre outil.',
              href: `/api/dossiers/${bundle.dossier.id}/export/perfecto?exerciceId=${exercice.id}`,
              btn: 'Exporter (.csv)',
            },
            {
              title: 'Export Sage 100 (.txt)',
              desc: 'Écritures en colonnes de type Sage 100, à valider dans votre outil.',
              href: `/api/dossiers/${bundle.dossier.id}/export/sage?exerciceId=${exercice.id}`,
              btn: 'Exporter (.txt)',
            },
          ].map((card) => (
            <div key={card.title} className="card-surface p-5 flex flex-col justify-between gap-4">
              <div>
                <h3 className="font-display font-bold text-[15.5px] text-[#0F2236]">{card.title}</h3>
                <p className="text-[13px] text-[#4F6073] mt-1">{card.desc}</p>
              </div>
              <button
                type="button"
                onClick={() =>
                  ('ebilan' in card && card.ebilan ? api.downloadFile(`/api/dossiers/${bundle.dossier.id}/export/ebilan?exerciceId=${exercice.id}`, 'e-bilan.xlsm') : api.downloadFile(card.href, 'export-compta'))
                    .catch((err) => onNotify(err instanceof Error ? err.message : 'Export impossible', 'error'))
                }
                className="inline-flex items-center justify-center gap-2 h-9 px-4 rounded-lg bg-[#0B4878] hover:bg-[#083A63] text-white text-[13px] font-semibold"
              >
                <FileDown className="w-4 h-4" />
                {card.btn}
              </button>
            </div>
          ))}
        </section>
      )}
    </div>
  );
}
