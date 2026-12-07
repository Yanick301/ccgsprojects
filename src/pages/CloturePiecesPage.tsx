import React, { useMemo, useState } from 'react';
import { CheckCircle2, FileDown, Lock, Paperclip, ShieldAlert, Trash2, Unlock, Upload } from 'lucide-react';
import { api, type DossierBundle } from '../api';
import { formatDateFr } from '../lib/accounting';
import type { Exercice } from '../lib/types';

interface CloturePiecesPageProps {
  mode: 'cloture' | 'pieces';
  bundle: DossierBundle;
  exercice: Exercice;
  onRefresh: () => Promise<void>;
  onNotify: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

export function CloturePiecesPage({
  mode,
  bundle,
  exercice,
  onRefresh,
  onNotify,
}: CloturePiecesPageProps) {
  const nextYear = Number(exercice.fin.slice(0, 4)) + 1;
  const [finSuivant, setFinSuivant] = useState(`${nextYear}-12-31`);
  const [closing, setClosing] = useState(false);

  const [selectedEcritureId, setSelectedEcritureId] = useState(bundle.ecritures[0]?.id ?? '');

  const brouillonsEx = useMemo(
    () => bundle.ecritures.filter((e) => e.exerciceId === exercice.id && e.statut !== 'validee'),
    [bundle.ecritures, exercice.id]
  );

  const ecritureMap = useMemo(() => new Map(bundle.ecritures.map((e) => [e.id, e])), [bundle.ecritures]);

  const handleUploadPiece = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !selectedEcritureId) return;
    if (file.size > 20 * 1024 * 1024) {
      onNotify('Fichier supérieur à 20 Mo.', 'error');
      return;
    }
    const reader = new FileReader();
    reader.onload = async () => {
      try {
        await api.uploadPiece(bundle.dossier.id, {
          ecritureId: selectedEcritureId,
          nomFichier: file.name,
          typeMime: file.type || 'application/octet-stream',
          tailleOctets: file.size,
          contenuBase64: String(reader.result || ''),
        });
        await onRefresh();
        onNotify(`Pièce ${file.name} jointe à l'écriture.`, 'success');
      } catch (err) {
        onNotify(err instanceof Error ? err.message : 'Envoi du fichier impossible', 'error');
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  return (
    <div className="space-y-6">
      <div>
        <div className="text-[12px] font-semibold tracking-wider uppercase text-[#0D7A68] mb-1">
          {mode === 'cloture' ? 'Clôture' : 'Pièces'}
        </div>
        <h1 className="font-display text-[clamp(2rem,4vw,3rem)] leading-[1.05] tracking-tight font-extrabold text-[var(--color-text)]">
          {mode === 'cloture' ? 'Clôture de l’exercice' : 'Pièces comptables'}
        </h1>
        </div>

      {mode === 'cloture' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <section className="card-surface p-5 space-y-4">
            <h2 className="font-display font-bold text-[17px] text-[#0F2236]">
              Avant de clôturer {exercice.libelle}
            </h2>

            <div className="space-y-3 text-[13.5px]">
              <div className="p-3.5 rounded-lg border border-[#DCE3EA] flex items-center justify-between">
                <span>Statut de l&apos;exercice</span>
                <span
                  className={`px-2.5 py-0.5 rounded-full text-[12px] font-semibold ${
                    exercice.statut === 'ouvert'
                      ? 'bg-[#E2F6F2] text-[#0D7A68]'
                      : 'bg-[#FFF3D6] text-[#8A5A00]'
                  }`}
                >
                  {exercice.statut === 'ouvert' ? 'Ouvert' : `Clos le ${formatDateFr(exercice.clotureLe)}`}
                </span>
              </div>

              <div className="p-3.5 rounded-lg border border-[#DCE3EA] flex items-center justify-between">
                <span>Écritures en brouillon ou soumises</span>
                {brouillonsEx.length === 0 ? (
                  <span className="inline-flex items-center gap-1 text-[#0D7A68] font-semibold">
                    <CheckCircle2 className="w-4 h-4" /> 0 en attente
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 text-[#C21F29] font-semibold">
                    <ShieldAlert className="w-4 h-4" /> {brouillonsEx.length} à valider avant clôture
                  </span>
                )}
              </div>

              <div className="p-3.5 rounded-lg border border-[#DCE3EA] flex items-center justify-between">
                <span>Journal des à-nouveaux (AN)</span>
                <button
                  type="button"
                  onClick={async () => {
                    await api.verrouillerReports(bundle.dossier.id, exercice.id, !exercice.reportsVerrouillesLe);
                    await onRefresh();
                    onNotify(
                      exercice.reportsVerrouillesLe ? 'Reports à nouveau déverrouillés.' : 'Reports à nouveau verrouillés.',
                      'info'
                    );
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg border border-[#C4CFDA] text-[12.5px] font-semibold hover:bg-[#F4F7FA]"
                >
                  {exercice.reportsVerrouillesLe ? (
                    <>
                      <Unlock className="w-3.5 h-3.5 text-[#8A5A00]" /> Verrouillés (déverrouiller)
                    </>
                  ) : (
                    <>
                      <Lock className="w-3.5 h-3.5 text-[#0B4878]" /> Verrouiller les AN
                    </>
                  )}
                </button>
              </div>
            </div>
          </section>

          <section className="card-surface p-5 space-y-4">
            <h2 className="font-display font-bold text-[17px] text-[#0F2236]">
              Clôturer et reporter à N+1
            </h2>
            <p className="text-[13px] text-[#4F6073]">
              La clôture verrouille les écritures de {exercice.libelle}, ouvre l&apos;exercice {nextYear} et y reporte les soldes de bilan (classes 1 à 5) et le résultat (131 ou 139).
            </p>
            <div>
              <label htmlFor="fin-suiv" className="block text-[12.5px] font-semibold text-[#4F6073] mb-1">
                Date de fin du nouvel exercice
              </label>
              <input
                id="fin-suiv"
                type="date"
                value={finSuivant}
                onChange={(e) => setFinSuivant(e.target.value)}
                disabled={exercice.statut === 'clos'}
                className="w-full h-10 px-3 rounded-lg border border-[#7A8A9A] text-[13.5px]"
              />
            </div>
            <button
              type="button"
              disabled={closing || exercice.statut === 'clos' || brouillonsEx.length > 0}
              onClick={async () => {
                setClosing(true);
                try {
                  const res = await api.cloturerExercice(bundle.dossier.id, exercice.id, finSuivant);
                  await onRefresh();
                  onNotify(`Exercice clos. ${res.nouvelExercice.libelle} ouvert avec reports à nouveau.`, 'success');
                } catch (err) {
                  onNotify(err instanceof Error ? err.message : 'Clôture impossible', 'error');
                } finally {
                  setClosing(false);
                }
              }}
              className="w-full h-10 rounded-[10px] bg-[#0B4878] hover:bg-[#083A63] disabled:opacity-45 text-white text-[13.5px] font-semibold"
            >
              {exercice.statut === 'clos' ? 'Exercice déjà clôturé' : 'Clôturer et reporter'}
            </button>
          </section>
        </div>
      )}

      {mode === 'pieces' && (
        <div className="space-y-5">
          <div className="card-surface p-5 flex flex-wrap items-end justify-between gap-4">
            <div className="flex-1 min-w-[260px]">
              <label htmlFor="pj-ecr" className="block text-[12.5px] font-semibold text-[#4F6073] mb-1">
                Rattacher à l&apos;écriture
              </label>
              <select
                id="pj-ecr"
                value={selectedEcritureId}
                onChange={(e) => setSelectedEcritureId(e.target.value)}
                className="w-full h-10 px-3 rounded-lg border border-[#7A8A9A] bg-white text-[13.5px]"
              >
                {bundle.ecritures
                  .filter((e) => e.exerciceId === exercice.id)
                  .map((e) => (
                    <option key={e.id} value={e.id}>
                      {formatDateFr(e.datePiece)} · {e.numero ? `N° ${e.numero}` : 'Brouillon'} · {e.libelle}
                    </option>
                  ))}
              </select>
            </div>

            <div className="flex items-center gap-2">
              {selectedEcritureId && (
                <button
                  type="button"
                  onClick={() =>
                    api.downloadFile(`/api/dossiers/${bundle.dossier.id}/export/fiche?ecritureId=${selectedEcritureId}`, 'fiche-imputation.pdf')
                      .catch((err) => onNotify(err instanceof Error ? err.message : 'Erreur export', 'error'))
                  }
                  className="inline-flex items-center gap-1.5 h-10 px-4 rounded-lg border border-[#C4CFDA] bg-white hover:bg-[#F4F7FA] text-[13px] font-semibold text-[#0F2236]"
                >
                  <FileDown className="w-4 h-4" />
                  Fiche d&apos;imputation PDF
                </button>
              )}
              <label className="inline-flex items-center gap-2 h-10 px-4 rounded-[10px] bg-[#0B4878] hover:bg-[#083A63] text-white text-[13.5px] font-semibold cursor-pointer">
                <Upload className="w-4 h-4" />
                Ajouter un justificatif
                <input
                  type="file"
                  accept=".pdf,.png,.jpg,.jpeg,.webp,.csv,.xlsx,.docx"
                  onChange={handleUploadPiece}
                  className="sr-only"
                />
              </label>
            </div>
          </div>

          <section className="card-surface overflow-hidden">
            <table className="w-full text-[13.5px]">
              <thead className="bg-[#EEF3F8] border-b border-[#DCE3EA] text-[11px] font-semibold uppercase tracking-wider text-[#5A6C7F]">
                <tr>
                  <th scope="col" className="text-left px-4 py-3">Fichier</th>
                  <th scope="col" className="text-left px-3 py-3">Écriture rattachée</th>
                  <th scope="col" className="text-right px-3 py-3">Taille</th>
                  <th scope="col" className="text-left px-3 py-3">Ajoutée le</th>
                  <th scope="col" className="text-right px-4 py-3">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EEF3F8]">
                {bundle.pieces.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-4 py-8 text-center text-[#5A6C7F]">
                      Aucune pièce jointe. Choisissez une écriture puis ajoutez un justificatif.
                    </td>
                  </tr>
                ) : (
                  bundle.pieces.map((p) => {
                    const ec = ecritureMap.get(p.ecritureId);
                    return (
                      <tr key={p.id} className="hover:bg-[#F4F7FA]">
                        <td className="px-4 py-3 font-medium text-[#0F2236] flex items-center gap-2">
                          <Paperclip className="w-4 h-4 text-[#0B4878] shrink-0" />
                          {p.nomFichier}
                        </td>
                        <td className="px-3 py-3 text-[#4F6073]">{ec?.libelle ?? '—'}</td>
                        <td className="px-3 py-3 num">{Math.max(1, Math.round(p.tailleOctets / 1024))} Ko</td>
                        <td className="px-3 py-3 tabular-nums">{formatDateFr(p.createdAt)}</td>
                        <td className="px-4 py-3 text-right space-x-2">
                          <button
                            type="button"
                            onClick={() =>
                              api.downloadFile(`/api/dossiers/${bundle.dossier.id}/pieces/${p.id}/download`, p.nomFichier)
                                .catch((err) => onNotify(err instanceof Error ? err.message : 'Téléchargement impossible', 'error'))
                            }
                            className="inline-flex items-center gap-1 text-[12.5px] font-semibold text-[#0B4878] hover:underline"
                          >
                            <FileDown className="w-3.5 h-3.5" /> Télécharger
                          </button>
                          <button
                            type="button"
                            onClick={async () => {
                              await api.deletePiece(bundle.dossier.id, p.id);
                              await onRefresh();
                              onNotify('Pièce supprimée.', 'info');
                            }}
                            className="inline-flex items-center gap-1 text-[12.5px] font-semibold text-[#C21F29] hover:underline"
                          >
                            <Trash2 className="w-3.5 h-3.5" /> Retirer
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </section>
        </div>
      )}
    </div>
  );
}
