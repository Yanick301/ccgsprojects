import React, { useMemo, useState } from 'react';
import { api, type DossierBundle } from '../api';
import { AccountSelect } from '../components/AccountSelect';
import { formatDateFr, formatMontant, proposerLettrage } from '../lib/accounting';
import type { Exercice } from '../lib/types';
import {
  GlassBadge,
  GlassButton,
  GlassInput,
  GlassSelect,
  GlassSurface,
  GlassTabs,
} from '../components/glass/GlassKit';
import {
  SuggestionIcon,
  BanqueIcon,
  ClientIcon,
  ImportIcon,
  LettrageIcon,
  PlusIcon,
  SuccesIcon,
} from '../components/icons/ComptaIcons';

interface TresoreriePageProps {
  bundle: DossierBundle;
  exercice: Exercice;
  onRefresh: () => Promise<void>;
  onNotify: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

export function TresoreriePage({ bundle, exercice, onRefresh, onNotify }: TresoreriePageProps) {
  const [tab, setTab] = useState<'lettrage' | 'rapprochement' | 'tiers'>('lettrage');

  // Lettrage
  const lettrables = useMemo(() => bundle.comptes.filter((c) => c.lettrable), [bundle.comptes]);
  const [lettrageCompteId, setLettrageCompteId] = useState<string>(() => {
    const c411 = bundle.comptes.find((c) => c.numero === '411' || c.numero === '4111');
    return c411?.id ?? lettrables[0]?.id ?? '';
  });
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [filterLettrage, setFilterLettrage] = useState<'a_lettrer' | 'lettrees' | 'toutes'>('a_lettrer');

  const ecritureMap = useMemo(() => new Map(bundle.ecritures.map((e) => [e.id, e])), [bundle.ecritures]);

  const lignesLettrage = useMemo(() => {
    return bundle.lignes
      .filter((l) => l.compteId === lettrageCompteId)
      .filter((l) => {
        const e = ecritureMap.get(l.ecritureId);
        return e && e.exerciceId === exercice.id && e.statut === 'validee';
      })
      .filter((l) => {
        if (filterLettrage === 'a_lettrer') return !l.lettrageCode;
        if (filterLettrage === 'lettrees') return Boolean(l.lettrageCode);
        return true;
      });
  }, [bundle.lignes, ecritureMap, exercice.id, filterLettrage, lettrageCompteId]);

  const suggestionsLettrage = useMemo(
    () => (lettrageCompteId ? proposerLettrage(bundle.lignes, bundle.ecritures, lettrageCompteId, exercice.id) : []),
    [bundle.ecritures, bundle.lignes, exercice.id, lettrageCompteId]
  );

  const selectedBalance = useMemo(() => {
    const sel = lignesLettrage.filter((l) => selectedIds.includes(l.id));
    return sel.reduce((s, l) => s + l.debit - l.credit, 0);
  }, [lignesLettrage, selectedIds]);

  // Rapprochement bancaire
  const [activeTrId, setActiveTrId] = useState<string>(() => bundle.comptesTresorerie[0]?.id ?? '');
  const [newTrNom, setNewTrNom] = useState('');
  const [newTrCompteId] = useState(() => bundle.comptes.find((c) => c.numero.startsWith('52'))?.id ?? '');
  const [selectedReleveId, setSelectedReleveId] = useState<string | null>(null);

  const activeTr = useMemo(
    () => bundle.comptesTresorerie.find((t) => t.id === activeTrId) ?? bundle.comptesTresorerie[0] ?? null,
    [activeTrId, bundle.comptesTresorerie]
  );

  const releveRows = useMemo(
    () => bundle.lignesReleve.filter((r) => r.compteTresorerieId === activeTr?.id),
    [activeTr?.id, bundle.lignesReleve]
  );

  const comptaTrRows = useMemo(() => {
    if (!activeTr) return [];
    const matchedIds = new Set(bundle.lignesReleve.map((r) => r.rapprocheeLigneId).filter(Boolean));
    return bundle.lignes
      .filter((l) => l.compteId === activeTr.compteId)
      .filter((l) => {
        const e = ecritureMap.get(l.ecritureId);
        return e && e.exerciceId === exercice.id && e.statut === 'validee';
      })
      .map((l) => ({
        ...l,
        ecriture: ecritureMap.get(l.ecritureId)!,
        dejaRapprochee: matchedIds.has(l.id),
      }));
  }, [activeTr, bundle.lignes, bundle.lignesReleve, ecritureMap, exercice.id]);

  // Répertoire Tiers calculé depuis les écritures validées
  const tiersStats = useMemo(() => {
    const map = new Map<string, { nom: string; debit: number; credit: number; ops: number }>();
    for (const l of bundle.lignes) {
      if (!l.tiersNom) continue;
      const e = ecritureMap.get(l.ecritureId);
      if (!e || e.exerciceId !== exercice.id || e.statut !== 'validee') continue;
      const cur = map.get(l.tiersNom) ?? { nom: l.tiersNom, debit: 0, credit: 0, ops: 0 };
      cur.debit += l.debit;
      cur.credit += l.credit;
      cur.ops += 1;
      map.set(l.tiersNom, cur);
    }
    return Array.from(map.values()).sort((a, b) => Math.abs(b.debit - b.credit) - Math.abs(a.debit - a.credit));
  }, [bundle.lignes, ecritureMap, exercice.id]);

  const matchedCount = releveRows.filter((r) => Boolean(r.rapprocheeLigneId)).length;
  const releveTotal = releveRows.reduce((s, r) => s + r.montant, 0);
  const comptaTotal = comptaTrRows.reduce((s, c) => s + c.debit - c.credit, 0);
  const ecartRapprochement = releveTotal - comptaTotal;

  const handleImportReleveCsv = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !activeTr) return;
    const text = await file.text();
    const rows: Array<{ dateOperation: string; libelle: string; montant: number }> = [];
    for (const line of text.split(/\r?\n/).slice(0, 500)) {
      if (!line.trim()) continue;
      const sep = line.includes(';') ? ';' : line.includes('\t') ? '\t' : ',';
      const cols = line.split(sep).map((c) => c.trim().replace(/^"|"$/g, ''));
      const m = Number((cols[2] ?? '').replace(/\s/g, '').replace(',', '.'));
      if (/^\d{4}-\d{2}-\d{2}/.test(cols[0] ?? '') && cols[1] && !Number.isNaN(m) && m !== 0) {
        rows.push({ dateOperation: cols[0].slice(0, 10), libelle: cols[1], montant: Math.round(m) });
      }
    }
    try {
      const res = await api.importReleve(bundle.dossier.id, activeTr.id, rows);
      await onRefresh();
      onNotify(`${res.ajoutes} opération(s) importée(s), ${res.doublons} doublon(s) ignoré(s).`, 'success');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Import du relevé impossible', 'error');
    }
    e.target.value = '';
  };

  const handleAutoMatch = async () => {
    let count = 0;
    const unmatchedReleves = releveRows.filter((r) => !r.rapprocheeLigneId);
    const availableCompta = comptaTrRows.filter((c) => !c.dejaRapprochee);
    for (const rel of unmatchedReleves) {
      const exactMatches = availableCompta.filter((c) => c.debit - c.credit === rel.montant);
      if (exactMatches.length === 1) {
        try {
          await api.rapprocher(bundle.dossier.id, rel.id, exactMatches[0].id);
          count++;
        } catch {
          // ignore
        }
      }
    }
    await onRefresh();
    onNotify(
      count > 0 ? `${count} rapprochement(s) effectué(s).` : 'Aucun rapprochement évident trouvé.',
      count > 0 ? 'success' : 'info'
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <div className="text-[11.5px] font-bold tracking-wider uppercase text-[#0d7a68] dark:text-[#42c6ae] mb-1">
            Trésorerie
          </div>
          <h1 className="font-display text-[clamp(2rem,4vw,3rem)] leading-[1.05] tracking-tight font-bold text-[var(--color-text)]">
            <span className="font-light">Lettrage et</span> rapprochement
          </h1>
          </div>
      </div>

      <GlassTabs
        value={tab}
        onChange={setTab}
        tabs={[
          { id: 'lettrage', label: 'Lettrage des comptes', count: lignesLettrage.length },
          { id: 'rapprochement', label: 'Rapprochement bancaire', count: releveRows.length },
          { id: 'tiers', label: 'Clients et fournisseurs', count: tiersStats.length },
        ]}
      />

      {tab === 'lettrage' && (
        <div className="space-y-5">
          <GlassSurface level={1} className="p-4 flex flex-wrap items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-3 flex-1">
              <div className="min-w-[280px]">
                <AccountSelect
                  comptes={bundle.comptes}
                  filterFn={(c) => c.lettrable || c.classe === 4}
                  value={lettrageCompteId}
                  onChange={(id) => {
                    setLettrageCompteId(id);
                    setSelectedIds([]);
                  }}
                />
              </div>
              <div className="w-44">
                <GlassSelect
                  label="Filtre"
                  value={filterLettrage}
                  onChange={(e) => setFilterLettrage(e.target.value as typeof filterLettrage)}
                >
                  <option value="a_lettrer">À lettrer</option>
                  <option value="lettrees">Lettrées</option>
                  <option value="toutes">Toutes</option>
                </GlassSelect>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <span className="text-[13px] text-[var(--color-text-muted)] font-mono-num">
                Sélection ({selectedIds.length}) :{' '}
                <strong
                  className={
                    selectedBalance === 0 && selectedIds.length >= 2
                      ? 'text-[#0d7a68] dark:text-[#42c6ae]'
                      : 'text-[var(--color-text)]'
                  }
                >
                  {formatMontant(selectedBalance)}
                </strong>
              </span>
              <GlassButton
                variant="mint"
                size="sm"
                disabled={selectedIds.length < 2 || selectedBalance !== 0}
                onClick={async () => {
                  try {
                    const res = await api.lettrer(bundle.dossier.id, lettrageCompteId, selectedIds);
                    setSelectedIds([]);
                    await onRefresh();
                    onNotify(`Lignes lettrées sous le code ${res.code}.`, 'success');
                  } catch (err) {
                    onNotify(err instanceof Error ? err.message : 'Erreur', 'error');
                  }
                }}
              >
                <LettrageIcon className="w-4 h-4" />
                <span>Lettrer la sélection</span>
              </GlassButton>
            </div>
          </GlassSurface>

          {suggestionsLettrage.length > 0 && (
            <GlassSurface level={1} className="p-5 space-y-3 border-[#0d7a68]/30 bg-[#e2f6f2]/50 dark:bg-[#42c6ae]/10">
              <div className="flex items-center gap-2 text-[13px] font-bold text-[#0d7a68] dark:text-[#42c6ae]">
                <SuggestionIcon className="w-4 h-4" />
                <span>Propositions de lettrage ({suggestionsLettrage.length})</span>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {suggestionsLettrage.map((s, idx) => (
                  <div
                    key={idx}
                    className="rounded-[14px] bg-[var(--color-surface-solid)] border border-[var(--color-border)] p-3.5 flex items-center justify-between gap-3"
                  >
                    <div className="text-[13px] min-w-0">
                      <div className="font-semibold text-[var(--color-text)] truncate">{s.motif}</div>
                      <div className="text-[12px] font-mono-num text-[var(--color-text-muted)]">
                        {s.ligneIds.length} lignes · {formatMontant(s.montant)} {bundle.dossier.deviseCode}
                      </div>
                    </div>
                    <GlassButton
                      variant="blue"
                      size="sm"
                      onClick={async () => {
                        const res = await api.lettrer(bundle.dossier.id, lettrageCompteId, s.ligneIds);
                        await onRefresh();
                        onNotify(`Lettrage ${res.code} appliqué.`, 'success');
                      }}
                    >
                      Appliquer
                    </GlassButton>
                  </div>
                ))}
              </div>
            </GlassSurface>
          )}

          <GlassSurface level={1} className="overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-[13px]">
                <thead className="bg-[var(--color-surface-sunken)] border-b border-[var(--color-border)] text-[11px] font-semibold uppercase tracking-wider text-[var(--color-text-muted)]">
                  <tr>
                    <th scope="col" className="w-10 px-4 py-3" aria-label="Sélection" />
                    <th scope="col" className="text-left px-3 py-3">Date</th>
                    <th scope="col" className="text-left px-3 py-3">Réf.</th>
                    <th scope="col" className="text-left px-3 py-3">Libellé</th>
                    <th scope="col" className="text-left px-3 py-3">Tiers</th>
                    <th scope="col" className="text-right px-3 py-3">Débit</th>
                    <th scope="col" className="text-right px-3 py-3">Crédit</th>
                    <th scope="col" className="text-right px-4 py-3">Lettrage</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--color-border)]/70">
                  {lignesLettrage.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="px-4 py-8 text-center text-[var(--color-text-muted)]">
                        Aucune ligne avec ce filtre.
                      </td>
                    </tr>
                  ) : (
                    lignesLettrage.map((l) => {
                      const e = ecritureMap.get(l.ecritureId);
                      const checked = selectedIds.includes(l.id);
                      return (
                        <tr key={l.id} className="hover:bg-[#0b4878]/5 dark:hover:bg-white/5">
                          <td className="px-4 py-2.5">
                            {!l.lettrageCode && (
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={(ev) =>
                                  setSelectedIds((prev) =>
                                    ev.target.checked ? [...prev, l.id] : prev.filter((x) => x !== l.id)
                                  )
                                }
                                className="w-4 h-4 accent-[#42c6ae]"
                              />
                            )}
                          </td>
                          <td className="px-3 py-2.5 font-mono-num text-[var(--color-text)]">
                            {formatDateFr(e?.datePiece)}
                          </td>
                          <td className="px-3 py-2.5 text-[var(--color-text-muted)]">{e?.reference ?? '—'}</td>
                          <td className="px-3 py-2.5 font-medium text-[var(--color-text)]">{e?.libelle}</td>
                          <td className="px-3 py-2.5 text-[var(--color-text-muted)]">{l.tiersNom ?? '—'}</td>
                          <td className="px-3 py-2.5 num font-mono-num text-[var(--color-text)]">
                            {l.debit > 0 ? formatMontant(l.debit) : '—'}
                          </td>
                          <td className="px-3 py-2.5 num font-mono-num text-[var(--color-text)]">
                            {l.credit > 0 ? formatMontant(l.credit) : '—'}
                          </td>
                          <td className="px-4 py-2.5 text-right">
                            {l.lettrageCode ? (
                              <button
                                type="button"
                                onClick={async () => {
                                  await api.delettrer(bundle.dossier.id, lettrageCompteId, l.lettrageCode!);
                                  await onRefresh();
                                  onNotify(`Code ${l.lettrageCode} délettré.`, 'info');
                                }}
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#e2f6f2] dark:bg-[#42c6ae]/20 text-[#0d7a68] dark:text-[#42c6ae] font-mono-num font-bold text-[12px] hover:bg-[#fdecec] hover:text-[#c21f29] cursor-pointer"
                                title="Cliquer pour délettrer"
                              >
                                {l.lettrageCode}
                              </button>
                            ) : (
                              '—'
                            )}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </GlassSurface>
        </div>
      )}

      {tab === 'rapprochement' && (
        <div className="space-y-5">
          {/* Jauge synthétique du rapprochement */}
          <GlassSurface level={1} className="p-4 flex flex-wrap items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-4">
              <div>
                <div className="text-[11px] uppercase tracking-wider font-semibold text-[var(--color-text-muted)]">
                  Solde relevé
                </div>
                <div className="font-mono-num font-bold text-[16px] text-[var(--color-text)]">
                  {formatMontant(releveTotal, true)} {bundle.dossier.deviseCode}
                </div>
              </div>
              <div>
                <div className="text-[11px] uppercase tracking-wider font-semibold text-[var(--color-text-muted)]">
                  Solde comptable
                </div>
                <div className="font-mono-num font-bold text-[16px] text-[var(--color-text)]">
                  {formatMontant(comptaTotal, true)} {bundle.dossier.deviseCode}
                </div>
              </div>
              <div>
                <div className="text-[11px] uppercase tracking-wider font-semibold text-[var(--color-text-muted)]">
                  Écart résiduel
                </div>
                <div
                  className={`font-mono-num font-bold text-[16px] ${
                    ecartRapprochement === 0
                      ? 'text-[#0d7a68] dark:text-[#42c6ae]'
                      : 'text-[#c21f29] dark:text-[#f23436]'
                  }`}
                >
                  {formatMontant(ecartRapprochement, true)} {bundle.dossier.deviseCode}
                </div>
              </div>
            </div>
            <GlassBadge tone={matchedCount === releveRows.length && releveRows.length > 0 ? 'mint' : 'blue'}>
              {matchedCount} / {releveRows.length} opérations rapprochées
            </GlassBadge>
          </GlassSurface>

          <GlassSurface level={1} className="p-4 flex flex-wrap items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-3">
              <div className="w-64">
                <GlassSelect
                  label="Compte de trésorerie"
                  value={activeTr?.id ?? ''}
                  onChange={(e) => setActiveTrId(e.target.value)}
                >
                  {bundle.comptesTresorerie.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.nom} ({t.referenceIban})
                    </option>
                  ))}
                </GlassSelect>
              </div>

              <label className="inline-flex items-center gap-2 h-11 px-4 rounded-full liquid-glass-2 liquid-rim text-[13px] font-semibold text-[var(--color-text)] cursor-pointer">
                <ImportIcon className="w-4 h-4 text-[#0b4878] dark:text-[#42c6ae]" />
                <span>Importer un relevé CSV</span>
                <input type="file" accept=".csv,.txt" onChange={handleImportReleveCsv} className="sr-only" />
              </label>

              <GlassButton variant="mint" size="sm" onClick={handleAutoMatch}>
                <SuggestionIcon className="w-4 h-4" />
                <span>Rapprocher les évidents</span>
              </GlassButton>
            </div>

            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (!newTrNom.trim() || !newTrCompteId) return;
                await api.createTresorerie(bundle.dossier.id, {
                  compteId: newTrCompteId,
                  journalId: bundle.journaux.find((j) => j.type === 'banque')?.id ?? bundle.journaux[0].id,
                  type: 'banque',
                  nom: newTrNom.trim(),
                  referenceIban: 'IBAN-OHADA',
                });
                setNewTrNom('');
                await onRefresh();
                onNotify('Compte de trésorerie ajouté.', 'success');
              }}
              className="flex items-center gap-2"
            >
              <div className="w-48">
                <GlassInput
                  label="Nouveau compte banque"
                  value={newTrNom}
                  onChange={(e) => setNewTrNom(e.target.value)}
                />
              </div>
              <GlassButton type="submit" variant="blue" size="sm">
                <PlusIcon className="w-4 h-4" />
                <span>Ajouter</span>
              </GlassButton>
            </form>
          </GlassSurface>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <GlassSurface level={1} className="overflow-hidden">
              <div className="px-5 py-3.5 bg-[#082b4f] text-white font-display font-bold text-[14.5px] flex items-center gap-2">
                <BanqueIcon className="w-4 h-4 text-[#42c6ae]" />
                <span>Relevé bancaire ({releveRows.length})</span>
              </div>
              <div className="divide-y divide-[var(--color-border)]/70">
                {releveRows.map((r) => (
                  <div
                    key={r.id}
                    onClick={() => !r.rapprocheeLigneId && setSelectedReleveId(r.id)}
                    className={`p-3.5 flex items-center justify-between gap-3 transition-colors ${
                      r.rapprocheeLigneId
                        ? 'bg-[#e2f6f2]/45 dark:bg-[#42c6ae]/10'
                        : selectedReleveId === r.id
                        ? 'bg-[#e6eff7] dark:bg-[#0b4878]/50 cursor-pointer'
                        : 'hover:bg-[#0b4878]/5 dark:hover:bg-white/5 cursor-pointer'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="text-[12px] font-mono-num text-[var(--color-text-muted)]">
                        {formatDateFr(r.dateOperation)}
                      </div>
                      <div className="text-[13.5px] font-medium text-[var(--color-text)] truncate">{r.libelle}</div>
                    </div>
                    <div className="flex items-center gap-3 shrink-0">
                      <span
                        className={`font-mono-num font-bold text-[13.5px] ${
                          r.montant >= 0
                            ? 'text-[#0d7a68] dark:text-[#42c6ae]'
                            : 'text-[#c21f29] dark:text-[#f23436]'
                        }`}
                      >
                        {formatMontant(r.montant, true)}
                      </span>
                      {r.rapprocheeLigneId ? (
                        <button
                          type="button"
                          onClick={async (ev) => {
                            ev.stopPropagation();
                            await api.annulerRapprochement(bundle.dossier.id, r.id);
                            await onRefresh();
                          }}
                          className="text-[11.5px] font-semibold text-[#0d7a68] dark:text-[#42c6ae] hover:text-[#c21f29] cursor-pointer"
                        >
                          Rapprochée (annuler)
                        </button>
                      ) : (
                        <span className="text-[11.5px] font-semibold text-[var(--color-text-muted)]">
                          {selectedReleveId === r.id ? 'Sélectionnée' : 'À rapprocher'}
                        </span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </GlassSurface>

            <GlassSurface level={1} className="overflow-hidden">
              <div className="px-5 py-3.5 bg-[#082b4f] text-white font-display font-bold text-[14.5px] flex items-center gap-2">
                <LettrageIcon className="w-4 h-4 text-[#42c6ae]" />
                <span>Écritures comptables du compte ({comptaTrRows.length})</span>
              </div>
              <div className="divide-y divide-[var(--color-border)]/70">
                {comptaTrRows.map((c) => {
                  const sens = c.debit - c.credit;
                  return (
                    <div key={c.id} className="p-3.5 flex items-center justify-between gap-3 hover:bg-[#0b4878]/5 dark:hover:bg-white/5">
                      <div className="min-w-0">
                        <div className="text-[12px] font-mono-num text-[var(--color-text-muted)]">
                          {formatDateFr(c.ecriture.datePiece)} · N° {c.ecriture.numero}
                        </div>
                        <div className="text-[13.5px] font-medium text-[var(--color-text)] truncate">
                          {c.ecriture.libelle}
                        </div>
                      </div>
                      <div className="flex items-center gap-2.5 shrink-0">
                        <span
                          className={`font-mono-num font-bold text-[13.5px] ${
                            sens >= 0 ? 'text-[#0d7a68] dark:text-[#42c6ae]' : 'text-[#c21f29] dark:text-[#f23436]'
                          }`}
                        >
                          {formatMontant(sens, true)}
                        </span>
                        {c.dejaRapprochee ? (
                          <GlassBadge tone="mint">
                            <SuccesIcon className="w-3 h-3" />
                            <span>Rapprochée</span>
                          </GlassBadge>
                        ) : selectedReleveId ? (
                          <GlassButton
                            variant="blue"
                            size="sm"
                            onClick={async () => {
                              try {
                                await api.rapprocher(bundle.dossier.id, selectedReleveId, c.id);
                                setSelectedReleveId(null);
                                await onRefresh();
                                onNotify('Rapprochement effectué.', 'success');
                              } catch (err) {
                                onNotify(err instanceof Error ? err.message : 'Erreur', 'error');
                              }
                            }}
                          >
                            Associer
                          </GlassButton>
                        ) : (
                          <button
                            type="button"
                            onClick={async () => {
                              await api.pointerLigne(bundle.dossier.id, c.id, !c.pointee);
                              await onRefresh();
                            }}
                            className={`h-8 px-3 rounded-full text-[11.5px] font-semibold border cursor-pointer ${
                              c.pointee
                                ? 'bg-[#e2f6f2] dark:bg-[#42c6ae]/20 text-[#0d7a68] dark:text-[#42c6ae] border-[#0d7a68]/30'
                                : 'bg-[var(--color-surface-solid)] text-[var(--color-text-muted)] border-[var(--color-border)]'
                            }`}
                          >
                            {c.pointee ? 'Pointée' : 'Pointer'}
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </GlassSurface>
          </div>
        </div>
      )}

      {tab === 'tiers' && (
        <GlassSurface level={1} className="overflow-hidden">
          <div className="px-5 py-4 border-b border-[var(--color-border)] flex items-center gap-2.5">
            <ClientIcon className="w-5 h-5 text-[#0b4878] dark:text-[#42c6ae]" />
            <h2 className="font-display text-[17px] font-bold text-[var(--color-text)]">
              Situation consolidée des tiers ({tiersStats.length})
            </h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-[13.5px]">
              <thead className="bg-[var(--color-surface-sunken)] border-b border-[var(--color-border)] text-[11px] font-semibold uppercase tracking-wider text-[var(--color-text-muted)]">
                <tr>
                  <th className="text-left px-5 py-3">Tiers</th>
                  <th className="text-right px-4 py-3">Opérations</th>
                  <th className="text-right px-4 py-3">Total Débit</th>
                  <th className="text-right px-4 py-3">Total Crédit</th>
                  <th className="text-right px-5 py-3">Solde net</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--color-border)]/70">
                {tiersStats.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-5 py-8 text-center text-[var(--color-text-muted)]">
                      Aucun tiers sur cet exercice.
                    </td>
                  </tr>
                ) : (
                  tiersStats.map((t) => {
                    const solde = t.debit - t.credit;
                    return (
                      <tr key={t.nom} className="hover:bg-[#0b4878]/5 dark:hover:bg-white/5">
                        <td className="px-5 py-3 font-semibold text-[var(--color-text)]">{t.nom}</td>
                        <td className="px-4 py-3 num font-mono-num text-[var(--color-text-muted)]">{t.ops}</td>
                        <td className="px-4 py-3 num font-mono-num text-[var(--color-text)]">
                          {formatMontant(t.debit)}
                        </td>
                        <td className="px-4 py-3 num font-mono-num text-[var(--color-text)]">
                          {formatMontant(t.credit)}
                        </td>
                        <td
                          className={`px-5 py-3 num font-mono-num font-bold ${
                            solde >= 0
                              ? 'text-[#0b4878] dark:text-[#42c6ae]'
                              : 'text-[#c21f29] dark:text-[#f23436]'
                          }`}
                        >
                          {formatMontant(solde, true)}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </GlassSurface>
      )}
    </div>
  );
}
