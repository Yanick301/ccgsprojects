import React, { useMemo, useState } from 'react';
import { FloatField } from '../components/glass/GlassKit';
import { FileDown } from 'lucide-react';
import { api, type DossierBundle } from '../api';
import { AccountSelect } from '../components/AccountSelect';
import {
  calculerBalance,
  calculerBalanceAgee,
  calculerBalancePrincipaux,
  calculerGrandLivre,
  formatDateFr,
  formatMontant,
} from '../lib/accounting';
import type { Exercice } from '../lib/types';

interface BalanceGrandLivrePageProps {
  mode: 'balance' | 'grand-livre';
  bundle: DossierBundle;
  exercice: Exercice;
  onOpenEcriture: (ecritureId: string) => void;
}

export function BalanceGrandLivrePage({
  mode,
  bundle,
  exercice,
  onOpenEcriture,
}: BalanceGrandLivrePageProps) {
  const [balanceView, setBalanceView] = useState<'generale' | 'principaux' | 'agee'>('generale');
  const [inclureBrouillons, setInclureBrouillons] = useState(false);
  const [dateDebut, setDateDebut] = useState(exercice.debut);
  const [dateFin, setDateFin] = useState(exercice.fin);

  const balance = useMemo(
    () =>
      calculerBalance(bundle.comptes, bundle.ecritures, bundle.lignes, exercice.id, {
        inclureBrouillons,
        dateDebut,
        dateFin,
        journaux: bundle.journaux,
      }),
    [bundle.comptes, bundle.ecritures, bundle.journaux, bundle.lignes, dateDebut, dateFin, exercice.id, inclureBrouillons]
  );

  const principaux = useMemo(() => calculerBalancePrincipaux(balance), [balance]);
  const balanceAgee = useMemo(
    () => calculerBalanceAgee(bundle.comptes, bundle.ecritures, bundle.lignes, exercice.id, dateFin),
    [bundle.comptes, bundle.ecritures, bundle.lignes, dateFin, exercice.id]
  );

  const [selectedCompteId, setSelectedCompteId] = useState<string>(() => balance[0]?.compteId ?? bundle.comptes[0]?.id ?? '');
  const [regroupement, setRegroupement] = useState<'exact' | '2' | '3' | '4'>('exact');
  const [prefixeLibre, setPrefixeLibre] = useState('');
  const [filterJournalId, setFilterJournalId] = useState<string>('');
  const [inclureANouveaux, setInclureANouveaux] = useState(true);
  const [mixte, setMixte] = useState(false);

  const activeCompteId = selectedCompteId || balance[0]?.compteId || bundle.comptes[0]?.id || '';
  const activeCompte = useMemo(
    () => bundle.comptes.find((c) => c.id === activeCompteId) ?? null,
    [activeCompteId, bundle.comptes]
  );

  const effectivePrefix = useMemo(() => {
    const libre = prefixeLibre.trim();
    if (libre) return libre;
    if (regroupement === 'exact' || !activeCompte) return undefined;
    return activeCompte.numero.slice(0, Number(regroupement));
  }, [activeCompte, prefixeLibre, regroupement]);

  const mouvements = useMemo(
    () =>
      activeCompteId || effectivePrefix
        ? calculerGrandLivre(activeCompteId, bundle.ecritures, bundle.lignes, bundle.journaux, exercice.id, {
            inclureBrouillons,
            inclureANouveaux,
            journalId: filterJournalId || undefined,
            prefixeCompte: effectivePrefix,
            comptes: bundle.comptes,
            dateDebut,
            dateFin,
            sections: mixte ? bundle.sections : undefined,
            ventilations: mixte ? bundle.ventilations : undefined,
          })
        : [],
    [
      activeCompteId,
      bundle.comptes,
      bundle.ecritures,
      bundle.journaux,
      bundle.lignes,
      bundle.sections,
      bundle.ventilations,
      dateDebut,
      dateFin,
      effectivePrefix,
      exercice.id,
      filterJournalId,
      inclureANouveaux,
      inclureBrouillons,
      mixte,
    ]
  );

  const totauxBalance = useMemo(
    () =>
      balance.reduce(
        (acc, b) => ({
          ouvD: acc.ouvD + b.ouvertureDebit,
          ouvC: acc.ouvC + b.ouvertureCredit,
          mvtD: acc.mvtD + b.mouvementDebit,
          mvtC: acc.mvtC + b.mouvementCredit,
          solD: acc.solD + b.soldeDebiteur,
          solC: acc.solC + b.soldeCrediteur,
        }),
        { ouvD: 0, ouvC: 0, mvtD: 0, mvtC: 0, solD: 0, solC: 0 }
      ),
    [balance]
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <div className="text-[12px] font-semibold tracking-wider uppercase text-[#0D7A68] mb-1">
            {mode === 'balance' ? 'Balance' : 'Grand-livre'}
          </div>
          <h1 className="font-display text-[clamp(2rem,4vw,3rem)] leading-[1.05] tracking-tight font-extrabold text-[var(--color-text)]">
            {mode === 'balance' ? 'Balance' : 'Grand-livre'}
          </h1>
          </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() =>
              api.downloadFile(
                `/api/dossiers/${bundle.dossier.id}/export/${
                  mode === 'balance' ? (balanceView === 'principaux' ? 'principaux' : 'balance') : 'grand-livre'
                }?exerciceId=${exercice.id}&compteId=${activeCompteId}&format=csv`,
                `${mode}.csv`
              ).catch(() => {})
            }
            className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-lg border border-[#C4CFDA] bg-white hover:bg-[#F4F7FA] text-[13px] font-semibold text-[#0F2236] whitespace-nowrap shrink-0"
          >
            <FileDown className="w-4 h-4" />
            Exporter en CSV
          </button>
          <button
            type="button"
            onClick={() =>
              api.downloadFile(
                `/api/dossiers/${bundle.dossier.id}/export/${
                  mode === 'balance' ? (balanceView === 'principaux' ? 'principaux' : 'balance') : 'grand-livre'
                }?exerciceId=${exercice.id}&compteId=${activeCompteId}&format=pdf`,
                `${mode}.pdf`
              ).catch(() => {})
            }
            className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-lg bg-[#0B4878] hover:bg-[#083A63] text-white text-[13px] font-semibold whitespace-nowrap shrink-0"
          >
            <FileDown className="w-4 h-4" />
            Exporter en PDF
          </button>
        </div>
      </div>

      {/* Filters bar */}
      <div className="card-surface p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-3">
            {mode === 'balance' ? (
              <div className="inline-flex flex-wrap rounded-lg border border-[#DCE3EA] bg-[#F4F7FA] p-0.5" role="tablist" aria-label="Modes d'affichage de la balance">
                <button
                  type="button"
                  role="tab"
                  aria-selected={balanceView === 'generale'}
                  onClick={() => setBalanceView('generale')}
                  className={`px-3 py-1.5 rounded-md text-[13px] font-semibold transition-colors ${
                    balanceView === 'generale' ? 'bg-white text-[#0F2236] shadow-xs' : 'text-[#4F6073]'
                  }`}
                >
                  Balance générale
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={balanceView === 'principaux'}
                  onClick={() => setBalanceView('principaux')}
                  className={`px-3 py-1.5 rounded-md text-[13px] font-semibold transition-colors ${
                    balanceView === 'principaux' ? 'bg-white text-[#0F2236] shadow-xs' : 'text-[#4F6073]'
                  }`}
                >
                  Comptes à 2 chiffres
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={balanceView === 'agee'}
                  onClick={() => setBalanceView('agee')}
                  className={`px-3 py-1.5 rounded-md text-[13px] font-semibold transition-colors ${
                    balanceView === 'agee' ? 'bg-white text-[#0F2236] shadow-xs' : 'text-[#4F6073]'
                  }`}
                >
                  Balance âgée
                </button>
              </div>
            ) : (
              <div className="flex flex-wrap items-center gap-2.5">
                <div className="min-w-[270px]">
                  <AccountSelect
                    comptes={bundle.comptes}
                    value={activeCompteId}
                    onChange={(id) => {
                      setSelectedCompteId(id);
                      setPrefixeLibre('');
                    }}
                    ariaLabel="Sélectionner un compte pour le grand-livre"
                  />
                </div>
                <select
                  aria-label="Niveau de regroupement des comptes"
                  value={regroupement}
                  onChange={(e) => setRegroupement(e.target.value as typeof regroupement)}
                  className="h-9 px-2.5 rounded-lg border border-[#C4CFDA] bg-white text-[13px]"
                >
                  <option value="exact">Compte exact</option>
                  <option value="2">Grouper à 2 chiffres</option>
                  <option value="3">Grouper à 3 chiffres</option>
                  <option value="4">Grouper à 4 chiffres</option>
                </select>
                <FloatField label="Préfixe de compte"><input
                  type="text"
                  value={prefixeLibre}
                  onChange={(e) => setPrefixeLibre(e.target.value.replace(/\D/g, ''))}
                  placeholder=" "
                  aria-label="Filtrer par racine de compte"
                  className="h-9 px-2.5 rounded-lg border border-[#C4CFDA] text-[13px] w-36 font-mono-num"
                /></FloatField>
              </div>
            )}

            <div className="flex items-center gap-2 text-[13px]">
              <label htmlFor="flt-deb" className="text-[#5A6C7F]">Du</label>
              <input
                id="flt-deb"
                type="date"
                value={dateDebut}
                onChange={(e) => setDateDebut(e.target.value)}
                className="h-9 px-2.5 rounded-lg border border-[#C4CFDA] text-[13px]"
              />
              <label htmlFor="flt-fin" className="text-[#5A6C7F]">au</label>
              <input
                id="flt-fin"
                type="date"
                value={dateFin}
                onChange={(e) => setDateFin(e.target.value)}
                className="h-9 px-2.5 rounded-lg border border-[#C4CFDA] text-[13px]"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-4">
            {mode === 'grand-livre' && (
              <>
                <select
                  aria-label="Filtrer selon le journal"
                  value={filterJournalId}
                  onChange={(e) => setFilterJournalId(e.target.value)}
                  className="h-9 px-2.5 rounded-lg border border-[#C4CFDA] bg-white text-[13px]"
                >
                  <option value="">Tous les journaux</option>
                  {bundle.journaux.map((j) => (
                    <option key={j.id} value={j.id}>
                      {j.code} · {j.libelle}
                    </option>
                  ))}
                </select>
                <label className="inline-flex items-center gap-2 text-[13px] text-[#0F2236] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={inclureANouveaux}
                    onChange={(e) => setInclureANouveaux(e.target.checked)}
                    className="w-4 h-4 accent-[#0B4878]"
                  />
                  À-nouveaux
                </label>
                <label className="inline-flex items-center gap-2 text-[13px] text-[#0F2236] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={mixte}
                    onChange={(e) => setMixte(e.target.checked)}
                    className="w-4 h-4 accent-[#0B4878]"
                  />
                  Avec l’analytique
                </label>
              </>
            )}
            <label className="inline-flex items-center gap-2 text-[13px] text-[#0F2236] cursor-pointer">
              <input
                type="checkbox"
                checked={inclureBrouillons}
                onChange={(e) => setInclureBrouillons(e.target.checked)}
                className="w-4 h-4 accent-[#0B4878]"
              />
              Inclure les brouillons
            </label>
          </div>
        </div>
      </div>

      {/* Table */}
      {mode === 'balance' && balanceView === 'generale' && (
        <section className="card-surface overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-[13px]">
              <thead className="bg-[#EEF3F8] border-b border-[#DCE3EA] text-[11px] font-semibold uppercase tracking-wider text-[#5A6C7F]">
                <tr>
                  <th scope="col" className="text-left px-4 py-3">Compte</th>
                  <th scope="col" className="text-left px-3 py-3">Intitulé</th>
                  <th scope="col" className="text-right px-3 py-3">Ouv. Débit</th>
                  <th scope="col" className="text-right px-3 py-3">Ouv. Crédit</th>
                  <th scope="col" className="text-right px-3 py-3">Mvt Débit</th>
                  <th scope="col" className="text-right px-3 py-3">Mvt Crédit</th>
                  <th scope="col" className="text-right px-3 py-3">Solde Débiteur</th>
                  <th scope="col" className="text-right px-4 py-3">Solde Créditeur</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EEF3F8]">
                {balance.map((b) => (
                  <tr key={b.compteId} className="hover:bg-[#F4F7FA]">
                    <td className="px-4 py-2.5 font-mono-num font-bold text-[#0B4878]">{b.numero}</td>
                    <td className="px-3 py-2.5 text-[#0F2236]">{b.libelle}</td>
                    <td className="px-3 py-2.5 num text-[#4F6073]">{formatMontant(b.ouvertureDebit)}</td>
                    <td className="px-3 py-2.5 num text-[#4F6073]">{formatMontant(b.ouvertureCredit)}</td>
                    <td className="px-3 py-2.5 num">{formatMontant(b.mouvementDebit)}</td>
                    <td className="px-3 py-2.5 num">{formatMontant(b.mouvementCredit)}</td>
                    <td className="px-3 py-2.5 num font-semibold text-[#0F2236]">
                      {b.soldeDebiteur > 0 ? formatMontant(b.soldeDebiteur) : '—'}
                    </td>
                    <td className="px-4 py-2.5 num font-semibold text-[#0D7A68]">
                      {b.soldeCrediteur > 0 ? formatMontant(b.soldeCrediteur) : '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot className="bg-[#EEF3F8] border-t border-[#C4CFDA] font-bold text-[#0F2236]">
                <tr>
                  <td colSpan={2} className="px-4 py-3">TOTAUX</td>
                  <td className="px-3 py-3 num">{formatMontant(totauxBalance.ouvD)}</td>
                  <td className="px-3 py-3 num">{formatMontant(totauxBalance.ouvC)}</td>
                  <td className="px-3 py-3 num">{formatMontant(totauxBalance.mvtD)}</td>
                  <td className="px-3 py-3 num">{formatMontant(totauxBalance.mvtC)}</td>
                  <td className="px-3 py-3 num">{formatMontant(totauxBalance.solD)}</td>
                  <td className="px-4 py-3 num">{formatMontant(totauxBalance.solC)}</td>
                </tr>
              </tfoot>
            </table>
          </div>
        </section>
      )}

      {mode === 'balance' && balanceView === 'principaux' && (
        <section className="card-surface overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-[13.5px]">
              <thead className="bg-[#EEF3F8] border-b border-[#DCE3EA] text-[11px] font-semibold uppercase tracking-wider text-[#5A6C7F]">
                <tr>
                  <th scope="col" className="text-left px-4 py-3">Racine</th>
                  <th scope="col" className="text-left px-3 py-3">Comptes mouvementés</th>
                  <th scope="col" className="text-right px-3 py-3">Total Débit</th>
                  <th scope="col" className="text-right px-3 py-3">Total Crédit</th>
                  <th scope="col" className="text-right px-3 py-3">Solde Débiteur</th>
                  <th scope="col" className="text-right px-4 py-3">Solde Créditeur</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EEF3F8]">
                {principaux.map((p) => (
                  <tr key={p.racine} className="hover:bg-[#F4F7FA]">
                    <td className="px-4 py-3 font-mono-num font-bold text-[#0B4878]">{p.racine}</td>
                    <td className="px-3 py-3 text-[#4F6073]">{p.nbComptes} compte(s)</td>
                    <td className="px-3 py-3 num">{formatMontant(p.totalDebit)}</td>
                    <td className="px-3 py-3 num">{formatMontant(p.totalCredit)}</td>
                    <td className="px-3 py-3 num font-semibold">
                      {p.soldeDebiteur > 0 ? formatMontant(p.soldeDebiteur) : '—'}
                    </td>
                    <td className="px-4 py-3 num font-semibold text-[#0D7A68]">
                      {p.soldeCrediteur > 0 ? formatMontant(p.soldeCrediteur) : '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {mode === 'balance' && balanceView === 'agee' && (
        <div className="space-y-5">
          <div className="rounded-[10px] border border-[#DCE3EA] bg-white px-4 py-2.5 text-[13px] text-[#4F6073]">
            Créances et dettes non lettrées au{' '}
            <strong className="text-[#0F2236]">{formatDateFr(balanceAgee.dateReference)}</strong> (date d&apos;échéance, ou date de la pièce à défaut).
          </div>

          {[
            {
              title: 'Créances clients (comptes 41 non lettrés)',
              rows: balanceAgee.clients,
              totaux: balanceAgee.totauxClients,
              empty: 'Aucune créance client non lettrée en cours.',
            },
            {
              title: 'Dettes fournisseurs (comptes 40 non lettrés)',
              rows: balanceAgee.fournisseurs,
              totaux: balanceAgee.totauxFournisseurs,
              empty: 'Aucune dette fournisseur non lettrée en cours.',
            },
          ].map((blk) => (
            <section key={blk.title} className="card-surface overflow-hidden">
              <div className="px-4 py-3 bg-[#082B4F] text-white font-display font-bold text-[14.5px] flex items-center justify-between">
                <span>{blk.title}</span>
                <span className="font-mono-num text-[13px] text-[#42C6AE]">Total : {formatMontant(blk.totaux.total)}</span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-[13px]">
                  <thead className="bg-[#EEF3F8] border-b border-[#DCE3EA] text-[11px] font-semibold uppercase tracking-wider text-[#5A6C7F]">
                    <tr>
                      <th scope="col" className="text-left px-4 py-2.5">Tiers</th>
                      <th scope="col" className="text-left px-3 py-2.5">Compte</th>
                      <th scope="col" className="text-right px-3 py-2.5">Non échu</th>
                      <th scope="col" className="text-right px-3 py-2.5">0–30 j</th>
                      <th scope="col" className="text-right px-3 py-2.5">31–60 j</th>
                      <th scope="col" className="text-right px-3 py-2.5">61–90 j</th>
                      <th scope="col" className="text-right px-3 py-2.5">&gt; 90 j</th>
                      <th scope="col" className="text-right px-4 py-2.5">Total</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EEF3F8]">
                    {blk.rows.length === 0 ? (
                      <tr>
                        <td colSpan={8} className="px-4 py-6 text-center text-[#5A6C7F]">
                          {blk.empty}
                        </td>
                      </tr>
                    ) : (
                      blk.rows.map((r) => (
                        <tr key={`${r.compteNumero}-${r.tiersNom}`} className="hover:bg-[#F4F7FA]">
                          <td className="px-4 py-2.5 font-semibold text-[#0F2236]">{r.tiersNom}</td>
                          <td className="px-3 py-2.5 font-mono-num text-[#0B4878]">{r.compteNumero}</td>
                          <td className="px-3 py-2.5 num">{r.nonEchu > 0 ? formatMontant(r.nonEchu) : '—'}</td>
                          <td className="px-3 py-2.5 num">{r.j0_30 > 0 ? formatMontant(r.j0_30) : '—'}</td>
                          <td className="px-3 py-2.5 num">{r.j31_60 > 0 ? formatMontant(r.j31_60) : '—'}</td>
                          <td className="px-3 py-2.5 num">{r.j61_90 > 0 ? formatMontant(r.j61_90) : '—'}</td>
                          <td className="px-3 py-2.5 num font-semibold text-[#C21F29]">
                            {r.plus90 > 0 ? formatMontant(r.plus90) : '—'}
                          </td>
                          <td className="px-4 py-2.5 num font-bold text-[#0F2236]">{formatMontant(r.total)}</td>
                        </tr>
                      ))
                    )}
                  </tbody>
                  {blk.rows.length > 0 && (
                    <tfoot className="bg-[#EEF3F8] border-t border-[#C4CFDA] font-bold text-[#0F2236]">
                      <tr>
                        <td colSpan={2} className="px-4 py-2.5">TOTAUX</td>
                        <td className="px-3 py-2.5 num">{formatMontant(blk.totaux.nonEchu)}</td>
                        <td className="px-3 py-2.5 num">{formatMontant(blk.totaux.j0_30)}</td>
                        <td className="px-3 py-2.5 num">{formatMontant(blk.totaux.j31_60)}</td>
                        <td className="px-3 py-2.5 num">{formatMontant(blk.totaux.j61_90)}</td>
                        <td className="px-3 py-2.5 num text-[#C21F29]">{formatMontant(blk.totaux.plus90)}</td>
                        <td className="px-4 py-2.5 num">{formatMontant(blk.totaux.total)}</td>
                      </tr>
                    </tfoot>
                  )}
                </table>
              </div>
            </section>
          ))}
        </div>
      )}

      {mode === 'grand-livre' && (
        <section className="card-surface overflow-hidden">
          <div className="px-5 py-3.5 border-b border-[#DCE3EA] bg-[#F4F7FA] flex flex-wrap items-center justify-between gap-2">
            <div className="font-semibold text-[#0F2236]">
              {effectivePrefix
                ? `Comptes ${effectivePrefix}* (${regroupement !== 'exact' ? `${regroupement} chiffres` : 'préfixe libre'})`
                : activeCompte
                ? `${activeCompte.numero} · ${activeCompte.libelle}`
                : 'Aucun compte sélectionné'}
            </div>
            <div className="text-[12.5px] text-[#4F6073] tabular-nums">{mouvements.length} mouvement(s)</div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-[13px]">
              <thead className="bg-[#EEF3F8] border-b border-[#DCE3EA] text-[11px] font-semibold uppercase tracking-wider text-[#5A6C7F]">
                <tr>
                  <th scope="col" className="text-left px-4 py-3">Date</th>
                  <th scope="col" className="text-left px-3 py-3">Jnl / N°</th>
                  {effectivePrefix && <th scope="col" className="text-left px-3 py-3">Compte</th>}
                  <th scope="col" className="text-left px-3 py-3">Réf.</th>
                  <th scope="col" className="text-left px-3 py-3">Libellé</th>
                  <th scope="col" className="text-left px-3 py-3">Contrepartie</th>
                  {mixte && <th scope="col" className="text-left px-3 py-3">Sections analytiques</th>}
                  <th scope="col" className="text-left px-3 py-3">Let.</th>
                  <th scope="col" className="text-right px-3 py-3">Débit</th>
                  <th scope="col" className="text-right px-3 py-3">Crédit</th>
                  <th scope="col" className="text-right px-4 py-3">Solde cumulé</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EEF3F8]">
                {mouvements.length === 0 ? (
                  <tr>
                    <td colSpan={9 + (effectivePrefix ? 1 : 0) + (mixte ? 1 : 0)} className="px-4 py-8 text-center text-[#5A6C7F]">
                      Aucun mouvement avec ces filtres.
                    </td>
                  </tr>
                ) : (
                  mouvements.map((m) => (
                    <tr
                      key={m.ligneId}
                      onClick={() => onOpenEcriture(m.ecritureId)}
                      className="hover:bg-[#E6EFF7]/45 cursor-pointer"
                    >
                      <td className="px-4 py-2.5 tabular-nums">{formatDateFr(m.datePiece)}</td>
                      <td className="px-3 py-2.5 font-mono-num font-semibold text-[#0B4878]">
                        {m.journalCode} {m.numeroPiece ?? ''}
                      </td>
                      {effectivePrefix && (
                        <td className="px-3 py-2.5 font-mono-num text-[#0F2236]">
                          {m.compteNumero}
                        </td>
                      )}
                      <td className="px-3 py-2.5 text-[#4F6073]">{m.reference ?? '—'}</td>
                      <td className="px-3 py-2.5 font-medium text-[#0F2236]">
                        {m.libelleEcriture}
                        {m.libelleLigne && <span className="text-[#5A6C7F]"> · {m.libelleLigne}</span>}
                      </td>
                      <td className="px-3 py-2.5 font-mono-num text-[12px] text-[#4F6073]">
                        {m.contrepartie ?? '—'}
                      </td>
                      {mixte && (
                        <td className="px-3 py-2.5 text-[12px] text-[#0D7A68]">
                          {m.domaines?.join(', ') || '—'}
                        </td>
                      )}
                      <td className="px-3 py-2.5 font-mono-num text-[#0D7A68] font-semibold">
                        {m.lettrageCode ?? '—'}
                      </td>
                      <td className="px-3 py-2.5 num">{m.debit > 0 ? formatMontant(m.debit) : '—'}</td>
                      <td className="px-3 py-2.5 num">{m.credit > 0 ? formatMontant(m.credit) : '—'}</td>
                      <td className="px-4 py-2.5 num font-bold text-[#0F2236]">{formatMontant(m.soldeCumule)}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}
