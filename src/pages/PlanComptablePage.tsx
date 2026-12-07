import React, { useMemo, useState } from 'react';
import { FloatField } from '../components/glass/GlassKit';
import { ArrowRightLeft, Plus, Search, Upload } from 'lucide-react';
import { api, type DossierBundle } from '../api';
import type { Compte } from '../lib/types';

interface PlanComptablePageProps {
  bundle: DossierBundle;
  onRefresh: () => Promise<void>;
  onNotify: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

export function PlanComptablePage({ bundle, onRefresh, onNotify }: PlanComptablePageProps) {
  const [search, setSearch] = useState('');
  const [classe, setClasse] = useState<string>('toutes');
  const [onlyCustom, setOnlyCustom] = useState(false);

  // Create form
  const [newNum, setNewNum] = useState('');
  const [newLib, setNewLib] = useState('');
  const [newLettrable, setNewLettrable] = useState(false);

  // Renumber modal state
  const [renumTarget, setRenumTarget] = useState<Compte | null>(null);
  const [renumValue, setRenumValue] = useState('');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return bundle.comptes
      .filter((c) => (classe === 'toutes' ? true : c.classe === Number(classe)))
      .filter((c) => (onlyCustom ? c.personnalise : true))
      .filter((c) => (!q ? true : c.numero.toLowerCase().includes(q) || c.libelle.toLowerCase().includes(q)))
      .sort((a, b) => a.numero.localeCompare(b.numero));
  }, [bundle.comptes, classe, onlyCustom, search]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.createCompte(bundle.dossier.id, {
        numero: newNum,
        libelle: newLib,
        lettrable: newLettrable,
      });
      setNewNum('');
      setNewLib('');
      setNewLettrable(false);
      await onRefresh();
      onNotify('Compte personnalisé créé.', 'success');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Erreur', 'error');
    }
  };

  const handleImportCsv = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    const lines = text.split(/\r?\n/).filter((l) => l.trim());
    const rows: Array<{ numero: string; libelle: string; lettrable?: boolean }> = [];
    for (const line of lines) {
      const sep = line.includes(';') ? ';' : line.includes('\t') ? '\t' : ',';
      const cols = line.split(sep).map((c) => c.trim().replace(/^"|"$/g, ''));
      if (/^[1-9][0-9]{1,7}$/.test(cols[0] ?? '') && cols[1]) {
        rows.push({
          numero: cols[0],
          libelle: cols[1],
          lettrable: ['oui', 'true', '1'].includes((cols[2] ?? '').toLowerCase()),
        });
      }
    }
    try {
      const res = await api.importPlan(bundle.dossier.id, rows);
      await onRefresh();
      onNotify(`${res.ajoutes} compte(s) importé(s), ${res.ignores} ignoré(s).`, 'success');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Import impossible', 'error');
    }
    e.target.value = '';
  };

  const renumImpactCount = useMemo(() => {
    if (!renumTarget) return 0;
    return bundle.lignes.filter((l) => l.compteId === renumTarget.id).length;
  }, [bundle.lignes, renumTarget]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <div className="text-[12px] font-semibold tracking-wider uppercase text-[#0D7A68] mb-1">
            {bundle.dossier.referentiel.toUpperCase()}
          </div>
          <h1 className="font-display text-[clamp(2rem,4vw,3rem)] leading-[1.05] tracking-tight font-extrabold text-[var(--color-text)]">
            Liste des comptes
          </h1>
          </div>

        <label className="inline-flex items-center gap-2 h-10 px-4 rounded-[10px] border border-[#C4CFDA] bg-white hover:bg-[#F4F7FA] text-[13.5px] font-semibold text-[#0F2236] cursor-pointer whitespace-nowrap shrink-0">
          <Upload className="w-4 h-4" />
          Importer un CSV
          <input type="file" accept=".csv,.txt" onChange={handleImportCsv} className="sr-only" />
        </label>
      </div>

      {/* Add custom account */}
      <form onSubmit={handleCreate} className="card-surface p-5">
        <h2 className="font-display text-[16px] font-bold text-[#0F2236] mb-3">
          Nouveau compte
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
          <div className="sm:col-span-3">
            <label htmlFor="cpt-num" className="block text-[12px] font-semibold text-[#4F6073] mb-1">
              Numéro (2 à 8 chiffres)
            </label>
            <input
              id="cpt-num"
              type="text"
              required
              value={newNum}
              onChange={(e) => setNewNum(e.target.value)}
              className="w-full h-10 px-3 rounded-lg border border-[#7A8A9A] font-mono-num text-[13.5px]"
            />
          </div>
          <div className="sm:col-span-5">
            <label htmlFor="cpt-lib" className="block text-[12px] font-semibold text-[#4F6073] mb-1">
              Libellé du compte
            </label>
            <input
              id="cpt-lib"
              type="text"
              required
              value={newLib}
              onChange={(e) => setNewLib(e.target.value)}
              className="w-full h-10 px-3 rounded-lg border border-[#7A8A9A] text-[13.5px]"
            />
          </div>
          <div className="sm:col-span-2 flex items-center h-10">
            <label className="inline-flex items-center gap-2 text-[13px] text-[#0F2236] cursor-pointer">
              <input
                type="checkbox"
                checked={newLettrable}
                onChange={(e) => setNewLettrable(e.target.checked)}
                className="w-4 h-4 accent-[#0B4878]"
              />
              Lettrable
            </label>
          </div>
          <div className="sm:col-span-2">
            <button
              type="submit"
              className="w-full h-10 inline-flex items-center justify-center gap-1.5 rounded-[10px] bg-[#0B4878] hover:bg-[#083A63] text-white text-[13.5px] font-semibold whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              Ajouter
            </button>
          </div>
        </div>
      </form>

      {/* Filter & List */}
      <section className="card-surface overflow-hidden">
        <div className="p-4 border-b border-[#DCE3EA] flex flex-wrap items-center justify-between gap-3">
          <div className="relative flex-1 min-w-[220px] max-w-md">
            <Search className="w-4 h-4 text-[#5A6C7F] absolute left-3 top-1/2 -translate-y-1/2" />
            <FloatField label="Numéro ou intitulé"><input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder=" "
              className="w-full h-9 pl-9 pr-3 rounded-lg border border-[#C4CFDA] text-[13.5px]"
            /></FloatField>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <label className="inline-flex items-center gap-2 text-[13px] text-[#4F6073]">
              <input
                type="checkbox"
                checked={onlyCustom}
                onChange={(e) => setOnlyCustom(e.target.checked)}
                className="w-4 h-4 accent-[#0B4878]"
              />
              Mes comptes seulement
            </label>
            <select
              aria-label="Filtrer par classe"
              value={classe}
              onChange={(e) => setClasse(e.target.value)}
              className="h-9 px-3 rounded-lg border border-[#C4CFDA] bg-white text-[13px]"
            >
              <option value="toutes">Toutes les classes</option>
              {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((c) => (
                <option key={c} value={String(c)}>
                  Classe {c}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="overflow-x-auto max-h-[540px]">
          <table className="w-full text-[13.5px]">
            <thead className="sticky top-0 bg-[#EEF3F8] border-b border-[#DCE3EA] text-[11px] font-semibold uppercase tracking-wider text-[#5A6C7F]">
              <tr>
                <th scope="col" className="text-left px-4 py-3 w-28">Numéro</th>
                <th scope="col" className="text-left px-3 py-3">Intitulé</th>
                <th scope="col" className="text-left px-3 py-3 w-20">Cl.</th>
                <th scope="col" className="text-left px-3 py-3 w-28">Lettrable</th>
                <th scope="col" className="text-left px-3 py-3 w-28">Statut</th>
                <th scope="col" className="text-right px-4 py-3 w-48">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EEF3F8]">
              {filtered.slice(0, 250).map((c) => (
                <tr key={c.id} className={`hover:bg-[#F4F7FA] ${!c.actif ? 'opacity-60' : ''}`}>
                  <td className="px-4 py-2.5 font-mono-num font-bold text-[#0B4878]">{c.numero}</td>
                  <td className="px-3 py-2.5 text-[#0F2236]">
                    {c.libelle}
                    {c.personnalise && (
                      <span className="ml-2 text-[11px] font-semibold text-[#0D7A68]">· Personnalisé</span>
                    )}
                  </td>
                  <td className="px-3 py-2.5 text-[#4F6073]">{c.classe}</td>
                  <td className="px-3 py-2.5 text-[#4F6073]">{c.lettrable ? 'Oui' : 'Non'}</td>
                  <td className="px-3 py-2.5">
                    <span
                      className={`inline-flex px-2 py-0.5 rounded-full text-[11.5px] font-semibold ${
                        c.actif ? 'bg-[#E2F6F2] text-[#0D7A68]' : 'bg-[#EEF3F8] text-[#5A6C7F]'
                      }`}
                    >
                      {c.actif ? 'Actif' : 'Inactif'}
                    </span>
                  </td>
                  <td className="px-4 py-2.5 text-right space-x-2">
                    <button
                      type="button"
                      onClick={() => {
                        setRenumTarget(c);
                        setRenumValue(c.numero);
                      }}
                      className="inline-flex items-center gap-1 text-[12px] font-semibold text-[#0B4878] hover:underline"
                    >
                      <ArrowRightLeft className="w-3.5 h-3.5" />
                      Renuméroter
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        await api.updateCompte(bundle.dossier.id, c.id, { actif: !c.actif });
                        await onRefresh();
                      }}
                      className="text-[12px] font-medium text-[#4F6073] hover:text-[#0F2236]"
                    >
                      {c.actif ? 'Désactiver' : 'Réactiver'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {filtered.length > 250 && (
            <div className="px-4 py-3 text-[12.5px] text-[#5A6C7F] bg-[#F4F7FA] border-t border-[#DCE3EA]">
              Affichage des 250 premiers comptes sur {filtered.length}. Affinez la recherche pour voir les autres.
            </div>
          )}
        </div>
      </section>

      {/* Renumber Modal */}
      {renumTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F2236]/45 p-4" role="dialog" aria-modal="true">
          <div className="bg-white rounded-[14px] border border-[#DCE3EA] shadow-2xl max-w-md w-full p-6 space-y-4">
            <h3 className="font-display text-[18px] font-bold text-[#0F2236]">
              Renuméroter le compte {renumTarget.numero}
            </h3>
            <p className="text-[13px] text-[#4F6073]">
              {renumTarget.libelle} · Impact estimé : <strong>{renumImpactCount}</strong> ligne(s) d&apos;écriture. Le changement de classe ({renumTarget.classe}) est interdit.
            </p>
            <div>
              <label htmlFor="renum-input" className="block text-[12.5px] font-semibold text-[#4F6073] mb-1">
                Nouveau numéro
              </label>
              <input
                id="renum-input"
                type="text"
                value={renumValue}
                onChange={(e) => setRenumValue(e.target.value)}
                className="w-full h-10 px-3 rounded-lg border border-[#7A8A9A] font-mono-num text-[14px]"
              />
            </div>
            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setRenumTarget(null)}
                className="h-9 px-4 rounded-lg border border-[#C4CFDA] text-[13px] font-semibold text-[#0F2236]"
              >
                Annuler
              </button>
              <button
                type="button"
                onClick={async () => {
                  try {
                    await api.renumeroterCompte(bundle.dossier.id, renumTarget.id, renumValue);
                    setRenumTarget(null);
                    await onRefresh();
                    onNotify('Compte renuméroté.', 'success');
                  } catch (err) {
                    onNotify(err instanceof Error ? err.message : 'Erreur', 'error');
                  }
                }}
                className="h-9 px-4 rounded-lg bg-[#0B4878] text-white text-[13px] font-semibold"
              >
                Confirmer
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
