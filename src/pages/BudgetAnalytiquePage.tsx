import React, { useMemo, useState } from 'react';
import { FloatField } from '../components/glass/GlassKit';
import { Plus } from 'lucide-react';
import { api, type DossierBundle } from '../api';
import { AccountSelect } from '../components/AccountSelect';
import { calculerBalance, formatMontant } from '../lib/accounting';
import type { Exercice, ModeBudget } from '../lib/types';

interface BudgetAnalytiquePageProps {
  mode: 'budget' | 'analytique';
  bundle: DossierBundle;
  exercice: Exercice;
  onRefresh: () => Promise<void>;
  onNotify: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

export function BudgetAnalytiquePage({
  mode,
  bundle,
  exercice,
  onRefresh,
  onNotify,
}: BudgetAnalytiquePageProps) {
  // Budget form state
  const [projCode, setProjCode] = useState('');
  const [projNom, setProjNom] = useState('');
  const [projBailleur, setProjBailleur] = useState('');

  const [secCode, setSecCode] = useState('');
  const [secLib, setSecLib] = useState('');
  const [secProjId, setSecProjId] = useState('');

  const [budCompteId, setBudCompteId] = useState(() => bundle.comptes.find((c) => c.numero.startsWith('6'))?.id ?? '');
  const [budProjId, setBudProjId] = useState('');
  const [budMontant, setBudMontant] = useState('');

  // Analytical imputation state
  const [ventLigneId, setVentLigneId] = useState('');
  const [ventSectionId, setVentSectionId] = useState(bundle.sections[0]?.id ?? '');
  const [ventMontant, setVentMontant] = useState('');

  const compteMap = useMemo(() => new Map(bundle.comptes.map((c) => [c.id, c])), [bundle.comptes]);
  const sectionMap = useMemo(() => new Map(bundle.sections.map((s) => [s.id, s])), [bundle.sections]);
  const ecritureMap = useMemo(() => new Map(bundle.ecritures.map((e) => [e.id, e])), [bundle.ecritures]);

  const balance = useMemo(
    () => calculerBalance(bundle.comptes, bundle.ecritures, bundle.lignes, exercice.id, { journaux: bundle.journaux }),
    [bundle.comptes, bundle.ecritures, bundle.journaux, bundle.lignes, exercice.id]
  );

  // Realized amounts per account & per 2-digit rubric
  const realizedByCompte = useMemo(() => {
    const m = new Map<string, number>();
    for (const b of balance) {
      const val = b.classe === 7 ? b.soldeCrediteur - b.soldeDebiteur : b.soldeDebiteur - b.soldeCrediteur;
      m.set(b.compteId, val);
    }
    return m;
  }, [balance]);

  const budgetRows = useMemo(() => {
    return bundle.budgets
      .filter((b) => b.exerciceId === exercice.id)
      .map((b) => {
        const c = compteMap.get(b.compteId);
        const realise = realizedByCompte.get(b.compteId) ?? 0;
        const taux = b.montant > 0 ? Math.round((realise / b.montant) * 100) : 0;
        return {
          ...b,
          numero: c?.numero ?? '',
          libelle: c?.libelle ?? '',
          rubrique: (c?.numero ?? '').slice(0, 2),
          realise,
          ecart: b.montant - realise,
          taux,
        };
      })
      .sort((a, b) => a.numero.localeCompare(b.numero));
  }, [bundle.budgets, compteMap, exercice.id, realizedByCompte]);

  // Analytical balance by section
  const balanceAnalytique = useMemo(() => {
    const bySec = new Map<string, { code: string; libelle: string; total: number; nbImputations: number }>();
    for (const s of bundle.sections) {
      bySec.set(s.id, { code: s.code, libelle: s.libelle, total: 0, nbImputations: 0 });
    }
    for (const v of bundle.ventilations) {
      const s = sectionMap.get(v.sectionId);
      if (!s) continue;
      const cur = bySec.get(s.id)!;
      cur.total += v.montant;
      cur.nbImputations += 1;
    }
    return Array.from(bySec.values());
  }, [bundle.sections, bundle.ventilations, sectionMap]);

  // Validated class 6/7 lines for analytical imputation
  const imputableLines = useMemo(() => {
    return bundle.lignes.filter((l) => {
      const c = compteMap.get(l.compteId);
      const e = ecritureMap.get(l.ecritureId);
      return c && (c.classe === 6 || c.classe === 7 || c.classe === 2) && e && e.exerciceId === exercice.id;
    });
  }, [bundle.lignes, compteMap, ecritureMap, exercice.id]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <div className="text-[12px] font-semibold tracking-wider uppercase text-[#0D7A68] mb-1">
            {mode === 'budget' ? 'Gestion budgétaire' : 'Imputation'}
          </div>
          <h1 className="font-display text-[clamp(2rem,4vw,3rem)] leading-[1.05] tracking-tight font-extrabold text-[var(--color-text)]">
            {mode === 'budget' ? 'Budget' : 'Analytique'}
          </h1>
          </div>

        <div className="flex items-center gap-2">
          <label htmlFor="mode-budget" className="text-[12.5px] font-semibold text-[#4F6073]">
            Mode budgétaire :
          </label>
          <select
            id="mode-budget"
            value={bundle.dossier.modeBudget}
            onChange={async (e) => {
              await api.updateDossier(bundle.dossier.id, { modeBudget: e.target.value as ModeBudget });
              await onRefresh();
              onNotify('Mode budgétaire mis à jour.', 'success');
            }}
            className="h-9 px-3 rounded-lg border border-[#C4CFDA] bg-white text-[13px] font-semibold"
          >
            <option value="aucun">Aucun</option>
            <option value="conventionnel">Conventionnel (projets et bailleurs)</option>
            <option value="flexible">Flexible (par compte)</option>
          </select>
        </div>
      </div>

      {mode === 'budget' && (
        <div className="space-y-6">
          {/* Projets & Sections */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                try {
                  await api.createProjet(bundle.dossier.id, {
                    code: projCode,
                    nom: projNom,
                    bailleur: projBailleur,
                    debut: exercice.debut,
                    fin: exercice.fin,
                  });
                  setProjCode('');
                  setProjNom('');
                  setProjBailleur('');
                  await onRefresh();
                  onNotify('Projet créé.', 'success');
                } catch (err) {
                  onNotify(err instanceof Error ? err.message : 'Erreur', 'error');
                }
              }}
              className="card-surface p-5 space-y-3"
            >
              <h2 className="font-display font-bold text-[16px]">Projets ({bundle.projets.length})</h2>
              <div className="grid grid-cols-3 gap-2">
                <FloatField label="Code projet"><input
                  type="text"
                  required
                  placeholder=" "
                  value={projCode}
                  onChange={(e) => setProjCode(e.target.value)}
                  className="h-9 px-2.5 rounded-lg border border-[#7A8A9A] text-[13px]"
                /></FloatField>
                <FloatField label="Nom du projet"><input
                  type="text"
                  required
                  placeholder=" "
                  value={projNom}
                  onChange={(e) => setProjNom(e.target.value)}
                  className="h-9 px-2.5 rounded-lg border border-[#7A8A9A] text-[13px]"
                /></FloatField>
                <FloatField label="Bailleur"><input
                  type="text"
                  placeholder=" "
                  value={projBailleur}
                  onChange={(e) => setProjBailleur(e.target.value)}
                  className="h-9 px-2.5 rounded-lg border border-[#7A8A9A] text-[13px]"
                /></FloatField>
              </div>
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg bg-[#0B4878] text-white text-[12.5px] font-semibold"
              >
                <Plus className="w-3.5 h-3.5" /> Créer le projet
              </button>
              <div className="divide-y divide-[#EEF3F8] text-[13px]">
                {bundle.projets.map((p) => (
                  <div key={p.id} className="py-2 flex items-center justify-between">
                    <span>
                      <strong className="font-mono-num text-[#0B4878] mr-2">{p.code}</strong>
                      {p.nom}
                    </span>
                    <span className="text-[#5A6C7F] text-[12px]">{p.bailleur}</span>
                  </div>
                ))}
              </div>
            </form>

            <form
              onSubmit={async (e) => {
                e.preventDefault();
                try {
                  await api.createSection(bundle.dossier.id, {
                    projetId: secProjId || null,
                    code: secCode,
                    libelle: secLib,
                  });
                  setSecCode('');
                  setSecLib('');
                  await onRefresh();
                  onNotify("Domaine d'activité créé.", 'success');
                } catch (err) {
                  onNotify(err instanceof Error ? err.message : 'Erreur', 'error');
                }
              }}
              className="card-surface p-5 space-y-3"
            >
              <h2 className="font-display font-bold text-[16px]">
                Domaines et sections ({bundle.sections.length})
              </h2>
              <div className="grid grid-cols-3 gap-2">
                <FloatField label="Code section"><input
                  type="text"
                  required
                  placeholder=" "
                  value={secCode}
                  onChange={(e) => setSecCode(e.target.value)}
                  className="h-9 px-2.5 rounded-lg border border-[#7A8A9A] text-[13px]"
                /></FloatField>
                <FloatField label="Libellé section"><input
                  type="text"
                  required
                  placeholder=" "
                  value={secLib}
                  onChange={(e) => setSecLib(e.target.value)}
                  className="h-9 px-2.5 rounded-lg border border-[#7A8A9A] text-[13px]"
                /></FloatField>
                <select
                  value={secProjId}
                  onChange={(e) => setSecProjId(e.target.value)}
                  className="h-9 px-2.5 rounded-lg border border-[#7A8A9A] bg-white text-[13px]"
                >
                  <option value="">Sans projet</option>
                  {bundle.projets.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.code}
                    </option>
                  ))}
                </select>
              </div>
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg bg-[#0B4878] text-white text-[12.5px] font-semibold"
              >
                <Plus className="w-3.5 h-3.5" /> Créer le domaine
              </button>
              <div className="divide-y divide-[#EEF3F8] text-[13px]">
                {bundle.sections.map((s) => (
                  <div key={s.id} className="py-2 flex items-center justify-between">
                    <span>
                      <strong className="font-mono-num text-[#0D7A68] mr-2">{s.code}</strong>
                      {s.libelle}
                    </span>
                  </div>
                ))}
              </div>
            </form>
          </div>

          {/* Budget lines */}
          <section className="card-surface p-5 space-y-4">
            <h2 className="font-display font-bold text-[16px]">
              Lignes budgétaires ({exercice.libelle})
            </h2>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                await api.saveBudget(bundle.dossier.id, {
                  exerciceId: exercice.id,
                  projetId: budProjId || null,
                  compteId: budCompteId,
                  montant: Number(budMontant),
                });
                setBudMontant('');
                await onRefresh();
                onNotify('Ligne budgétaire enregistrée.', 'success');
              }}
              className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end"
            >
              <div className="sm:col-span-5">
                <label className="block text-[12px] font-semibold text-[#4F6073] mb-1">Compte budgétaire</label>
                <AccountSelect
                  comptes={bundle.comptes}
                  filterFn={(c) => c.classe === 6 || c.classe === 7 || c.classe === 2}
                  value={budCompteId}
                  onChange={setBudCompteId}
                />
              </div>
              <div className="sm:col-span-3">
                <label className="block text-[12px] font-semibold text-[#4F6073] mb-1">Projet (facultatif)</label>
                <select
                  value={budProjId}
                  onChange={(e) => setBudProjId(e.target.value)}
                  className="w-full h-9 px-2.5 rounded-lg border border-[#7A8A9A] bg-white text-[13px]"
                >
                  <option value="">Budget global</option>
                  {bundle.projets.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.code} · {p.nom}
                    </option>
                  ))}
                </select>
              </div>
              <div className="sm:col-span-2">
                <label className="block text-[12px] font-semibold text-[#4F6073] mb-1">Prévu ({bundle.dossier.deviseCode})</label>
                <input
                  type="number"
                  min={0}
                  required
                  value={budMontant}
                  onChange={(e) => setBudMontant(e.target.value)}
                  className="w-full h-9 px-2.5 rounded-lg border border-[#7A8A9A] num font-mono-num text-[13px]"
                />
              </div>
              <div className="sm:col-span-2">
                <button
                  type="submit"
                  className="w-full h-9 rounded-lg bg-[#0D7A68] text-white text-[13px] font-semibold"
                >
                  Enregistrer
                </button>
              </div>
            </form>

            <div className="overflow-x-auto">
              <table className="w-full text-[13px]">
                <thead className="bg-[#EEF3F8] border-b border-[#DCE3EA] text-[11px] font-semibold uppercase tracking-wider text-[#5A6C7F]">
                  <tr>
                    <th scope="col" className="text-left px-3 py-2.5">Rub.</th>
                    <th scope="col" className="text-left px-3 py-2.5">Compte</th>
                    <th scope="col" className="text-right px-3 py-2.5">Prévu</th>
                    <th scope="col" className="text-right px-3 py-2.5">Réalisé</th>
                    <th scope="col" className="text-right px-3 py-2.5">Écart</th>
                    <th scope="col" className="text-right px-3 py-2.5">Taux</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EEF3F8]">
                  {budgetRows.map((b) => (
                    <tr key={b.id}>
                      <td className="px-3 py-2.5 font-mono-num font-bold text-[#4F6073]">{b.rubrique}</td>
                      <td className="px-3 py-2.5">
                        <span className="font-mono-num font-bold text-[#0B4878] mr-2">{b.numero}</span>
                        {b.libelle}
                      </td>
                      <td className="px-3 py-2.5 num font-semibold">{formatMontant(b.montant)}</td>
                      <td className="px-3 py-2.5 num">{formatMontant(b.realise)}</td>
                      <td className={`px-3 py-2.5 num font-semibold ${b.ecart < 0 ? 'text-[#C21F29]' : 'text-[#0D7A68]'}`}>
                        {formatMontant(b.ecart)}
                      </td>
                      <td className="px-3 py-2.5 num font-semibold">{b.taux}%</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      )}

      {mode === 'analytique' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <section className="lg:col-span-5 card-surface p-5 space-y-4">
            <h2 className="font-display font-bold text-[16px]">Balance par domaine</h2>
            <table className="w-full text-[13px]">
              <thead className="bg-[#EEF3F8] border-b border-[#DCE3EA] text-[11px] font-semibold uppercase text-[#5A6C7F]">
                <tr>
                  <th scope="col" className="text-left px-3 py-2.5">Section</th>
                  <th scope="col" className="text-right px-3 py-2.5">Imputations</th>
                  <th scope="col" className="text-right px-3 py-2.5">Total ventilé</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EEF3F8]">
                {balanceAnalytique.map((s) => (
                  <tr key={s.code}>
                    <td className="px-3 py-2.5">
                      <span className="font-mono-num font-bold text-[#0D7A68] mr-2">{s.code}</span>
                      {s.libelle}
                    </td>
                    <td className="px-3 py-2.5 num">{s.nbImputations}</td>
                    <td className="px-3 py-2.5 num font-bold">{formatMontant(s.total)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>

          <section className="lg:col-span-7 card-surface p-5 space-y-4">
            <h2 className="font-display font-bold text-[16px]">Imputer une ligne à un domaine</h2>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (!ventLigneId || !ventSectionId) return;
                try {
                  await api.saveVentilations(bundle.dossier.id, ventLigneId, [
                    { sectionId: ventSectionId, montant: Number(ventMontant) },
                  ]);
                  setVentMontant('');
                  await onRefresh();
                  onNotify('Imputation analytique enregistrée.', 'success');
                } catch (err) {
                  onNotify(err instanceof Error ? err.message : 'Erreur', 'error');
                }
              }}
              className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end"
            >
              <div className="sm:col-span-5">
                <label className="block text-[12px] font-semibold text-[#4F6073] mb-1">Ligne comptable</label>
                <select
                  required
                  value={ventLigneId}
                  onChange={(e) => setVentLigneId(e.target.value)}
                  className="w-full h-9 px-2.5 rounded-lg border border-[#7A8A9A] bg-white text-[13px]"
                >
                  <option value="">Choisir une ligne</option>
                  {imputableLines.map((l) => {
                    const c = compteMap.get(l.compteId);
                    const ec = ecritureMap.get(l.ecritureId);
                    return (
                      <option key={l.id} value={l.id}>
                        {c?.numero} · {ec?.libelle} ({formatMontant(l.debit + l.credit)})
                      </option>
                    );
                  })}
                </select>
              </div>
              <div className="sm:col-span-3">
                <label className="block text-[12px] font-semibold text-[#4F6073] mb-1">Domaine ou section</label>
                <select
                  required
                  value={ventSectionId}
                  onChange={(e) => setVentSectionId(e.target.value)}
                  className="w-full h-9 px-2.5 rounded-lg border border-[#7A8A9A] bg-white text-[13px]"
                >
                  {bundle.sections.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.code} · {s.libelle}
                    </option>
                  ))}
                </select>
              </div>
              <div className="sm:col-span-2">
                <label className="block text-[12px] font-semibold text-[#4F6073] mb-1">Montant</label>
                <input
                  type="number"
                  min={1}
                  required
                  value={ventMontant}
                  onChange={(e) => setVentMontant(e.target.value)}
                  className="w-full h-9 px-2.5 rounded-lg border border-[#7A8A9A] num font-mono-num text-[13px]"
                />
              </div>
              <div className="sm:col-span-2">
                <button
                  type="submit"
                  className="w-full h-9 rounded-lg bg-[#0B4878] text-white text-[13px] font-semibold"
                >
                  Imputer
                </button>
              </div>
            </form>
          </section>
        </div>
      )}
    </div>
  );
}
