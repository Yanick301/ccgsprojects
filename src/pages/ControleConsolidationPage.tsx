import React, { useEffect, useMemo, useState } from 'react';
import { AlertTriangle, CheckCircle2, GitMerge, Info, ShieldAlert } from 'lucide-react';
import { api, type DossierBundle, type DossierSummary } from '../api';
import { detecterAnomalies, formatDateFr, formatMontant } from '../lib/accounting';
import type { Exercice } from '../lib/types';

interface ControleConsolidationPageProps {
  mode: 'controle' | 'consolidation';
  bundle: DossierBundle;
  dossiers: DossierSummary[];
  exercice: Exercice;
  onOpenEcriture: (ecritureId: string) => void;
}

export function ControleConsolidationPage({
  mode,
  bundle,
  dossiers,
  exercice,
  onOpenEcriture,
}: ControleConsolidationPageProps) {
  const anomalies = useMemo(
    () => detecterAnomalies(bundle.ecritures, bundle.lignes, bundle.comptes, exercice.id),
    [bundle.comptes, bundle.ecritures, bundle.lignes, exercice.id]
  );

  // Consolidation state
  const [selectedSources, setSelectedSources] = useState<Record<string, number>>(() => {
    const map: Record<string, number> = {};
    dossiers.forEach((d) => {
      map[d.id] = 100;
    });
    return map;
  });

  const [consolidation, setConsolidation] = useState<{
    sources: Array<{
      dossierId: string;
      nom: string;
      referentiel: string;
      devise: string;
      exerciceLibelle: string;
      pourcentage: number;
      brouillonsCount: number;
    }>;
    alertes: string[];
    balance: Array<{
      numero: string;
      libelle: string;
      classe: number;
      totalDebit: number;
      totalCredit: number;
      soldeDebiteur: number;
      soldeCrediteur: number;
    }>;
  } | null>(null);

  const runConsolidation = async () => {
    const sources = Object.entries(selectedSources)
      .filter(([, pct]) => pct > 0)
      .map(([dossierId, pourcentage]) => ({ dossierId, pourcentage }));
    const res = await api.consolidate(sources);
    setConsolidation(res);
  };

  useEffect(() => {
    if (mode === 'consolidation') {
      runConsolidation().catch(() => {});
    }
  }, [mode]);

  return (
    <div className="space-y-6">
      <div>
        <div className="text-[12px] font-semibold tracking-wider uppercase text-[#0D7A68] mb-1">
          {mode === 'controle' ? 'Contrôles' : 'Groupe'}
        </div>
        <h1 className="font-display text-[clamp(2rem,4vw,3rem)] leading-[1.05] tracking-tight font-extrabold text-[var(--color-text)]">
          {mode === 'controle' ? 'Anomalies et audit' : 'Consolidation'}
        </h1>
        </div>

      {mode === 'controle' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <section className="lg:col-span-7 card-surface p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-display font-bold text-[17px] text-[#0F2236]">
                Anomalies détectées ({anomalies.length})
              </h2>
              {anomalies.length === 0 && (
                <span className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-[#0D7A68]">
                  <CheckCircle2 className="w-4 h-4" /> Aucune anomalie
                </span>
              )}
            </div>

            <div className="space-y-2.5">
              {anomalies.map((a) => (
                <div
                  key={a.id}
                  className="p-3.5 rounded-[10px] border border-[#DCE3EA] bg-[#F4F7FA] flex items-start justify-between gap-3"
                >
                  <div className="flex items-start gap-2.5">
                    {a.severite === 'haute' ? (
                      <ShieldAlert className="w-4 h-4 text-[#C21F29] mt-0.5 shrink-0" />
                    ) : a.severite === 'moyenne' ? (
                      <AlertTriangle className="w-4 h-4 text-[#8A5A00] mt-0.5 shrink-0" />
                    ) : (
                      <Info className="w-4 h-4 text-[#0B4878] mt-0.5 shrink-0" />
                    )}
                    <div>
                      <div className="font-semibold text-[13.5px] text-[#0F2236]">{a.titre}</div>
                      <p className="text-[12.5px] text-[#4F6073] mt-0.5">{a.description}</p>
                    </div>
                  </div>
                  {a.ecritureId && (
                    <button
                      type="button"
                      onClick={() => onOpenEcriture(a.ecritureId!)}
                      className="text-[12px] font-semibold text-[#0B4878] hover:underline whitespace-nowrap shrink-0"
                    >
                      Voir l&apos;écriture
                    </button>
                  )}
                </div>
              ))}
            </div>
          </section>

          <section className="lg:col-span-5 card-surface p-5 space-y-4">
            <h2 className="font-display font-bold text-[17px] text-[#0F2236]">
              Dernières actions ({bundle.audit.length})
            </h2>
            <div className="divide-y divide-[#EEF3F8] max-h-[500px] overflow-y-auto">
              {bundle.audit.map((ev) => (
                <div key={ev.id} className="py-2.5 text-[12.5px]">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono-num font-bold text-[#0B4878]">{ev.action}</span>
                    <span className="text-[#5A6C7F]">{formatDateFr(ev.date)}</span>
                  </div>
                  <div className="font-medium text-[#0F2236] mt-0.5">{ev.objet}</div>
                  <div className="text-[#4F6073]">
                    {ev.detail} · <span className="text-[#5A6C7F]">{ev.utilisateur}</span>
                  </div>
                </div>
              ))}
            </div>
          </section>
        </div>
      )}

      {mode === 'consolidation' && (
        <div className="space-y-5">
          <section className="card-surface p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="font-display font-bold text-[16px]">Entités et pourcentage de détention</h2>
              <button
                type="button"
                onClick={runConsolidation}
                className="inline-flex items-center gap-2 h-9 px-4 rounded-lg bg-[#0B4878] text-white text-[13px] font-semibold"
              >
                <GitMerge className="w-4 h-4" />
                Recalculer
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {dossiers.map((d) => (
                <div key={d.id} className="p-3 rounded-lg border border-[#DCE3EA] flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="font-semibold text-[13.5px] truncate">{d.nom}</div>
                    <div className="text-[11.5px] uppercase text-[#0D7A68] font-semibold">
                      {d.referentiel} · {d.deviseCode}
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <input
                      type="number"
                      min={0}
                      max={100}
                      aria-label={`Pourcentage de consolidation pour ${d.nom}`}
                      value={selectedSources[d.id] ?? 0}
                      onChange={(e) =>
                        setSelectedSources((prev) => ({ ...prev, [d.id]: Number(e.target.value) }))
                      }
                      className="w-16 h-8 px-2 rounded border border-[#7A8A9A] num font-mono-num text-[13px]"
                    />
                    <span className="text-[12px] text-[#5A6C7F]">%</span>
                  </div>
                </div>
              ))}
            </div>

            {consolidation && consolidation.alertes.length > 0 && (
              <div className="rounded-lg bg-[#FFF3D6] border border-[#F0D699] p-3 text-[13px] text-[#8A5A00] space-y-1">
                {consolidation.alertes.map((al, i) => (
                  <div key={i} className="flex items-center gap-2">
                    <AlertTriangle className="w-4 h-4 shrink-0" />
                    <span>{al}</span>
                  </div>
                ))}
              </div>
            )}
          </section>

          {consolidation && (
            <section className="card-surface overflow-hidden">
              <div className="px-4 py-3 bg-[#EEF3F8] border-b border-[#DCE3EA] font-display font-bold text-[15px]">
                Balance consolidée ({consolidation.balance.length} comptes)
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-[13px]">
                  <thead className="bg-[#F4F7FA] border-b border-[#DCE3EA] text-[11px] font-semibold uppercase text-[#5A6C7F]">
                    <tr>
                      <th scope="col" className="text-left px-4 py-2.5">Compte</th>
                      <th scope="col" className="text-left px-3 py-2.5">Intitulé</th>
                      <th scope="col" className="text-right px-3 py-2.5">Total Débit</th>
                      <th scope="col" className="text-right px-3 py-2.5">Total Crédit</th>
                      <th scope="col" className="text-right px-3 py-2.5">Solde Débiteur</th>
                      <th scope="col" className="text-right px-4 py-2.5">Solde Créditeur</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EEF3F8]">
                    {consolidation.balance.map((b) => (
                      <tr key={b.numero} className="hover:bg-[#F4F7FA]">
                        <td className="px-4 py-2.5 font-mono-num font-bold text-[#0B4878]">{b.numero}</td>
                        <td className="px-3 py-2.5">{b.libelle}</td>
                        <td className="px-3 py-2.5 num">{formatMontant(b.totalDebit)}</td>
                        <td className="px-3 py-2.5 num">{formatMontant(b.totalCredit)}</td>
                        <td className="px-3 py-2.5 num font-semibold">
                          {b.soldeDebiteur > 0 ? formatMontant(b.soldeDebiteur) : '—'}
                        </td>
                        <td className="px-4 py-2.5 num font-semibold text-[#0D7A68]">
                          {b.soldeCrediteur > 0 ? formatMontant(b.soldeCrediteur) : '—'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}
        </div>
      )}
    </div>
  );
}
