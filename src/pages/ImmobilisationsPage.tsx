import React, { useEffect, useMemo, useState } from 'react';
import { Building2, Calculator, Plus, X } from 'lucide-react';
import { api, type DossierBundle } from '../api';
import { AccountSelect } from '../components/AccountSelect';
import { calculerTableauAmortissement, formatDateFr, formatMontant } from '../lib/accounting';
import type { Exercice, Immobilisation } from '../lib/types';

interface ImmobilisationsPageProps {
  bundle: DossierBundle;
  exercice: Exercice;
  onRefresh: () => Promise<void>;
  onNotify: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

export function ImmobilisationsPage({
  bundle,
  exercice,
  onRefresh,
  onNotify,
}: ImmobilisationsPageProps) {
  const [selectedImmoId, setSelectedImmoId] = useState<string>(bundle.immobilisations[0]?.id ?? '');
  const [designation, setDesignation] = useState('');
  const [categorie, setCategorie] = useState('Matériel informatique');
  const [dateAcq, setDateAcq] = useState(exercice.debut);
  const [valeur, setValeur] = useState('');
  const [duree, setDuree] = useState('5');
  const [mode, setMode] = useState<'lineaire' | 'degressif'>('lineaire');
  const [compteImmoId, setCompteImmoId] = useState(() => bundle.comptes.find((c) => c.numero === '244')?.id ?? '');

  // Disposal modal state
  const [cessionTarget, setCessionTarget] = useState<Immobilisation | null>(null);
  const [dateCession, setDateCession] = useState(exercice.fin);
  const [prixCession, setPrixCession] = useState('0');
  const [tauxTva, setTauxTva] = useState('18');
  const [compteReglementId, setCompteReglementId] = useState('');
  const [complementDotation, setComplementDotation] = useState('0');
  const [genererOd, setGenererOd] = useState(true);
  const [cessionBusy, setCessionBusy] = useState(false);

  useEffect(() => {
    setCompteImmoId(
      bundle.comptes.find((c) => c.numero === '244')?.id ??
        bundle.comptes.find((c) => c.numero.startsWith('2') && !c.numero.startsWith('28') && !c.numero.startsWith('29'))?.id ??
        ''
    );
    setCessionTarget(null);
    setDateAcq(exercice.debut);
  }, [bundle.dossier.id, bundle.comptes, exercice.debut]);

  const selectedImmo = useMemo(
    () => bundle.immobilisations.find((i) => i.id === selectedImmoId) ?? bundle.immobilisations[0] ?? null,
    [bundle.immobilisations, selectedImmoId]
  );

  const plan = useMemo(() => (selectedImmo ? calculerTableauAmortissement(selectedImmo) : []), [selectedImmo]);
  const compteMap = useMemo(() => new Map(bundle.comptes.map((c) => [c.id, c])), [bundle.comptes]);

  const comptesReglement = useMemo(
    () =>
      bundle.comptes.filter(
        (c) =>
          c.actif &&
          (c.numero.startsWith('485') || c.numero === '521' || c.numero === '571')
      ),
    [bundle.comptes]
  );

  const openCessionModal = (immo: Immobilisation) => {
    const defDate = exercice.fin;
    const year = Number(defDate.slice(0, 4));
    const immoPlan = calculerTableauAmortissement(immo);
    const rowAn = immoPlan.find((l) => l.annee === year);
    const months = Math.max(1, Math.min(12, Number(defDate.slice(5, 7)) || 12));
    const prorata = rowAn ? Math.round((rowAn.dotation * months) / 12) : 0;

    const defaultRegl =
      comptesReglement.find((c) => c.numero === '485') ??
      comptesReglement.find((c) => c.numero.startsWith('485')) ??
      comptesReglement.find((c) => c.numero === '521') ??
      comptesReglement[0];

    setCessionTarget(immo);
    setDateCession(defDate);
    setPrixCession('0');
    setTauxTva(bundle.dossier.referentiel === 'syscebnl' ? '0' : '18');
    setCompteReglementId(defaultRegl?.id ?? '');
    setComplementDotation(String(prorata));
    setGenererOd(true);
  };

  const cessionApercu = useMemo(() => {
    if (!cessionTarget) return null;
    const p = calculerTableauAmortissement(cessionTarget);
    const yr = Number(dateCession.slice(0, 4)) || Number(exercice.debut.slice(0, 4));
    const cumulAnt = p.filter((x) => x.annee < yr).reduce((s, x) => s + x.dotation, 0);
    const comp = Math.max(0, Math.round(Number(complementDotation) || 0));
    const cumulTot = Math.min(cessionTarget.valeurOrigine, cumulAnt + comp);
    const vnc = Math.max(0, cessionTarget.valeurOrigine - cumulTot);
    const prix = Math.max(0, Math.round(Number(prixCession) || 0));
    const tva = Math.round((prix * (Number(tauxTva) || 0)) / 100);
    const plusMoinsValue = prix - vnc;
    return { cumulAnt, cumulTot, vnc, prix, tva, ttc: prix + tva, plusMoinsValue };
  }, [cessionTarget, complementDotation, dateCession, exercice.debut, prixCession, tauxTva]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await api.createImmo(bundle.dossier.id, {
        categorie,
        designation,
        dateAcquisition: dateAcq,
        valeurOrigine: Number(valeur),
        dureeAnnees: Number(duree),
        mode,
        compteImmoId,
      });
      setDesignation('');
      setValeur('');
      setSelectedImmoId(res.immobilisation.id);
      await onRefresh();
      onNotify('Immobilisation enregistrée.', 'success');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Erreur', 'error');
    }
  };

  const handleSubmitCession = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!cessionTarget) return;
    setCessionBusy(true);
    try {
      const res = await api.cederImmo(bundle.dossier.id, cessionTarget.id, {
        dateCession,
        prixCession: Number(prixCession) || 0,
        exerciceId: exercice.id,
        tauxTva: Number(tauxTva) || 0,
        compteReglementId: compteReglementId || undefined,
        complementDotation: Number(complementDotation) || 0,
        genererEcriture: genererOd,
        valider: false,
      });
      setCessionTarget(null);
      await onRefresh();
      onNotify(
        res.ecriture
          ? 'Cession enregistrée. L’écriture OD (81x et 82x) est en brouillon.'
          : 'Immobilisation marquée comme cédée.',
        'success'
      );
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Cession impossible', 'error');
    } finally {
      setCessionBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <div className="text-[12px] font-semibold tracking-wider uppercase text-[#0D7A68] mb-1">
            Actif immobilisé
          </div>
          <h1 className="font-display text-[clamp(2rem,4vw,3rem)] leading-[1.05] tracking-tight font-extrabold text-[var(--color-text)]">
            Immobilisations
          </h1>
          </div>

        <button
          type="button"
          disabled={exercice.statut === 'clos'}
          onClick={async () => {
            try {
              await api.genererDotations(bundle.dossier.id, exercice.id);
              await onRefresh();
              onNotify("Dotation enregistrée en brouillon dans le journal OD.", 'success');
            } catch (err) {
              onNotify(err instanceof Error ? err.message : 'Erreur', 'error');
            }
          }}
          className="inline-flex items-center gap-2 h-10 px-4 rounded-[10px] bg-[#0B4878] hover:bg-[#083A63] disabled:opacity-50 text-white text-[13.5px] font-semibold whitespace-nowrap shrink-0"
        >
          <Calculator className="w-4 h-4" />
          Passer les dotations {exercice.debut.slice(0, 4)}
        </button>
      </div>

      {/* Add Asset */}
      <form onSubmit={handleCreate} className="card-surface p-5 space-y-4">
        <h2 className="font-display text-[16px] font-bold text-[#0F2236]">Enregistrer une immobilisation</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3 items-end">
          <div className="lg:col-span-2">
            <label htmlFor="immo-des" className="block text-[12px] font-semibold text-[#4F6073] mb-1">Désignation</label>
            <input
              id="immo-des"
              type="text"
              required
              value={designation}
              onChange={(e) => setDesignation(e.target.value)}
              className="w-full h-9 px-3 rounded-lg border border-[#7A8A9A] text-[13px]"
            />
          </div>
          <div className="lg:col-span-2">
            <label className="block text-[12px] font-semibold text-[#4F6073] mb-1">Compte d&apos;immobilisation (cl. 2)</label>
            <AccountSelect
              comptes={bundle.comptes}
              filterFn={(c) => c.numero.startsWith('2') && !c.numero.startsWith('28') && !c.numero.startsWith('29')}
              value={compteImmoId}
              onChange={setCompteImmoId}
            />
          </div>
          <div>
            <label htmlFor="immo-date" className="block text-[12px] font-semibold text-[#4F6073] mb-1">Date d&apos;acquisition</label>
            <input
              id="immo-date"
              type="date"
              required
              value={dateAcq}
              onChange={(e) => setDateAcq(e.target.value)}
              className="w-full h-9 px-2.5 rounded-lg border border-[#7A8A9A] text-[13px]"
            />
          </div>
          <div>
            <label htmlFor="immo-val" className="block text-[12px] font-semibold text-[#4F6073] mb-1">Valeur ({bundle.dossier.deviseCode})</label>
            <input
              id="immo-val"
              type="number"
              min={1}
              required
              value={valeur}
              onChange={(e) => setValeur(e.target.value)}
              className="w-full h-9 px-2.5 rounded-lg border border-[#7A8A9A] num font-mono-num text-[13px]"
            />
          </div>
          <div>
            <label htmlFor="immo-cat" className="block text-[12px] font-semibold text-[#4F6073] mb-1">Catégorie</label>
            <input
              id="immo-cat"
              type="text"
              value={categorie}
              onChange={(e) => setCategorie(e.target.value)}
              className="w-full h-9 px-2.5 rounded-lg border border-[#7A8A9A] text-[13px]"
            />
          </div>
          <div>
            <label htmlFor="immo-dur" className="block text-[12px] font-semibold text-[#4F6073] mb-1">Durée (ans)</label>
            <input
              id="immo-dur"
              type="number"
              min={1}
              max={40}
              required
              value={duree}
              onChange={(e) => setDuree(e.target.value)}
              className="w-full h-9 px-2.5 rounded-lg border border-[#7A8A9A] text-[13px]"
            />
          </div>
          <div>
            <label htmlFor="immo-mode" className="block text-[12px] font-semibold text-[#4F6073] mb-1">Mode</label>
            <select
              id="immo-mode"
              value={mode}
              onChange={(e) => setMode(e.target.value as 'lineaire' | 'degressif')}
              className="w-full h-9 px-2.5 rounded-lg border border-[#7A8A9A] bg-white text-[13px]"
            >
              <option value="lineaire">Linéaire</option>
              <option value="degressif">Dégressif</option>
            </select>
          </div>
          <div className="lg:col-span-3 flex justify-end">
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 h-9 px-4 rounded-lg bg-[#0D7A68] hover:bg-[#096153] text-white text-[13px] font-semibold"
            >
              <Plus className="w-4 h-4" />
              Ajouter
            </button>
          </div>
        </div>
      </form>

      {/* Asset registry + Depreciation table */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <section className="lg:col-span-5 card-surface overflow-hidden">
          <div className="px-4 py-3 bg-[#EEF3F8] border-b border-[#DCE3EA] font-display font-bold text-[15px] text-[#0F2236]">
            Registre des biens ({bundle.immobilisations.length})
          </div>
          <div className="divide-y divide-[#EEF3F8]">
            {bundle.immobilisations.length === 0 ? (
              <div className="p-6 text-center text-[13.5px] text-[#5A6C7F]">
                Aucune immobilisation.
              </div>
            ) : (
              bundle.immobilisations.map((immo) => (
                <button
                  key={immo.id}
                  type="button"
                  onClick={() => setSelectedImmoId(immo.id)}
                  className={`w-full text-left p-4 transition-colors ${
                    selectedImmo?.id === immo.id ? 'bg-[#E6EFF7]' : 'hover:bg-[#F4F7FA]'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="font-semibold text-[#0F2236] flex items-center gap-2">
                        <Building2 className="w-4 h-4 text-[#0B4878] shrink-0" />
                        {immo.designation}
                      </div>
                      <div className="text-[12px] text-[#4F6073] mt-0.5">
                        {compteMap.get(immo.compteImmoId)?.numero} · Acq. {formatDateFr(immo.dateAcquisition)} · {immo.mode} ({immo.dureeAnnees} ans)
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="font-mono-num font-bold text-[#0F2236]">{formatMontant(immo.valeurOrigine)}</div>
                      <div className={`text-[11px] font-semibold uppercase ${immo.statut === 'cedee' ? 'text-[#C21F29]' : 'text-[#0D7A68]'}`}>
                        {immo.statut === 'cedee'
                          ? `Cédée (${formatDateFr(immo.dateCession)})`
                          : immo.statut.replace('_', ' ')}
                      </div>
                    </div>
                  </div>
                </button>
              ))
            )}
          </div>
        </section>

        <section className="lg:col-span-7 card-surface overflow-hidden">
          <div className="px-4 py-3 bg-[#EEF3F8] border-b border-[#DCE3EA] flex flex-wrap items-center justify-between gap-2">
            <span className="font-display font-bold text-[15px] text-[#0F2236]">
              Plan d&apos;amortissement {selectedImmo ? `: ${selectedImmo.designation}` : ''}
            </span>
            {selectedImmo && selectedImmo.statut === 'en_cours' && (
              <button
                type="button"
                disabled={exercice.statut === 'clos'}
                onClick={() => openCessionModal(selectedImmo)}
                className="px-3 py-1 rounded-md border border-[#C21F29]/30 bg-white hover:bg-[#FEECEC] text-[12px] font-semibold text-[#C21F29] disabled:opacity-50"
              >
                Enregistrer une cession
              </button>
            )}
            {selectedImmo && selectedImmo.statut === 'cedee' && (
              <span className="text-[12px] font-semibold text-[#C21F29]">
                Cédée le {formatDateFr(selectedImmo.dateCession)} · Prix HT {formatMontant(selectedImmo.prixCession ?? 0)}
              </span>
            )}
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-[13px]">
              <thead className="bg-[#F4F7FA] border-b border-[#DCE3EA] text-[11px] font-semibold uppercase tracking-wider text-[#5A6C7F]">
                <tr>
                  <th scope="col" className="text-left px-4 py-2.5">Année</th>
                  <th scope="col" className="text-right px-3 py-2.5">Base</th>
                  <th scope="col" className="text-right px-3 py-2.5">Taux</th>
                  <th scope="col" className="text-right px-3 py-2.5">Dotation</th>
                  <th scope="col" className="text-right px-3 py-2.5">Cumul</th>
                  <th scope="col" className="text-right px-4 py-2.5">VNC fin</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EEF3F8]">
                {plan.map((l) => (
                  <tr key={l.annee} className={String(l.annee) === exercice.debut.slice(0, 4) ? 'bg-[#E2F6F2]/45 font-semibold' : ''}>
                    <td className="px-4 py-2.5 font-mono-num">{l.exerciceLabel}</td>
                    <td className="px-3 py-2.5 num">{formatMontant(l.base)}</td>
                    <td className="px-3 py-2.5 num">{l.tauxPourcent}%</td>
                    <td className="px-3 py-2.5 num font-semibold text-[#0B4878]">{formatMontant(l.dotation)}</td>
                    <td className="px-3 py-2.5 num">{formatMontant(l.cumul)}</td>
                    <td className="px-4 py-2.5 num font-bold text-[#0F2236]">{formatMontant(l.vnc)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>

      {/* Disposal Modal */}
      {cessionTarget && (
        <div
          className="fixed inset-0 z-50 bg-[#082B4F]/45 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="cession-modal-title"
        >
          <form
            onSubmit={handleSubmitCession}
            className="bg-white rounded-[12px] shadow-xl border border-[#DCE3EA] w-full max-w-lg overflow-hidden"
          >
            <div className="px-5 py-4 bg-[#082B4F] text-white flex items-center justify-between">
              <div>
                <h2 id="cession-modal-title" className="font-display font-bold text-[16px]">
                  Cession d&apos;immobilisation (SYSCOHADA)
                </h2>
                <p className="text-[12px] text-[#DCE3EA] mt-0.5">{cessionTarget.designation}</p>
              </div>
              <button
                type="button"
                aria-label="Fermer la fenêtre de cession"
                onClick={() => setCessionTarget(null)}
                className="p-1 rounded hover:bg-white/10 text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-4 text-[13px]">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="ces-date" className="block text-[12px] font-semibold text-[#4F6073] mb-1">
                    Date de cession
                  </label>
                  <input
                    id="ces-date"
                    type="date"
                    required
                    value={dateCession}
                    onChange={(e) => setDateCession(e.target.value)}
                    className="w-full h-9 px-2.5 rounded-lg border border-[#7A8A9A]"
                  />
                </div>
                <div>
                  <label htmlFor="ces-prix" className="block text-[12px] font-semibold text-[#4F6073] mb-1">
                    Prix de cession HT ({bundle.dossier.deviseCode})
                  </label>
                  <input
                    id="ces-prix"
                    type="number"
                    min={0}
                    required
                    value={prixCession}
                    onChange={(e) => setPrixCession(e.target.value)}
                    className="w-full h-9 px-2.5 rounded-lg border border-[#7A8A9A] num font-mono-num"
                  />
                </div>
                <div>
                  <label htmlFor="ces-tva" className="block text-[12px] font-semibold text-[#4F6073] mb-1">
                    Taux TVA (%)
                  </label>
                  <input
                    id="ces-tva"
                    type="number"
                    min={0}
                    max={50}
                    value={tauxTva}
                    onChange={(e) => setTauxTva(e.target.value)}
                    className="w-full h-9 px-2.5 rounded-lg border border-[#7A8A9A] num font-mono-num"
                  />
                </div>
                <div>
                  <label htmlFor="ces-comp" className="block text-[12px] font-semibold text-[#4F6073] mb-1">
                    Dotation complémentaire ({bundle.dossier.deviseCode})
                  </label>
                  <input
                    id="ces-comp"
                    type="number"
                    min={0}
                    value={complementDotation}
                    onChange={(e) => setComplementDotation(e.target.value)}
                    className="w-full h-9 px-2.5 rounded-lg border border-[#7A8A9A] num font-mono-num"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="ces-regl" className="block text-[12px] font-semibold text-[#4F6073] mb-1">
                  Compte de contrepartie (485 Créance cession / 521 Banque)
                </label>
                <select
                  id="ces-regl"
                  value={compteReglementId}
                  onChange={(e) => setCompteReglementId(e.target.value)}
                  className="w-full h-9 px-2.5 rounded-lg border border-[#7A8A9A] bg-white"
                >
                  {comptesReglement.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.numero} · {c.libelle}
                    </option>
                  ))}
                </select>
              </div>

              {cessionApercu && (
                <div className="rounded-lg border border-[#DCE3EA] bg-[#F4F7FA] p-3.5 space-y-1.5 text-[12.5px]">
                  <div className="flex justify-between">
                    <span className="text-[#4F6073]">Valeur d&apos;origine brute</span>
                    <span className="num font-semibold">{formatMontant(cessionTarget.valeurOrigine)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[#4F6073]">Amortissements cumulés à la sortie</span>
                    <span className="num font-semibold">{formatMontant(cessionApercu.cumulTot)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[#4F6073]">Valeur nette comptable (81x)</span>
                    <span className="num font-bold text-[#0F2236]">{formatMontant(cessionApercu.vnc)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[#4F6073]">Prix TTC à encaisser</span>
                    <span className="num font-semibold">{formatMontant(cessionApercu.ttc)}</span>
                  </div>
                  <div className="flex justify-between pt-1.5 border-t border-[#DCE3EA]">
                    <span className="font-bold text-[#0F2236]">Plus-value (+) ou moins-value (−) HAO</span>
                    <span className={`num font-bold ${cessionApercu.plusMoinsValue >= 0 ? 'text-[#0D7A68]' : 'text-[#C21F29]'}`}>
                      {formatMontant(cessionApercu.plusMoinsValue, true)}
                    </span>
                  </div>
                </div>
              )}

              <label className="inline-flex items-center gap-2 text-[13px] text-[#0F2236] cursor-pointer">
                <input
                  type="checkbox"
                  checked={genererOd}
                  onChange={(e) => setGenererOd(e.target.checked)}
                  className="w-4 h-4 accent-[#0B4878]"
                />
                Générer l&apos;écriture de sortie &amp; cession (681 / 28x / 81x / 82x) en OD
              </label>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setCessionTarget(null)}
                  className="h-9 px-4 rounded-lg border border-[#C4CFDA] bg-white text-[13px] font-semibold text-[#4F6073]"
                >
                  Annuler
                </button>
                <button
                  type="submit"
                  disabled={cessionBusy}
                  className="h-9 px-4 rounded-lg bg-[#C21F29] hover:bg-[#9E161E] disabled:opacity-50 text-white text-[13px] font-semibold"
                >
                  {cessionBusy ? 'Enregistrement…' : 'Confirmer la cession'}
                </button>
              </div>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
