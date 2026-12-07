import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeftRight,
  CheckCircle2,
  FileDown,
  SlidersHorizontal,
  Upload,
} from 'lucide-react';
import { api, type DossierBundle } from '../api';
import { formatDateFr, formatMontant } from '../lib/accounting';
import {
  analyserFichierBalance,
  analyserFichierEcritures,
  analyserFichierPlan,
  genererModeleCsv,
  suggererMappingJournaux,
  type ColumnMapping,
  type LogicielCompatible,
} from '../lib/interop';
import type { Exercice } from '../lib/types';
import { exporterExcel, xlsxVersTexte, type ExportExcelKind } from '../lib/excel';

export type ImportTab = 'ecritures' | 'balance' | 'plan' | 'exports';

interface ImportExportPageProps {
  bundle: DossierBundle;
  exercice: Exercice;
  initialTab?: ImportTab | null;
  onRefresh: () => Promise<void>;
  onNotify: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

const FORMAT_LABELS: Record<LogicielCompatible, string> = {
  auto: 'Détection du format',
  hypersoft: 'Hypersoft Comptabilité Révisée',
  perfecto: 'Perfecto SYSCOHADA',
  sage: 'Sage 100 / Saari',
  fec: 'FEC (18 colonnes)',
  comptaplus: 'COMPTA+ CSV',
  custom: 'CSV / TXT personnalisé',
};

const MAPPING_FIELDS: Array<{ key: keyof ColumnMapping; label: string }> = [
  { key: 'date', label: 'Date pièce' },
  { key: 'journal', label: 'Code journal' },
  { key: 'compte', label: 'N° Compte' },
  { key: 'tiers', label: 'Tiers / Auxiliaire' },
  { key: 'piece', label: 'N° Pièce / Réf.' },
  { key: 'libelle', label: 'Libellé' },
  { key: 'debit', label: 'Débit' },
  { key: 'credit', label: 'Crédit' },
  { key: 'sens', label: 'Sens (D/C)' },
  { key: 'montant', label: 'Montant unique' },
  { key: 'echeance', label: 'Échéance' },
];

function downloadCsvFile(filename: string, content: string) {
  const blob = new Blob(['\uFEFF' + content], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export function ImportExportPage({ bundle, exercice, initialTab, onRefresh, onNotify }: ImportExportPageProps) {
  const [tab, setTab] = useState<ImportTab>(initialTab || 'ecritures');

  useEffect(() => {
    if (initialTab) setTab(initialTab);
  }, [initialTab]);

  // Tab 1: Ecritures import state
  const [rawEcrText, setRawEcrText] = useState('');
  const [fileNameEcr, setFileNameEcr] = useState('');
  const [formatForce, setFormatForce] = useState<LogicielCompatible>('auto');
  const [mappingOverride, setMappingOverride] = useState<ColumnMapping>({});
  const [journalMapping, setJournalMapping] = useState<Record<string, string>>({});
  const [showMapping, setShowMapping] = useState(false);
  const [creerComptes, setCreerComptes] = useState(true);
  const [importingEcr, setImportingEcr] = useState(false);

  // Tab 2: Balance import state
  const [rawBalText, setRawBalText] = useState('');
  const [fileNameBal, setFileNameBal] = useState('');
  const [balJournalCode, setBalJournalCode] = useState(
    () => bundle.journaux.find((j) => j.type === 'a_nouveaux')?.code ?? 'OD'
  );
  const [balDate, setBalDate] = useState(exercice.debut);
  const [balCreerComptes, setBalCreerComptes] = useState(true);
  const [importingBal, setImportingBal] = useState(false);

  // Tab 3: Plan comptable import state
  const [rawPlanText, setRawPlanText] = useState('');
  const [fileNamePlan, setFileNamePlan] = useState('');
  const [importingPlan, setImportingPlan] = useState(false);

  // Tab 4: Exports options
  const [inclureBrouillonsExport, setInclureBrouillonsExport] = useState(false);

  const existingJournalCodes = useMemo(
    () => bundle.journaux.filter((j) => j.actif).map((j) => j.code),
    [bundle.journaux]
  );

  const analyseEcr = useMemo(() => {
    if (!rawEcrText.trim()) return null;
    return analyserFichierEcritures(rawEcrText, {
      format: formatForce,
      mappingOverride,
      journalMapping,
    });
  }, [rawEcrText, formatForce, mappingOverride, journalMapping]);

  const analyseBal = useMemo(() => {
    if (!rawBalText.trim()) return null;
    return analyserFichierBalance(rawBalText);
  }, [rawBalText]);

  const analysePlan = useMemo(() => {
    if (!rawPlanText.trim()) return null;
    return analyserFichierPlan(rawPlanText);
  }, [rawPlanText]);

  const handleLoadEcrituresText = (text: string, name: string, forced: LogicielCompatible = 'auto') => {
    setRawEcrText(text);
    setFileNameEcr(name);
    setFormatForce(forced);
    setMappingOverride({});
    const initial = analyserFichierEcritures(text, { format: forced });
    setJournalMapping(suggererMappingJournaux(initial.journalCodesDetectes, existingJournalCodes));
  };

  const handleFileEcritures = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = /\.xlsx$/i.test(file.name) ? await xlsxVersTexte(file).catch((err) => { onNotify(err instanceof Error ? err.message : 'Lecture du fichier Excel impossible.', 'error'); return ''; }) : await file.text();
    if (!text) { e.target.value = ''; return; }
    handleLoadEcrituresText(text, file.name, formatForce);
    e.target.value = '';
  };

  const handleImportEcritures = async () => {
    if (!analyseEcr || analyseEcr.entries.length === 0) return;
    const balancedEntries = analyseEcr.entries.filter((en) => en.equilibre);
    if (balancedEntries.length === 0) {
      onNotify("Aucune écriture équilibrée à importer. Vérifiez les colonnes.", 'error');
      return;
    }
    setImportingEcr(true);
    try {
      const res = await api.importerEcritures(
        bundle.dossier.id,
        exercice.id,
        balancedEntries.map((en) => ({
          journalCode: en.journalCode,
          datePiece: en.datePiece,
          libelle: en.libelle,
          reference: en.reference,
          lignes: en.lignes,
        })),
        {
          creerComptesManquants: creerComptes,
          mappingJournaux: journalMapping,
        }
      );
      setRawEcrText('');
      setFileNameEcr('');
      await onRefresh();
      onNotify(
        `${res.importees} écriture(s) importée(s) en brouillon (${res.comptesCrees} compte(s) créé(s)).`,
        'success'
      );
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Import des écritures impossible', 'error');
    } finally {
      setImportingEcr(false);
    }
  };

  const handleFileBalance = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = /\.xlsx$/i.test(file.name) ? await xlsxVersTexte(file).catch((err) => { onNotify(err instanceof Error ? err.message : 'Lecture du fichier Excel impossible.', 'error'); return ''; }) : await file.text();
    if (!text) { e.target.value = ''; return; }
    setRawBalText(text);
    setFileNameBal(file.name);
    e.target.value = '';
  };

  const handleImportBalance = async () => {
    if (!analyseBal || !analyseBal.equilibre || analyseBal.rows.length === 0) return;
    setImportingBal(true);
    try {
      const res = await api.importerEcritures(
        bundle.dossier.id,
        exercice.id,
        [
          {
            journalCode: balJournalCode,
            datePiece: balDate,
            libelle: `Reprise balance ${fileNameBal || 'logiciel tiers'}`,
            reference: `REP-${balDate.slice(0, 4)}`,
            lignes: analyseBal.rows.map((r) => ({
              compteNumero: r.numero,
              compteLibelle: r.libelle,
              debit: r.debit,
              credit: r.credit,
            })),
          },
        ],
        { creerComptesManquants: balCreerComptes }
      );
      setRawBalText('');
      setFileNameBal('');
      await onRefresh();
      onNotify(
        `Balance reprise en écriture d'ouverture (${res.comptesCrees} compte(s) créé(s)).`,
        'success'
      );
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Import de la balance impossible', 'error');
    } finally {
      setImportingBal(false);
    }
  };

  const handleFilePlan = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = /\.xlsx$/i.test(file.name) ? await xlsxVersTexte(file).catch((err) => { onNotify(err instanceof Error ? err.message : 'Lecture du fichier Excel impossible.', 'error'); return ''; }) : await file.text();
    if (!text) { e.target.value = ''; return; }
    setRawPlanText(text);
    setFileNamePlan(file.name);
    e.target.value = '';
  };

  const handleImportPlan = async () => {
    if (!analysePlan || analysePlan.rows.length === 0) return;
    setImportingPlan(true);
    try {
      const res = await api.importPlan(bundle.dossier.id, analysePlan.rows);
      setRawPlanText('');
      setFileNamePlan('');
      await onRefresh();
      onNotify(
        `Plan comptable mis à jour : ${res.ajoutes} compte(s) ajouté(s), ${res.ignores} déjà présent(s).`,
        'success'
      );
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Import des comptes impossible', 'error');
    } finally {
      setImportingPlan(false);
    }
  };

  const totalDebitEcr = analyseEcr ? analyseEcr.entries.reduce((s, e) => s + e.totalDebit, 0) : 0;
  const totalCreditEcr = analyseEcr ? analyseEcr.entries.reduce((s, e) => s + e.totalCredit, 0) : 0;
  const nbDesequilibrees = analyseEcr ? analyseEcr.entries.filter((e) => !e.equilibre).length : 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <div className="text-[12px] font-semibold tracking-wider uppercase text-[#0D7A68] mb-1">
            Import et export
          </div>
          <h1 className="font-display text-[clamp(2rem,4vw,3rem)] leading-[1.05] tracking-tight font-extrabold text-[var(--color-text)]">
            Fichiers et reprise de données
          </h1>
          </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => downloadCsvFile('modele-hypersoft-ecritures.csv', genererModeleCsv('hypersoft'))}
            className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg border border-[#C4CFDA] bg-white hover:bg-[#F4F7FA] text-[12.5px] font-semibold text-[#0F2236]"
          >
            <FileDown className="w-3.5 h-3.5" />
            Modèle Hypersoft
          </button>
          <button
            type="button"
            onClick={() => downloadCsvFile('modele-perfecto-ecritures.csv', genererModeleCsv('perfecto'))}
            className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg border border-[#C4CFDA] bg-white hover:bg-[#F4F7FA] text-[12.5px] font-semibold text-[#0F2236]"
          >
            <FileDown className="w-3.5 h-3.5" />
            Modèle Perfecto
          </button>
          <button
            type="button"
            onClick={() => downloadCsvFile('modele-import-comptaplus.csv', genererModeleCsv('comptaplus'))}
            className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg border border-[#C4CFDA] bg-white hover:bg-[#F4F7FA] text-[12.5px] font-semibold text-[#0F2236]"
          >
            <FileDown className="w-3.5 h-3.5" />
            Modèle COMPTA+
          </button>
        </div>
      </div>

      {/* Tabs */}
      <div
        className="flex flex-wrap gap-1.5 border-b border-[#DCE3EA] pb-2"
        role="tablist"
        aria-label="Import et export"
      >
        {(
          [
            { id: 'ecritures', label: 'Importer des écritures' },
            { id: 'balance', label: 'Importer une balance' },
            { id: 'plan', label: 'Importer des comptes' },
            { id: 'exports', label: 'Exporter' },
          ] as const
        ).map((item) => (
          <button
            key={item.id}
            type="button"
            role="tab"
            aria-selected={tab === item.id}
            onClick={() => setTab(item.id)}
            className={`px-3.5 py-2 rounded-lg text-[13px] font-semibold transition-colors whitespace-nowrap ${
              tab === item.id
                ? 'bg-[#0B4878] text-white'
                : 'bg-white border border-[#DCE3EA] text-[#4F6073] hover:text-[#0F2236]'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {/* TAB 1: IMPORT ECRITURES */}
      {tab === 'ecritures' && (
        <section className="card-surface p-6 space-y-5">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div className="flex flex-wrap items-center gap-3">
              <label className="inline-flex items-center gap-2 h-10 px-4 rounded-[10px] bg-[#0B4878] hover:bg-[#083A63] text-white text-[13.5px] font-semibold cursor-pointer">
                <Upload className="w-4 h-4" />
                Choisir un fichier (.xlsx, .csv, .txt)
                <input type="file" accept=".csv,.txt,.tsv,.xlsx" onChange={handleFileEcritures} className="sr-only" />
              </label>

              <div>
                <label htmlFor="format-logiciel" className="sr-only">Format logiciel source</label>
                <select
                  id="format-logiciel"
                  aria-label="Format logiciel source"
                  value={formatForce}
                  onChange={(e) => {
                    const next = e.target.value as LogicielCompatible;
                    setFormatForce(next);
                    setMappingOverride({});
                  }}
                  className="h-10 px-3 rounded-[10px] border border-[#7A8A9A] bg-white text-[13px] font-medium text-[#0F2236]"
                >
                  {Object.entries(FORMAT_LABELS).map(([k, lbl]) => (
                    <option key={k} value={k}>
                      {lbl}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() =>
                  handleLoadEcrituresText(genererModeleCsv('hypersoft'), 'exemple-hypersoft.csv', 'auto')
                }
                className="h-9 px-3 rounded-lg border border-[#DCE3EA] bg-[#F4F7FA] hover:bg-[#EEF3F8] text-[12.5px] font-semibold text-[#0B4878]"
              >
                Essayer un exemple Hypersoft
              </button>
              <button
                type="button"
                onClick={() =>
                  handleLoadEcrituresText(genererModeleCsv('perfecto'), 'exemple-perfecto.csv', 'auto')
                }
                className="h-9 px-3 rounded-lg border border-[#DCE3EA] bg-[#F4F7FA] hover:bg-[#EEF3F8] text-[12.5px] font-semibold text-[#0D7A68]"
              >
                Essayer un exemple Perfecto
              </button>
            </div>
          </div>

          {!analyseEcr ? (
            <div className="rounded-lg border border-dashed border-[#C4CFDA] bg-[#F4F7FA] p-5 text-[13px] text-[#4F6073] space-y-2">
              <div className="font-semibold text-[#0F2236]">Modèles de colonnes reconnus (à valider avec votre propre fichier) :</div>
              <ul className="list-disc pl-5 space-y-1">
                <li>
                  <strong>Hypersoft</strong> : CSV à point-virgule ou tabulation (`Date ; Code Journal ; Compte ; Pièce ; Libellé ; Débit ; Crédit`, dates `JJ/MM/AAAA`).
                </li>
                <li>
                  <strong>Perfecto SYSCOHADA</strong> : CSV (`Date ; Code Journal ; Compte comptable ; Compte de Tiers ; N° de Pièce ; Libellé ; Débit ; Crédit`).
                </li>
                <li>
                  <strong>Sage 100 / Saari</strong> : TXT tabulé ou CSV (`CodeJournal`, `Date JJMMAA`, `Sens D/C`, `Montant`) et <strong>FEC à 18 colonnes</strong>.
                </li>
              </ul>
            </div>
          ) : (
            <div className="space-y-4">
              {/* Detected format bar */}
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[#DCE3EA] bg-[#F4F7FA] px-4 py-3">
                <div className="flex flex-wrap items-center gap-3 text-[13px]">
                  <span className="font-semibold text-[#0F2236]">{fileNameEcr || 'Fichier chargé'}</span>
                  <span className="px-2 py-0.5 rounded bg-[#E2F6F2] text-[#0D7A68] font-semibold text-[12px]">
                    Format détecté : {FORMAT_LABELS[analyseEcr.formatDetecte]}
                  </span>
                  <span className="text-[#4F6073]">
                    Séparateur : <strong>{analyseEcr.sep === '\t' ? 'Tabulation' : analyseEcr.sep}</strong> · {analyseEcr.rawRowsCount} ligne(s)
                  </span>
                </div>

                <button
                  type="button"
                  onClick={() => setShowMapping((v) => !v)}
                  className="inline-flex items-center gap-1.5 h-8 px-3 rounded-md border border-[#C4CFDA] bg-white text-[12.5px] font-semibold text-[#0F2236]"
                >
                  <SlidersHorizontal className="w-3.5 h-3.5" />
                  {showMapping ? 'Masquer les colonnes' : 'Ajuster les colonnes'}
                </button>
              </div>

              {/* Optional interactive column mapper */}
              {showMapping && (
                <div className="rounded-lg border border-[#DCE3EA] bg-white p-4 space-y-3">
                  <div className="text-[12.5px] font-bold uppercase tracking-wider text-[#0B4878]">
                    Colonnes du fichier
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
                    {MAPPING_FIELDS.map((fld) => (
                      <div key={fld.key}>
                        <label
                          htmlFor={`map-${fld.key}`}
                          className="block text-[11.5px] font-semibold text-[#4F6073] mb-1"
                        >
                          {fld.label}
                        </label>
                        <select
                          id={`map-${fld.key}`}
                          value={
                            mappingOverride[fld.key] !== undefined
                              ? String(mappingOverride[fld.key])
                              : analyseEcr.mapping[fld.key] !== undefined
                              ? String(analyseEcr.mapping[fld.key])
                              : ''
                          }
                          onChange={(e) => {
                            const val = e.target.value;
                            setMappingOverride((prev) => {
                              const next = { ...prev };
                              if (val === '') delete next[fld.key];
                              else next[fld.key] = Number(val);
                              return next;
                            });
                          }}
                          className="w-full h-8 px-2 rounded-md border border-[#C4CFDA] text-[12.5px] bg-white"
                        >
                          <option value="">Ignorer</option>
                          {analyseEcr.headers.map((h, idx) => (
                            <option key={idx} value={String(idx)}>
                              {idx + 1}. {h}
                            </option>
                          ))}
                        </select>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Journal mapping */}
              {analyseEcr.journalCodesDetectes.length > 0 && (
                <div className="rounded-lg border border-[#DCE3EA] bg-white p-4 space-y-2.5">
                  <div className="flex items-center gap-2 text-[12.5px] font-bold uppercase tracking-wider text-[#0B4878]">
                    <ArrowLeftRight className="w-3.5 h-3.5" />
                    Correspondance des codes journaux ({analyseEcr.journalCodesDetectes.join(', ')})
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-3">
                    {analyseEcr.journalCodesDetectes.map((code) => (
                      <div key={code}>
                        <label
                          htmlFor={`jmap-${code}`}
                          className="block text-[11.5px] font-semibold text-[#4F6073] mb-1"
                        >
                          Source : <span className="font-mono-num text-[#0F2236]">{code}</span>
                        </label>
                        <select
                          id={`jmap-${code}`}
                          value={journalMapping[code] ?? code}
                          onChange={(e) =>
                            setJournalMapping((prev) => ({ ...prev, [code]: e.target.value }))
                          }
                          className="w-full h-8 px-2 rounded-md border border-[#C4CFDA] text-[12.5px] bg-white"
                        >
                          {bundle.journaux
                            .filter((j) => j.actif)
                            .map((j) => (
                              <option key={j.id} value={j.code}>
                                {j.code} · {j.libelle}
                              </option>
                            ))}
                        </select>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Warnings */}
              {analyseEcr.warnings.length > 0 && (
                <div className="rounded-lg border border-[#F2D08A] bg-[#FFF8E6] px-4 py-3 text-[13px] text-[#8A5A00] space-y-1">
                  {analyseEcr.warnings.map((w, i) => (
                    <div key={i} className="flex items-center gap-2">
                      <AlertTriangle className="w-4 h-4 shrink-0" />
                      <span>{w}</span>
                    </div>
                  ))}
                </div>
              )}

              {/* Stats & Actions */}
              <div className="flex flex-wrap items-center justify-between gap-4 pt-1">
                <div className="flex flex-wrap items-center gap-4 text-[13px]">
                  <span>
                    Écritures : <strong className="text-[#0F2236]">{analyseEcr.entries.length}</strong>
                  </span>
                  <span>
                    Total Débit : <strong className="font-mono-num">{formatMontant(totalDebitEcr)}</strong>
                  </span>
                  <span>
                    Total Crédit : <strong className="font-mono-num">{formatMontant(totalCreditEcr)}</strong>
                  </span>
                  {nbDesequilibrees > 0 && (
                    <span className="text-[#C21F29] font-semibold">
                      {nbDesequilibrees} déséquilibrée(s) ignorée(s)
                    </span>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-4">
                  <label className="inline-flex items-center gap-2 text-[13px] text-[#0F2236] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={creerComptes}
                      onChange={(e) => setCreerComptes(e.target.checked)}
                      className="w-4 h-4 accent-[#0B4878]"
                    />
                    Créer les comptes inconnus
                  </label>

                  <button
                    type="button"
                    disabled={importingEcr || analyseEcr.entries.filter((e) => e.equilibre).length === 0}
                    onClick={handleImportEcritures}
                    className="h-9 px-4 rounded-lg bg-[#0D7A68] hover:bg-[#0A6254] disabled:opacity-50 text-white text-[13px] font-semibold"
                  >
                    {importingEcr ? 'Import en cours…' : 'Importer en brouillon'}
                  </button>
                </div>
              </div>

              {/* Preview Table */}
              <div className="overflow-x-auto border border-[#DCE3EA] rounded-lg">
                <table className="w-full text-[13px]">
                  <thead className="bg-[#EEF3F8] border-b border-[#DCE3EA] text-[11px] uppercase text-[#5A6C7F]">
                    <tr>
                      <th scope="col" className="text-left px-3 py-2.5">Date</th>
                      <th scope="col" className="text-left px-3 py-2.5">Jnl</th>
                      <th scope="col" className="text-left px-3 py-2.5">Pièce</th>
                      <th scope="col" className="text-left px-3 py-2.5">Libellé</th>
                      <th scope="col" className="text-right px-3 py-2.5">Lignes</th>
                      <th scope="col" className="text-right px-3 py-2.5">Débit</th>
                      <th scope="col" className="text-right px-3 py-2.5">Crédit</th>
                      <th scope="col" className="text-center px-3 py-2.5">Statut</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EEF3F8]">
                    {analyseEcr.entries.slice(0, 50).map((p, idx) => (
                      <tr key={idx}>
                        <td className="px-3 py-2 whitespace-nowrap">{formatDateFr(p.datePiece)}</td>
                        <td className="px-3 py-2 font-mono-num font-bold">{p.journalCode}</td>
                        <td className="px-3 py-2 text-[#4F6073]">{p.reference ?? '—'}</td>
                        <td className="px-3 py-2 font-medium">{p.libelle}</td>
                        <td className="px-3 py-2 num">{p.lignes.length}</td>
                        <td className="px-3 py-2 num font-semibold">{formatMontant(p.totalDebit)}</td>
                        <td className="px-3 py-2 num font-semibold">{formatMontant(p.totalCredit)}</td>
                        <td className="px-3 py-2 text-center">
                          {p.equilibre ? (
                            <span className="text-[#0D7A68] font-semibold text-[12px]">Équilibrée</span>
                          ) : (
                            <span className="text-[#C21F29] font-semibold text-[12px]">Déséquilibrée</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </section>
      )}

      {/* TAB 2: IMPORT BALANCE (À-NOUVEAUX) */}
      {tab === 'balance' && (
        <section className="card-surface p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-3">
              <label className="inline-flex items-center gap-2 h-10 px-4 rounded-[10px] bg-[#0B4878] hover:bg-[#083A63] text-white text-[13.5px] font-semibold cursor-pointer">
                <Upload className="w-4 h-4" />
                Choisir une balance (.csv)
                <input type="file" accept=".csv,.txt,.tsv,.xlsx" onChange={handleFileBalance} className="sr-only" />
              </label>

              <button
                type="button"
                onClick={() => downloadCsvFile('modele-balance-reprise.csv', genererModeleCsv('balance'))}
                className="h-9 px-3 rounded-lg border border-[#C4CFDA] bg-white hover:bg-[#F4F7FA] text-[12.5px] font-semibold text-[#0F2236]"
              >
                Modèle de balance
              </button>
            </div>

            <button
              type="button"
              onClick={() => {
                setRawBalText(genererModeleCsv('balance'));
                setFileNameBal('exemple-balance-hypersoft.csv');
              }}
              className="h-9 px-3 rounded-lg border border-[#DCE3EA] bg-[#F4F7FA] hover:bg-[#EEF3F8] text-[12.5px] font-semibold text-[#0B4878]"
            >
              Essayer avec un exemple
            </button>
          </div>

          {analyseBal && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label htmlFor="bal-jnl" className="block text-[12px] font-semibold text-[#4F6073] mb-1">
                    Journal de reprise
                  </label>
                  <select
                    id="bal-jnl"
                    value={balJournalCode}
                    onChange={(e) => setBalJournalCode(e.target.value)}
                    className="w-full h-9 px-2.5 rounded-lg border border-[#7A8A9A] text-[13px] bg-white"
                  >
                    {bundle.journaux
                      .filter((j) => j.actif)
                      .map((j) => (
                        <option key={j.id} value={j.code}>
                          {j.code} · {j.libelle}
                        </option>
                      ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="bal-date" className="block text-[12px] font-semibold text-[#4F6073] mb-1">
                    Date de reprise
                  </label>
                  <input
                    id="bal-date"
                    type="date"
                    value={balDate}
                    onChange={(e) => setBalDate(e.target.value)}
                    className="w-full h-9 px-2.5 rounded-lg border border-[#7A8A9A] text-[13px]"
                  />
                </div>
                <div className="flex items-end">
                  <label className="inline-flex items-center gap-2 text-[13px] text-[#0F2236] cursor-pointer pb-2">
                    <input
                      type="checkbox"
                      checked={balCreerComptes}
                      onChange={(e) => setBalCreerComptes(e.target.checked)}
                      className="w-4 h-4 accent-[#0B4878]"
                    />
                    Créer les comptes inconnus
                  </label>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[#DCE3EA] bg-[#F4F7FA] px-4 py-3 text-[13px]">
                <div className="flex items-center gap-2">
                  {analyseBal.equilibre ? (
                    <>
                      <CheckCircle2 className="w-4 h-4 text-[#0D7A68]" />
                      <span className="font-semibold text-[#0D7A68]">
                        Balance équilibrée : Débit ({formatMontant(analyseBal.totalDebit)}) = Crédit ({formatMontant(analyseBal.totalCredit)})
                      </span>
                    </>
                  ) : (
                    <>
                      <AlertTriangle className="w-4 h-4 text-[#C21F29]" />
                      <span className="font-semibold text-[#C21F29]">
                        Balance déséquilibrée (écart : {formatMontant(analyseBal.totalDebit - analyseBal.totalCredit)})
                      </span>
                    </>
                  )}
                </div>

                <button
                  type="button"
                  disabled={importingBal || !analyseBal.equilibre}
                  onClick={handleImportBalance}
                  className="h-9 px-4 rounded-lg bg-[#0D7A68] hover:bg-[#0A6254] disabled:opacity-50 text-white text-[13px] font-semibold"
                >
                  {importingBal ? 'Génération…' : 'Générer l’écriture de reprise'}
                </button>
              </div>

              <div className="overflow-x-auto border border-[#DCE3EA] rounded-lg">
                <table className="w-full text-[13px]">
                  <thead className="bg-[#EEF3F8] border-b border-[#DCE3EA] text-[11px] uppercase text-[#5A6C7F]">
                    <tr>
                      <th scope="col" className="text-left px-3 py-2.5">Compte</th>
                      <th scope="col" className="text-left px-3 py-2.5">Intitulé</th>
                      <th scope="col" className="text-right px-3 py-2.5">Solde Débit</th>
                      <th scope="col" className="text-right px-3 py-2.5">Solde Crédit</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EEF3F8]">
                    {analyseBal.rows.slice(0, 60).map((r) => (
                      <tr key={r.numero}>
                        <td className="px-3 py-2 font-mono-num font-bold text-[#0B4878]">{r.numero}</td>
                        <td className="px-3 py-2">{r.libelle}</td>
                        <td className="px-3 py-2 num font-semibold">{r.debit ? formatMontant(r.debit) : '—'}</td>
                        <td className="px-3 py-2 num font-semibold">{r.credit ? formatMontant(r.credit) : '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </section>
      )}

      {/* TAB 3: IMPORT PLAN COMPTABLE */}
      {tab === 'plan' && (
        <section className="card-surface p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-3">
              <label className="inline-flex items-center gap-2 h-10 px-4 rounded-[10px] bg-[#0B4878] hover:bg-[#083A63] text-white text-[13.5px] font-semibold cursor-pointer">
                <Upload className="w-4 h-4" />
                Choisir un fichier (.csv)
                <input type="file" accept=".csv,.txt,.tsv,.xlsx" onChange={handleFilePlan} className="sr-only" />
              </label>
              <button
                type="button"
                onClick={() => downloadCsvFile('modele-plan-comptable.csv', genererModeleCsv('plan'))}
                className="h-9 px-3 rounded-lg border border-[#C4CFDA] bg-white hover:bg-[#F4F7FA] text-[12.5px] font-semibold text-[#0F2236]"
              >
                Modèle de comptes
              </button>
            </div>
            <span className="text-[12.5px] text-[#4F6073]">
              Colonnes attendues : <code>Numero;Libelle;Lettrable</code>
            </span>
          </div>

          {analysePlan && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <span className="text-[13.5px] font-semibold text-[#0F2236]">
                  {fileNamePlan || 'Plan'} : {analysePlan.rows.length} compte(s) détecté(s)
                </span>
                <button
                  type="button"
                  disabled={importingPlan || analysePlan.rows.length === 0}
                  onClick={handleImportPlan}
                  className="h-9 px-4 rounded-lg bg-[#0D7A68] hover:bg-[#0A6254] disabled:opacity-50 text-white text-[13px] font-semibold"
                >
                  {importingPlan ? 'Import…' : 'Importer les comptes'}
                </button>
              </div>
              <div className="overflow-x-auto border border-[#DCE3EA] rounded-lg">
                <table className="w-full text-[13px]">
                  <thead className="bg-[#EEF3F8] border-b border-[#DCE3EA] text-[11px] uppercase text-[#5A6C7F]">
                    <tr>
                      <th scope="col" className="text-left px-3 py-2.5">Numéro</th>
                      <th scope="col" className="text-left px-3 py-2.5">Libellé</th>
                      <th scope="col" className="text-center px-3 py-2.5">Lettrable</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EEF3F8]">
                    {analysePlan.rows.slice(0, 50).map((r) => (
                      <tr key={r.numero}>
                        <td className="px-3 py-2 font-mono-num font-bold text-[#0B4878]">{r.numero}</td>
                        <td className="px-3 py-2">{r.libelle}</td>
                        <td className="px-3 py-2 text-center">{r.lettrable ? 'Oui' : 'Non'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </section>
      )}

      {/* TAB 4: EXPORTS VERS HYPERSOFT / PERFECTO / SAGE / FEC */}
      {tab === 'exports' && (
        <div className="space-y-4">
          <div className="card-surface px-4 py-3 flex flex-wrap items-center justify-between gap-3">
            <div className="text-[13.5px] text-[#4F6073]">
              Exercice exporté : <strong className="text-[#0F2236]">{exercice.libelle}</strong> ({bundle.dossier.nom})
            </div>
            <div className="flex flex-wrap items-center gap-4">
              <label className="inline-flex items-center gap-2 text-[13px] font-medium text-[#0F2236] cursor-pointer">
                <input
                  type="checkbox"
                  checked={inclureBrouillonsExport}
                  onChange={(e) => setInclureBrouillonsExport(e.target.checked)}
                  className="w-4 h-4 accent-[#0B4878]"
                />
                Inclure les brouillons
              </label>
              <button
                type="button"
                onClick={() => {
                  const json = JSON.stringify(bundle, null, 2);
                  const blob = new Blob([json], { type: 'application/json;charset=utf-8;' });
                  const url = URL.createObjectURL(blob);
                  const a = document.createElement('a');
                  a.href = url;
                  a.download = `sauvegarde-${bundle.dossier.id}-${new Date().toISOString().slice(0, 10)}.json`;
                  a.click();
                  URL.revokeObjectURL(url);
                  onNotify('Sauvegarde du dossier téléchargée.', 'success');
                }}
                className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-lg bg-[#0D7A68] hover:bg-[#096153] text-white text-[13px] font-semibold whitespace-nowrap shrink-0"
              >
                <FileDown className="w-4 h-4" />
                Sauvegarde (.json)
              </button>
            </div>
          </div>

          <section className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            {([
              ['complet', 'Classeur complet', 'Écritures, balance et comptes, en 3 feuilles.'],
              ['ecritures', 'Écritures', 'Toutes les lignes : compte, tiers, débit, crédit.'],
              ['balance', 'Balance', 'Ouverture, mouvements et soldes.'],
              ['plan', 'Comptes', 'Numéro, intitulé, classe et lettrage.'],
            ] as Array<[ExportExcelKind, string, string]>).map(([kind, titre, desc]) => (
              <div key={kind} className="card-surface p-5 flex flex-col justify-between gap-4">
                <div>
                  <h2 className="font-display font-bold text-[15.5px] text-[#0F2236]">Excel : {titre} (.xlsx)</h2>
                  <p className="text-[13px] text-[#4F6073] mt-1">{desc}</p>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    exporterExcel(bundle, exercice, kind, inclureBrouillonsExport)
                      .then(() => onNotify('Fichier Excel téléchargé.', 'success'))
                      .catch((err) => onNotify(err instanceof Error ? err.message : 'Export Excel impossible', 'error'))
                  }
                  className="inline-flex items-center justify-center gap-2 h-9 px-4 rounded-lg bg-[#0D7A68] hover:bg-[#096153] text-white text-[13px] font-semibold"
                >
                  <FileDown className="w-4 h-4" />
                  Télécharger (.xlsx)
                </button>
              </div>
            ))}
          </section>

          <section className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {[
              {
                title: 'Hypersoft : écritures (.csv)',
                desc: 'CSV (;) en UTF-8, colonnes de type Hypersoft à valider dans votre outil.',
                href: `/api/dossiers/${bundle.dossier.id}/export/hypersoft?exerciceId=${exercice.id}&inclureBrouillons=${inclureBrouillonsExport ? '1' : '0'}`,
                btn: 'Exporter les écritures (.csv)',
              },
              {
                title: 'Hypersoft : balance (.csv)',
                desc: 'Balance en colonnes de type Hypersoft, à valider dans votre outil.',
                href: `/api/dossiers/${bundle.dossier.id}/export/hypersoft-balance?exerciceId=${exercice.id}&inclureBrouillons=${inclureBrouillonsExport ? '1' : '0'}`,
                btn: 'Exporter la balance (.csv)',
              },
              {
                title: 'Perfecto : écritures (.csv)',
                desc: 'CSV (;) en colonnes de type Perfecto, à valider dans votre outil.',
                href: `/api/dossiers/${bundle.dossier.id}/export/perfecto?exerciceId=${exercice.id}&inclureBrouillons=${inclureBrouillonsExport ? '1' : '0'}`,
                btn: 'Exporter les écritures (.csv)',
              },
              {
                title: 'Perfecto : balance (.csv)',
                desc: 'Balance en colonnes de type Perfecto, à valider dans votre outil.',
                href: `/api/dossiers/${bundle.dossier.id}/export/perfecto-balance?exerciceId=${exercice.id}&inclureBrouillons=${inclureBrouillonsExport ? '1' : '0'}`,
                btn: 'Exporter la balance (.csv)',
              },
              {
                title: 'Sage 100 : écritures (.txt)',
                desc: 'Fichier tabulé en colonnes de type Sage 100, à valider dans votre outil.',
                href: `/api/dossiers/${bundle.dossier.id}/export/sage?exerciceId=${exercice.id}&inclureBrouillons=${inclureBrouillonsExport ? '1' : '0'}`,
                btn: 'Exporter les écritures (.txt)',
              },
              {
                title: 'FEC (18 colonnes, .txt)',
                desc: 'Fichier des écritures comptables séparé par des tabulations (UTF-8).',
                href: `/api/dossiers/${bundle.dossier.id}/export/fec?exerciceId=${exercice.id}`,
                btn: 'Télécharger le FEC (.txt)',
              },
            ].map((card) => (
              <div key={card.title} className="card-surface p-5 flex flex-col justify-between gap-4">
                <div>
                  <h2 className="font-display font-bold text-[15.5px] text-[#0F2236]">{card.title}</h2>
                  <p className="text-[13px] text-[#4F6073] mt-1">{card.desc}</p>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    api.downloadFile(card.href, 'export-compta')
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
        </div>
      )}
    </div>
  );
}
