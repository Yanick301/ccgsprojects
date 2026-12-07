import React, { useEffect, useMemo, useState } from 'react';
import { api, type DossierBundle } from '../api';
import { AccountSelect } from '../components/AccountSelect';
import { calculerEquilibre, formatDateFr, formatMontant } from '../lib/accounting';
import type { Ecriture, Exercice } from '../lib/types';
import {
  GlassBadge,
  GlassButton,
  GlassDrawer,
  GlassGauge,
  GlassInput,
  GlassSelect,
  GlassSurface,
} from '../components/glass/GlassKit';
import {
  AideIcon,
  SuggestionIcon,
  EcritureIcon,
  HistoriqueIcon,
  PdfIcon,
  PieceIcon,
  PlusIcon,
  SuccesIcon,
  SyncIcon,
} from '../components/icons/ComptaIcons';

interface SaisiePageProps {
  bundle: DossierBundle;
  exercice: Exercice;
  selectedEcritureId: string | null;
  presetJournalCode?: string | null;
  onClearPresetJournal?: () => void;
  onClearSelected: () => void;
  onRefresh: () => Promise<void>;
  onNotify: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

interface DraftLine {
  key: string;
  compteId: string;
  tiersNom: string;
  libelle: string;
  debit: string;
  credit: string;
  echeance: string;
}

function emptyLine(idx: number): DraftLine {
  return {
    key: `line-${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 6)}`,
    compteId: '',
    tiersNom: '',
    libelle: '',
    debit: '',
    credit: '',
    echeance: '',
  };
}

export function SaisiePage({
  bundle,
  exercice,
  selectedEcritureId,
  presetJournalCode,
  onClearPresetJournal,
  onClearSelected,
  onRefresh,
  onNotify,
}: SaisiePageProps) {
  const [editingId, setEditingId] = useState<string | null>(null);
  // Champs vides au départ : aucun journal ni date présélectionnés.
  const [journalId, setJournalId] = useState<string>('');
  const [datePiece, setDatePiece] = useState<string>('');
  const [libelle, setLibelle] = useState('');
  const [reference, setReference] = useState('');
  const [lines, setLines] = useState<DraftLine[]>([emptyLine(1), emptyLine(2)]);
  const [saving, setSaving] = useState(false);
  const [showMemo, setShowMemo] = useState(false);
  const [pieceDrawerOpen, setPieceDrawerOpen] = useState(false);

  // Filtres sur le registre
  const [filterStatut, setFilterStatut] = useState<'toutes' | 'brouillon' | 'soumise' | 'validee'>('toutes');
  const [filterJournal, setFilterJournal] = useState<string>('tous');
  const [search, setSearch] = useState('');

  // Comptes proposés
  const [propLoading, setPropLoading] = useState(false);
  const [proposals, setProposals] = useState<
    Array<{ compteId: string; numero: string; libelle: string; confiance: number; justification: string }>
  >([]);

  const isClosed = exercice.statut === 'clos';
  const editingEcriture = useMemo(
    () => (editingId ? bundle.ecritures.find((e) => e.id === editingId) ?? null : null),
    [bundle.ecritures, editingId]
  );
  const isLocked = isClosed || editingEcriture?.statut === 'validee';

  useEffect(() => {
    if (!presetJournalCode) return;
    const match = bundle.journaux.find(
      (j) =>
        j.code.toUpperCase() === presetJournalCode.toUpperCase() ||
        (presetJournalCode === 'VT' && j.code.toUpperCase() === 'VE')
    );
    if (match) {
      setJournalId(match.id);
      setFilterJournal(match.id);
    }
    onClearPresetJournal?.();
  }, [presetJournalCode, bundle.journaux, onClearPresetJournal]);

  useEffect(() => {
    if (!selectedEcritureId) return;
    const e = bundle.ecritures.find((x) => x.id === selectedEcritureId);
    if (e) loadEcritureIntoForm(e);
    onClearSelected();
  }, [selectedEcritureId]);

  function loadEcritureIntoForm(e: Ecriture) {
    const ls = bundle.lignes.filter((l) => l.ecritureId === e.id);
    setEditingId(e.id);
    setJournalId(e.journalId);
    setDatePiece(e.datePiece);
    setLibelle(e.libelle);
    setReference(e.reference ?? '');
    setLines(
      ls.length >= 2
        ? ls.map((l, idx) => ({
            key: `edit-${l.id}-${idx}`,
            compteId: l.compteId,
            tiersNom: l.tiersNom ?? '',
            libelle: l.libelle ?? '',
            debit: l.debit > 0 ? String(l.debit) : '',
            credit: l.credit > 0 ? String(l.credit) : '',
            echeance: l.echeance ?? '',
          }))
        : [emptyLine(1), emptyLine(2)]
    );
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function resetForm() {
    setEditingId(null);
    setLibelle('');
    setReference('');
    setLines([emptyLine(1), emptyLine(2)]);
    setProposals([]);
  }

  const numericLines = useMemo(
    () =>
      lines.map((l) => ({
        compteId: l.compteId,
        tiersNom: l.tiersNom || null,
        libelle: l.libelle || null,
        debit: Number(l.debit.replace(/\s/g, '')) || 0,
        credit: Number(l.credit.replace(/\s/g, '')) || 0,
        echeance: l.echeance || null,
      })),
    [lines]
  );

  const equilibre = useMemo(() => calculerEquilibre(numericLines), [numericLines]);

  const handleSave = async (valider: boolean) => {
    if (isLocked) return;
    if (!journalId || !datePiece) {
      onNotify('Choisissez le journal et la date de la pièce.', 'error');
      return;
    }
    setSaving(true);
    try {
      await api.saveEcriture(bundle.dossier.id, {
        ecritureId: editingId ?? undefined,
        exerciceId: exercice.id,
        journalId,
        datePiece,
        libelle,
        reference: reference || null,
        valider,
        lignes: numericLines,
      });
      await onRefresh();
      onNotify(valider ? 'Écriture validée et numérotée.' : 'Brouillon enregistré.', 'success');
      resetForm();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Enregistrement impossible', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleProposer = async () => {
    if (!libelle.trim()) {
      onNotify("Saisissez d'abord un libellé pour obtenir des comptes proposés.", 'info');
      return;
    }
    setPropLoading(true);
    try {
      const res = await api.proposerComptes(bundle.dossier.id, libelle);
      setProposals(res.propositions);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Proposition indisponible', 'error');
    } finally {
      setPropLoading(false);
    }
  };

  const journalMap = useMemo(() => new Map(bundle.journaux.map((j) => [j.id, j])), [bundle.journaux]);
  const lineTotals = useMemo(() => {
    const m = new Map<string, number>();
    for (const l of bundle.lignes) {
      m.set(l.ecritureId, (m.get(l.ecritureId) ?? 0) + l.debit);
    }
    return m;
  }, [bundle.lignes]);

  const filteredEcritures = useMemo(() => {
    const q = search.trim().toLowerCase();
    return bundle.ecritures
      .filter((e) => e.exerciceId === exercice.id)
      .filter((e) => (filterStatut === 'toutes' ? true : e.statut === filterStatut))
      .filter((e) => (filterJournal === 'tous' ? true : e.journalId === filterJournal))
      .filter((e) =>
        !q
          ? true
          : e.libelle.toLowerCase().includes(q) ||
            (e.reference ?? '').toLowerCase().includes(q) ||
            String(e.numero ?? '').includes(q)
      )
      .sort((a, b) => b.datePiece.localeCompare(a.datePiece) || (b.numero ?? 999999) - (a.numero ?? 999999));
  }, [bundle.ecritures, exercice.id, filterJournal, filterStatut, search]);

  const linkedPieces = useMemo(
    () => (editingId ? bundle.pieces.filter((p) => p.ecritureId === editingId) : []),
    [bundle.pieces, editingId]
  );

  return (
    <div className="space-y-6 pb-20">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <div className="text-[11.5px] font-bold tracking-wider uppercase text-[#0d7a68] dark:text-[#42c6ae] mb-1">
            Écritures
          </div>
          <h1 className="font-display text-[clamp(2rem,4vw,3rem)] leading-[1.05] tracking-tight font-bold text-[var(--color-text)]">
            <span className="font-light">Saisie des</span> écritures
          </h1>
          </div>
        <div className="flex flex-wrap items-center gap-2">
          <GlassButton
            variant="glass"
            size="sm"
            onClick={() =>
              api
                .downloadFile(
                  `/api/dossiers/${bundle.dossier.id}/export/ecritures?exerciceId=${exercice.id}&format=pdf`,
                  'journal-ecritures.pdf'
                )
                .catch((err) => onNotify(err instanceof Error ? err.message : 'Export impossible', 'error'))
            }
          >
            <PdfIcon className="w-4 h-4" />
            <span>Journal PDF</span>
          </GlassButton>
          {editingId && (
            <GlassButton variant="glass" size="sm" onClick={() => setPieceDrawerOpen(true)}>
              <PieceIcon className="w-4 h-4" />
              <span>Pièces ({linkedPieces.length})</span>
            </GlassButton>
          )}
          {editingId && (
            <GlassButton variant="mint" size="sm" onClick={resetForm}>
              <PlusIcon className="w-4 h-4" />
              <span>Nouvelle écriture</span>
            </GlassButton>
          )}
        </div>
      </div>

      {/* Formulaire de saisie Liquid Glass */}
      <GlassSurface level={2} className="p-5 sm:p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <EcritureIcon className="w-5 h-5 text-[#0b4878] dark:text-[#42c6ae]" />
            <h2 className="font-display text-[17px] font-bold text-[var(--color-text)]">
              {editingEcriture
                ? editingEcriture.statut === 'validee'
                  ? `Pièce validée N° ${editingEcriture.numero} (intangible)`
                  : 'Modifier le brouillon'
                : 'Nouvelle écriture'}
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <GlassButton variant="glass" size="sm" onClick={() => setShowMemo((v) => !v)}>
              <AideIcon className="w-4 h-4" />
              <span>{showMemo ? 'Masquer le rappel' : 'Rappel débit et crédit'}</span>
            </GlassButton>

            {!isLocked && (
              <GlassButton variant="mint" size="sm" onClick={handleProposer} disabled={propLoading}>
                <SuggestionIcon className="w-4 h-4" />
                <span>{propLoading ? 'Recherche…' : 'Proposer un compte'}</span>
              </GlassButton>
            )}
          </div>
        </div>

        {showMemo && (
          <div className="rounded-[16px] border border-[var(--color-border)] bg-[var(--color-surface-sunken)] px-4 py-3 text-[12.5px] text-[var(--color-text-muted)]">
            <strong className="text-[var(--color-text)]">Rappel :</strong>{' '}
            Au <strong>débit</strong> : achats (classe 6), biens durables (classe 2), entrées en banque ou en caisse (classe 5), créances clients (41).{' '}
            Au <strong>crédit</strong> : ventes et subventions (classe 7), dettes fournisseurs (40), sorties de trésorerie (classe 5).
          </div>
        )}

        {/* En-tête de pièce sans aucun texte exemple */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <GlassSelect
            label="Journal"
            disabled={isLocked}
            value={journalId}
            onChange={(e) => setJournalId(e.target.value)}
          >
            <option value="" disabled />
            {bundle.journaux
              .filter((j) => j.actif)
              .map((j) => (
                <option key={j.id} value={j.id}>
                  {j.code} · {j.libelle}
                </option>
              ))}
          </GlassSelect>

          <GlassInput
            label="Date de pièce"
            type="date"
            disabled={isLocked}
            min={exercice.debut}
            max={exercice.fin}
            value={datePiece}
            onChange={(e) => setDatePiece(e.target.value)}
          />

          <GlassInput
            label="Référence pièce"
            disabled={isLocked}
            value={reference}
            onChange={(e) => setReference(e.target.value)}
          />

          <GlassInput
            label="Libellé général"
            required
            disabled={isLocked}
            value={libelle}
            onChange={(e) => setLibelle(e.target.value)}
          />
        </div>

        {proposals.length > 0 && (
          <div className="rounded-[16px] border border-[#0d7a68]/30 bg-[#e2f6f2]/60 dark:bg-[#42c6ae]/12 p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-[12.5px] font-bold text-[#0d7a68] dark:text-[#42c6ae]">
                <SuggestionIcon className="w-4 h-4" />
                <span>Comptes proposés (à vérifier avant de valider)</span>
              </div>
              <span className="text-[11.5px] text-[var(--color-text-muted)]">D’après vos écritures précédentes</span>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
              {proposals.map((p) => (
                <button
                  key={p.compteId}
                  type="button"
                  onClick={() => {
                    const targetIdx = lines.findIndex((l) => !l.compteId);
                    const idx = targetIdx >= 0 ? targetIdx : 0;
                    setLines((prev) =>
                      prev.map((l, i) => (i === idx ? { ...l, compteId: p.compteId } : l))
                    );
                    setProposals([]);
                  }}
                  className="text-left p-3 rounded-[12px] bg-[var(--color-surface-solid)] border border-[var(--color-border)] hover:border-[#42c6ae] transition-colors cursor-pointer"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono-num font-bold text-[#0b4878] dark:text-[#42c6ae] text-[13px]">
                      {p.numero}
                    </span>
                    <span className="text-[11px] font-semibold text-[#0d7a68] dark:text-[#42c6ae]">
                      {p.confiance} %
                    </span>
                  </div>
                  <div className="text-[12.5px] font-medium text-[var(--color-text)] truncate">{p.libelle}</div>
                  <div className="text-[11.5px] text-[var(--color-text-muted)] mt-0.5 line-clamp-2">
                    {p.justification}
                  </div>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Grille multi-lignes */}
        <div className="overflow-x-auto border border-[var(--color-border)] rounded-[16px]">
          <table className="w-full text-[13px]">
            <thead className="bg-[var(--color-surface-sunken)] border-b border-[var(--color-border)] text-[11px] font-semibold uppercase tracking-wider text-[var(--color-text-muted)]">
              <tr>
                <th scope="col" className="text-left px-3 py-2.5 min-w-[260px]">Compte</th>
                <th scope="col" className="text-left px-2 py-2.5 min-w-[140px]">Tiers</th>
                <th scope="col" className="text-left px-2 py-2.5 min-w-[180px]">Libellé ligne</th>
                <th scope="col" className="text-right px-2 py-2.5 w-36">Débit ({bundle.dossier.deviseCode})</th>
                <th scope="col" className="text-right px-2 py-2.5 w-36">Crédit ({bundle.dossier.deviseCode})</th>
                <th scope="col" className="w-12 px-2 py-2.5" aria-label="Action" />
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--color-border)]/70 bg-[var(--color-surface-solid)]">
              {lines.map((line, idx) => (
                <tr key={line.key}>
                  <td className="px-3 py-2">
                    <AccountSelect
                      comptes={bundle.comptes}
                      value={line.compteId}
                      disabled={isLocked}
                      ariaLabel={`Compte ligne ${idx + 1}`}
                      onChange={(cid) =>
                        setLines((prev) => prev.map((l) => (l.key === line.key ? { ...l, compteId: cid } : l)))
                      }
                    />
                  </td>
                  <td className="px-2 py-2">
                    <input
                      type="text"
                      disabled={isLocked}
                      value={line.tiersNom}
                      aria-label={`Tiers ligne ${idx + 1}`}
                      onChange={(e) =>
                        setLines((prev) => prev.map((l) => (l.key === line.key ? { ...l, tiersNom: e.target.value } : l)))
                      }
                      className="w-full h-10 px-2.5 rounded-[10px] border border-[var(--color-border-input)] bg-transparent text-[13px] text-[var(--color-text)] disabled:opacity-60 focus:outline-none focus:border-[#42c6ae]"
                    />
                  </td>
                  <td className="px-2 py-2">
                    <input
                      type="text"
                      disabled={isLocked}
                      value={line.libelle}
                      aria-label={`Libellé ligne ${idx + 1}`}
                      onChange={(e) =>
                        setLines((prev) => prev.map((l) => (l.key === line.key ? { ...l, libelle: e.target.value } : l)))
                      }
                      className="w-full h-10 px-2.5 rounded-[10px] border border-[var(--color-border-input)] bg-transparent text-[13px] text-[var(--color-text)] disabled:opacity-60 focus:outline-none focus:border-[#42c6ae]"
                    />
                  </td>
                  <td className="px-2 py-2">
                    <input
                      type="number"
                      min={0}
                      disabled={isLocked}
                      value={line.debit}
                      aria-label={`Débit ligne ${idx + 1}`}
                      onChange={(e) =>
                        setLines((prev) =>
                          prev.map((l) =>
                            l.key === line.key ? { ...l, debit: e.target.value, credit: e.target.value ? '' : l.credit } : l
                          )
                        )
                      }
                      className="w-full h-10 px-2.5 rounded-[10px] border border-[var(--color-border-input)] bg-transparent text-[13px] text-[var(--color-text)] num font-mono-num disabled:opacity-60 focus:outline-none focus:border-[#42c6ae]"
                    />
                  </td>
                  <td className="px-2 py-2">
                    <input
                      type="number"
                      min={0}
                      disabled={isLocked}
                      value={line.credit}
                      aria-label={`Crédit ligne ${idx + 1}`}
                      onChange={(e) =>
                        setLines((prev) =>
                          prev.map((l) =>
                            l.key === line.key ? { ...l, credit: e.target.value, debit: e.target.value ? '' : l.debit } : l
                          )
                        )
                      }
                      className="w-full h-10 px-2.5 rounded-[10px] border border-[var(--color-border-input)] bg-transparent text-[13px] text-[var(--color-text)] num font-mono-num disabled:opacity-60 focus:outline-none focus:border-[#42c6ae]"
                    />
                  </td>
                  <td className="px-2 py-2 text-center">
                    {!isLocked && lines.length > 2 && (
                      <button
                        type="button"
                        onClick={() => setLines((prev) => prev.filter((l) => l.key !== line.key))}
                        aria-label={`Supprimer la ligne ${idx + 1}`}
                        className="px-2 py-1 rounded-md text-[12px] font-semibold text-[#c21f29] hover:bg-[#fdecec] dark:hover:bg-[#c21f29]/20 cursor-pointer"
                      >
                        Retirer
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Jauge d'équilibre liquide & totaux */}
        <div className="rounded-[22px] bg-[var(--color-surface-sunken)]/60 border border-[var(--color-border)] p-5 space-y-5">
          <GlassGauge debit={equilibre.totalDebit} credit={equilibre.totalCredit} />

          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-3">
              {!isLocked ? (
                <GlassButton
                  variant="glass"
                  size="sm"
                  onClick={() => setLines((prev) => [...prev, emptyLine(prev.length + 1)])}
                >
                  <PlusIcon className="w-4 h-4" />
                  <span>Ajouter une ligne</span>
                </GlassButton>
              ) : (
                <span className="text-[13px] text-[var(--color-text-muted)]">
                  Écriture verrouillée. Pour la corriger, utilisez « Extourner » dans la liste ci-dessous.
                </span>
              )}

            </div>

            <div className="flex flex-wrap items-center gap-4 ml-auto" aria-live="polite">
              <div className="flex items-center gap-4 text-[13.5px] font-mono-num">
                <div>
                  <span className="text-[var(--color-text-muted)] mr-1">Débit :</span>
                  <strong className="text-[var(--color-text)]">{formatMontant(equilibre.totalDebit)}</strong>
                </div>
                <div>
                  <span className="text-[var(--color-text-muted)] mr-1">Crédit :</span>
                  <strong className="text-[var(--color-text)]">{formatMontant(equilibre.totalCredit)}</strong>
                </div>
              </div>

              {!isLocked && (
                <div className="flex items-center gap-2">
                  <GlassButton variant="glass" size="sm" disabled={saving} onClick={() => handleSave(false)}>
                    Enregistrer en brouillon
                  </GlassButton>
                  <GlassButton
                    variant="mint"
                    size="sm"
                    disabled={saving || !equilibre.equilibre}
                    onClick={() => handleSave(true)}
                  >
                    <SuccesIcon className="w-4 h-4" />
                    <span>Valider l&apos;écriture</span>
                  </GlassButton>
                </div>
              )}
            </div>
          </div>
        </div>
      </GlassSurface>

      {/* Registre des écritures */}
      <GlassSurface level={1} className="overflow-hidden">
        <div className="p-5 border-b border-[var(--color-border)] flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-display text-[17px] font-bold text-[var(--color-text)]">
            Registre des écritures ({filteredEcritures.length})
          </h2>
          <div className="flex flex-wrap items-center gap-3">
            <div className="w-52">
              <GlassInput
                label="Filtrer libellé, réf ou N°"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
            <div className="w-48">
              <GlassSelect
                label="Journal"
                value={filterJournal}
                onChange={(e) => setFilterJournal(e.target.value)}
              >
                <option value="tous">Tous les journaux</option>
                {bundle.journaux.map((j) => (
                  <option key={j.id} value={j.id}>
                    {j.code} · {j.libelle}
                  </option>
                ))}
              </GlassSelect>
            </div>
            <div className="w-44">
              <GlassSelect
                label="Statut"
                value={filterStatut}
                onChange={(e) => setFilterStatut(e.target.value as typeof filterStatut)}
              >
                <option value="toutes">Tous les statuts</option>
                <option value="brouillon">Brouillons</option>
                <option value="soumise">Soumises</option>
                <option value="validee">Validées</option>
              </GlassSelect>
            </div>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-[13.5px]">
            <thead className="bg-[var(--color-surface-sunken)] border-b border-[var(--color-border)] text-[11px] font-semibold uppercase tracking-wider text-[var(--color-text-muted)]">
              <tr>
                <th scope="col" className="text-left px-4 py-3">N°</th>
                <th scope="col" className="text-left px-3 py-3">Date</th>
                <th scope="col" className="text-left px-3 py-3">Jnl</th>
                <th scope="col" className="text-left px-3 py-3">Réf.</th>
                <th scope="col" className="text-left px-3 py-3">Libellé</th>
                <th scope="col" className="text-left px-3 py-3">Statut</th>
                <th scope="col" className="text-right px-3 py-3">Montant</th>
                <th scope="col" className="text-right px-4 py-3">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--color-border)]/70">
              {filteredEcritures.map((e) => (
                <tr key={e.id} className="hover:bg-[#0b4878]/5 dark:hover:bg-white/5">
                  <td className="px-4 py-3 font-mono-num text-[var(--color-text-muted)]">{e.numero ?? '—'}</td>
                  <td className="px-3 py-3 font-mono-num text-[var(--color-text)]">{formatDateFr(e.datePiece)}</td>
                  <td className="px-3 py-3 font-mono-num font-bold text-[#0b4878] dark:text-[#42c6ae]">
                    {journalMap.get(e.journalId)?.code ?? 'OD'}
                  </td>
                  <td className="px-3 py-3 text-[var(--color-text-muted)]">{e.reference ?? '—'}</td>
                  <td className="px-3 py-3 font-medium text-[var(--color-text)]">
                    <button
                      type="button"
                      onClick={() => loadEcritureIntoForm(e)}
                      className="text-left hover:text-[#0b4878] dark:hover:text-[#42c6ae] hover:underline cursor-pointer"
                    >
                      {e.libelle}
                    </button>
                  </td>
                  <td className="px-3 py-3">
                    {e.statut === 'validee' ? (
                      <GlassBadge tone="mint">
                        <SuccesIcon className="w-3 h-3" />
                        <span>Validée</span>
                      </GlassBadge>
                    ) : e.statut === 'soumise' ? (
                      <GlassBadge tone="blue">
                        <HistoriqueIcon className="w-3 h-3" />
                        <span>Soumise</span>
                      </GlassBadge>
                    ) : (
                      <GlassBadge tone="neutral">Brouillon</GlassBadge>
                    )}
                  </td>
                  <td className="px-3 py-3 num font-mono-num font-semibold text-[var(--color-text)]">
                    {formatMontant(lineTotals.get(e.id) ?? 0)}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <div className="inline-flex items-center gap-1.5">
                      {e.statut === 'brouillon' && !isClosed && (
                        <button
                          type="button"
                          onClick={async () => {
                            await api.soumettreEcriture(bundle.dossier.id, e.id);
                            await onRefresh();
                            onNotify('Écriture soumise.', 'info');
                          }}
                          className="px-2 py-1 rounded-md text-[12px] font-semibold text-[#0b4878] dark:text-[#42c6ae] hover:bg-[#e6eff7] dark:hover:bg-white/10 cursor-pointer"
                        >
                          Soumettre
                        </button>
                      )}
                      {e.statut !== 'validee' && !isClosed && (
                        <button
                          type="button"
                          onClick={async () => {
                            try {
                              await api.validerEcriture(bundle.dossier.id, e.id);
                              await onRefresh();
                              onNotify('Écriture validée.', 'success');
                            } catch (err) {
                              onNotify(err instanceof Error ? err.message : 'Erreur', 'error');
                            }
                          }}
                          className="px-2 py-1 rounded-md text-[12px] font-semibold text-[#0d7a68] dark:text-[#42c6ae] hover:bg-[#e2f6f2] dark:hover:bg-[#42c6ae]/15 cursor-pointer"
                        >
                          Valider
                        </button>
                      )}
                      {!isClosed && (
                        <button
                          type="button"
                          onClick={async () => {
                            await api.dupliquerEcriture(bundle.dossier.id, e.id);
                            await onRefresh();
                            onNotify('Copie créée en brouillon.', 'success');
                          }}
                          className="px-2 py-1 rounded-md text-[12px] font-medium text-[var(--color-text-muted)] hover:bg-[var(--color-surface-sunken)] cursor-pointer"
                        >
                          Dupliquer
                        </button>
                      )}
                      {e.statut === 'validee' && !isClosed && (
                        <button
                          type="button"
                          onClick={async () => {
                            await api.extournerEcriture(bundle.dossier.id, e.id);
                            await onRefresh();
                            onNotify('Écriture extournée.', 'success');
                          }}
                          className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-[12px] font-semibold text-[#8a5a00] dark:text-[#f3c669] hover:bg-[#fff3d6] dark:hover:bg-[#f3c669]/15 cursor-pointer"
                        >
                          <SyncIcon className="w-3 h-3" />
                          <span>Extourner</span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() =>
                          api
                            .downloadFile(`/api/dossiers/${bundle.dossier.id}/export/fiche?ecritureId=${e.id}`, `fiche-${e.id}.pdf`)
                            .catch((err) => onNotify(err instanceof Error ? err.message : 'Export impossible', 'error'))
                        }
                        title="Fiche d'imputation PDF"
                        className="p-1.5 rounded-md text-[var(--color-text-muted)] hover:bg-[var(--color-surface-sunken)] cursor-pointer"
                      >
                        <PdfIcon className="w-4 h-4" />
                      </button>
                      {e.statut !== 'validee' && !isClosed && (
                        <button
                          type="button"
                          onClick={async () => {
                            await api.supprimerBrouillon(bundle.dossier.id, e.id);
                            await onRefresh();
                            onNotify('Brouillon supprimé.', 'info');
                          }}
                          className="px-2 py-1 rounded-md text-[12px] font-semibold text-[#c21f29] hover:bg-[#fdecec] dark:hover:bg-[#c21f29]/20 cursor-pointer"
                        >
                          Supprimer
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </GlassSurface>

      {/* Tiroir pièces justificatives de la pièce */}
      <GlassDrawer
        open={pieceDrawerOpen}
        onClose={() => setPieceDrawerOpen(false)}
        title="Pièces jointes"
        subtitle={editingEcriture ? editingEcriture.libelle : ''}
      >
        {linkedPieces.length === 0 ? (
          <p className="text-[13.5px] text-[var(--color-text-muted)]">
            Aucune pièce jointe à cette écriture. Ajoutez-les depuis la page Pièces comptables.
          </p>
        ) : (
          <div className="space-y-3">
            {linkedPieces.map((p) => (
              <GlassSurface key={p.id} level={1} className="p-3.5 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-[13.5px] font-semibold text-[var(--color-text)] truncate">{p.nomFichier}</div>
                  <div className="text-[11.5px] font-mono-num text-[var(--color-text-muted)]">
                    {Math.round(p.tailleOctets / 1024)} Ko · {p.typeMime}
                  </div>
                </div>
                <GlassBadge tone="mint">Jointe</GlassBadge>
              </GlassSurface>
            ))}
          </div>
        )}
      </GlassDrawer>
    </div>
  );
}
