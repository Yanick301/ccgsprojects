import React, { useEffect, useState } from 'react';
import { FloatField } from '../components/glass/GlassKit';
import {
  CheckCircle2,
  KeyRound,
  Lock,
  Plus,
  ShieldCheck,
  Trash2,
  UserPlus,
  Users,
} from 'lucide-react';
import { api, type DossierBundle, type DossierSummary } from '../api';
import type { Exercice, RoleMembre, SubAccountSummary, TypeJournal, UtilisateurCompte } from '../lib/types';

interface EquipePageProps {
  mode: 'journaux' | 'equipe';
  bundle: DossierBundle;
  dossiers: DossierSummary[];
  exercice: Exercice;
  authUser: UtilisateurCompte;
  activeRole: RoleMembre;
  onRefresh: () => Promise<void>;
  onNotify: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

const ROLE_LABELS: Record<RoleMembre, string> = {
  admin: 'Administration',
  valideur: 'Collaboration · Valideur',
  saisie: 'Collaboration · Saisie',
  lecture: 'Lecture seule',
  inspection: 'Inspection',
};

export function EquipePage({
  mode,
  bundle,
  dossiers,
  exercice,
  authUser,
  activeRole,
  onRefresh,
  onNotify,
}: EquipePageProps) {
  const isAdmin = authUser.roleDefaut === 'admin' && activeRole === 'admin';

  // Journal form
  const [jCode, setJCode] = useState('');
  const [jLib, setJLib] = useState('');
  const [jType, setJType] = useState<TypeJournal>('od');

  // Sub-account form
  const [subAccounts, setSubAccounts] = useState<SubAccountSummary[]>([]);
  const [loadingSubs, setLoadingSubs] = useState(false);
  const [sNom, setSNom] = useState('');
  const [sEmail, setSEmail] = useState('');
  const [sPassword, setSPassword] = useState('');
  const [sRole, setSRole] = useState<RoleMembre>('saisie');
  const [sExpire, setSExpire] = useState('');
  const [selectedDossierIds, setSelectedDossierIds] = useState<string[]>([bundle.dossier.id]);
  const [creatingSub, setCreatingSub] = useState(false);
  const [resetPwId, setResetPwId] = useState<string | null>(null);
  const [newPwValue, setNewPwValue] = useState('');

  const loadSubAccounts = async () => {
    if (!isAdmin) return;
    setLoadingSubs(true);
    try {
      const res = await api.listSubAccounts();
      setSubAccounts(res.subaccounts);
    } catch {
      // silent if non-admin
    } finally {
      setLoadingSubs(false);
    }
  };

  useEffect(() => {
    if (mode === 'equipe' && isAdmin) {
      loadSubAccounts();
    }
  }, [mode, isAdmin, bundle.dossier.id]);

  useEffect(() => {
    setSelectedDossierIds((prev) =>
      prev.length > 0 ? prev : [bundle.dossier.id]
    );
  }, [bundle.dossier.id]);

  return (
    <div className="space-y-6">
      <div>
        <div className="text-[12px] font-semibold tracking-wider uppercase text-[#0D7A68] mb-1">
          {mode === 'journaux' ? 'Définitions' : 'Administration'}
        </div>
        <h1 className="font-display text-[clamp(2rem,4vw,3rem)] leading-[1.05] tracking-tight font-extrabold text-[var(--color-text)]">
          {mode === 'journaux' ? 'Journaux' : 'Équipe et accès'}
        </h1>
        </div>

      {mode === 'journaux' && (
        <div className="space-y-5">
          {isAdmin && (
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                try {
                  await api.createJournal(bundle.dossier.id, { code: jCode, libelle: jLib, type: jType });
                  setJCode('');
                  setJLib('');
                  await onRefresh();
                  onNotify('Journal créé.', 'success');
                } catch (err) {
                  onNotify(err instanceof Error ? err.message : 'Erreur', 'error');
                }
              }}
              className="card-surface p-5 grid grid-cols-1 sm:grid-cols-12 gap-3 items-end"
            >
              <div className="sm:col-span-2">
                <label className="block text-[12px] font-semibold text-[#4F6073] mb-1">Code (1–6 car.)</label>
                <input
                  type="text"
                  required
                  maxLength={6}
                  value={jCode}
                  onChange={(e) => setJCode(e.target.value.toUpperCase())}
                  className="w-full h-9 px-2.5 rounded-lg border border-[#7A8A9A] font-mono-num text-[13px]"
                />
              </div>
              <div className="sm:col-span-5">
                <label className="block text-[12px] font-semibold text-[#4F6073] mb-1">Libellé du journal</label>
                <input
                  type="text"
                  required
                  value={jLib}
                  onChange={(e) => setJLib(e.target.value)}
                  className="w-full h-9 px-2.5 rounded-lg border border-[#7A8A9A] text-[13px]"
                />
              </div>
              <div className="sm:col-span-3">
                <label className="block text-[12px] font-semibold text-[#4F6073] mb-1">Type</label>
                <select
                  value={jType}
                  onChange={(e) => setJType(e.target.value as TypeJournal)}
                  className="w-full h-9 px-2.5 rounded-lg border border-[#7A8A9A] bg-white text-[13px]"
                >
                  <option value="achats">Achats</option>
                  <option value="ventes">Ventes</option>
                  <option value="banque">Banque</option>
                  <option value="caisse">Caisse</option>
                  <option value="od">Opérations diverses</option>
                  <option value="a_nouveaux">À-nouveaux</option>
                </select>
              </div>
              <div className="sm:col-span-2">
                <button
                  type="submit"
                  className="w-full h-9 rounded-lg bg-[#0B4878] text-white text-[13px] font-semibold inline-flex items-center justify-center gap-1"
                >
                  <Plus className="w-4 h-4" /> Créer
                </button>
              </div>
            </form>
          )}

          <section className="card-surface overflow-hidden">
            <table className="w-full text-[13.5px]">
              <thead className="bg-[#EEF3F8] border-b border-[#DCE3EA] text-[11px] font-semibold uppercase text-[#5A6C7F]">
                <tr>
                  <th scope="col" className="text-left px-4 py-3">Code</th>
                  <th scope="col" className="text-left px-3 py-3">Libellé</th>
                  <th scope="col" className="text-left px-3 py-3">Type</th>
                  <th scope="col" className="text-left px-3 py-3">Statut</th>
                  <th scope="col" className="text-right px-4 py-3">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EEF3F8]">
                {bundle.journaux.map((j) => (
                  <tr key={j.id}>
                    <td className="px-4 py-3 font-mono-num font-bold text-[#0B4878]">{j.code}</td>
                    <td className="px-3 py-3 font-medium">{j.libelle}</td>
                    <td className="px-3 py-3 text-[#4F6073] uppercase text-[12px]">{j.type}</td>
                    <td className="px-3 py-3">
                      <span
                        className={`px-2 py-0.5 rounded-full text-[11.5px] font-semibold ${
                          j.actif ? 'bg-[#E2F6F2] text-[#0D7A68]' : 'bg-[#EEF3F8] text-[#5A6C7F]'
                        }`}
                      >
                        {j.actif ? 'Actif' : 'Désactivé'}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      {isAdmin ? (
                        <button
                          type="button"
                          onClick={async () => {
                            await api.updateJournal(bundle.dossier.id, j.id, { actif: !j.actif });
                            await onRefresh();
                          }}
                          className="text-[12.5px] font-semibold text-[#0B4878] hover:underline"
                        >
                          {j.actif ? 'Désactiver' : 'Activer'}
                        </button>
                      ) : (
                        <span className="text-[12px] text-[#5A6C7F]">Lecture</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        </div>
      )}

      {mode === 'equipe' && (
        <div className="space-y-6">
          {/* Role Matrix Summary */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
            <div className="card-surface p-4 space-y-1 bg-white">
              <div className="flex items-center gap-2 text-[12.5px] font-bold text-[#0B4878]">
                <ShieldCheck className="w-4 h-4" />
                <span>Administration</span>
              </div>
              <p className="text-[12.5px] text-[#4F6073]">
                Crée les entités et les sous-comptes, valide et extourne les écritures, clôture l&apos;exercice.
              </p>
            </div>
            <div className="card-surface p-4 space-y-1 bg-white">
              <div className="flex items-center gap-2 text-[12.5px] font-bold text-[#0D7A68]">
                <Users className="w-4 h-4" />
                <span>Sous-compte Collaboration</span>
              </div>
              <p className="text-[12.5px] text-[#4F6073]">
                Saisit les brouillons, lettre et rapproche. Le profil Valideur peut aussi valider.
              </p>
            </div>
            <div className="card-surface p-4 space-y-1 bg-white">
              <div className="flex items-center gap-2 text-[12.5px] font-bold text-[#8A5A00]">
                <Lock className="w-4 h-4" />
                <span>Sous-compte Inspection</span>
              </div>
              <p className="text-[12.5px] text-[#4F6073]">
                Accès temporaire en lecture seule, avec date d&apos;expiration.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            {/* Sub-accounts & Access */}
            <section className="lg:col-span-12 card-surface p-5 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 font-display font-bold text-[17px] text-[#0F2236]">
                  <UserPlus className="w-5 h-5 text-[#0B4878]" />
                  <span>Sous-comptes</span>
                </div>
                <span className="text-[12px] font-semibold px-2.5 py-0.5 rounded-full bg-[#E6EFF7] text-[#0B4878]">
                  Profil : {ROLE_LABELS[activeRole]}
                </span>
              </div>

              {!isAdmin ? (
                <div className="rounded-lg border border-[#DCE3EA] bg-[#F4F7FA] p-4 text-[13px] text-[#4F6073]">
                  Seule l&apos;<strong>Administration</strong> peut créer ou modifier des sous-comptes. Votre profil actuel : <strong>{ROLE_LABELS[activeRole]}</strong>.
                </div>
              ) : (
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    setCreatingSub(true);
                    try {
                      await api.createSubAccount({
                        nom: sNom,
                        email: sEmail,
                        password: sPassword,
                        role: sRole,
                        expireLe: sRole === 'inspection' ? sExpire : null,
                        dossierIds: selectedDossierIds,
                      });
                      setSNom('');
                      setSEmail('');
                      setSPassword('');
                      setSExpire('');
                      await Promise.all([loadSubAccounts(), onRefresh()]);
                      onNotify('Sous-compte créé.', 'success');
                    } catch (err) {
                      onNotify(err instanceof Error ? err.message : 'Création impossible', 'error');
                    } finally {
                      setCreatingSub(false);
                    }
                  }}
                  className="bg-[#F4F7FA] p-4 rounded-[12px] border border-[#DCE3EA] space-y-3"
                >
                  <div className="text-[13px] font-bold text-[#0F2236]">
                    Créer un nouveau sous-compte (Collaboration ou Inspection)
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <FloatField label="Nom complet"><input
                      type="text"
                      required
                      placeholder=" "
                      value={sNom}
                      onChange={(e) => setSNom(e.target.value)}
                      className="h-9 px-2.5 rounded-lg border border-[#7A8A9A] bg-white text-[13px]"
                    /></FloatField>
                    <FloatField label="E-mail de connexion"><input
                      type="email"
                      required
                      placeholder=" "
                      value={sEmail}
                      onChange={(e) => setSEmail(e.target.value)}
                      className="h-9 px-2.5 rounded-lg border border-[#7A8A9A] bg-white text-[13px]"
                    /></FloatField>
                    <FloatField label="Mot de passe initial (min. 6 car.)"><input
                      type="password"
                      required
                      minLength={6}
                      placeholder=" "
                      value={sPassword}
                      onChange={(e) => setSPassword(e.target.value)}
                      className="h-9 px-2.5 rounded-lg border border-[#7A8A9A] bg-white text-[13px]"
                    /></FloatField>
                    <select
                      aria-label="Profil du sous-compte"
                      value={sRole}
                      onChange={(e) => setSRole(e.target.value as RoleMembre)}
                      className="h-9 px-2.5 rounded-lg border border-[#7A8A9A] bg-white text-[13px]"
                    >
                      <option value="saisie">Collaboration · Saisie</option>
                      <option value="valideur">Collaboration · Valideur</option>
                      <option value="lecture">Lecture seule</option>
                      <option value="inspection">Inspection (temporaire)</option>
                    </select>
                    {sRole === 'inspection' && (
                      <div className="sm:col-span-2">
                        <label htmlFor="sub-expire" className="block text-[11.5px] font-semibold text-[#8A5A00] mb-1">
                          Date d&apos;expiration obligatoire pour l&apos;Inspection
                        </label>
                        <input
                          id="sub-expire"
                          type="date"
                          required
                          value={sExpire}
                          onChange={(e) => setSExpire(e.target.value)}
                          className="w-full h-9 px-2.5 rounded-lg border border-[#7A8A9A] bg-white text-[13px]"
                        />
                      </div>
                    )}
                  </div>

                  {dossiers.length > 0 && (
                    <div className="space-y-1.5">
                      <div className="text-[11.5px] font-semibold text-[#4F6073]">
                        Dossiers autorisés pour ce sous-compte :
                      </div>
                      <div className="flex flex-wrap gap-2">
                        {dossiers.map((d) => {
                          const checked = selectedDossierIds.includes(d.id);
                          return (
                            <label
                              key={d.id}
                              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border text-[12px] cursor-pointer ${
                                checked
                                  ? 'bg-[#E6EFF7] border-[#0B4878] text-[#0B4878] font-semibold'
                                  : 'bg-white border-[#DCE3EA] text-[#4F6073]'
                              }`}
                            >
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={(e) => {
                                  setSelectedDossierIds((prev) =>
                                    e.target.checked
                                      ? [...prev, d.id]
                                      : prev.filter((id) => id !== d.id)
                                  );
                                }}
                                className="accent-[#0B4878]"
                              />
                              <span>{d.nom}</span>
                            </label>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={creatingSub}
                    className="w-full h-9 rounded-lg bg-[#0B4878] hover:bg-[#083A63] text-white text-[13px] font-semibold inline-flex items-center justify-center gap-1.5"
                  >
                    <Plus className="w-4 h-4" />
                    {creatingSub ? 'Création…' : 'Créer le sous-compte'}
                  </button>
                </form>
              )}

              {/* Sub-accounts List (for Admin) */}
              {isAdmin && (
                <div className="space-y-2">
                  <div className="text-[12.5px] font-bold text-[#4F6073]">
                    Sous-comptes ({loadingSubs ? '...' : subAccounts.length})
                  </div>
                  {subAccounts.length === 0 ? (
                    <div className="text-[13px] text-[#5A6C7F] py-3">
                      Aucun sous-compte. Créez-en un ci-dessus.
                    </div>
                  ) : (
                    <div className="divide-y divide-[#EEF3F8] border border-[#DCE3EA] rounded-[10px]">
                      {subAccounts.map((sub) => (
                        <div key={sub.id} className="p-3.5 space-y-2 text-[13px]">
                          <div className="flex flex-wrap items-start justify-between gap-2">
                            <div>
                              <div className="font-semibold text-[#0F2236] flex items-center gap-2">
                                <span>{sub.nom}</span>
                                <span
                                  className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${
                                    sub.actif
                                      ? 'bg-[#E2F6F2] text-[#0D7A68]'
                                      : 'bg-[#FDECEC] text-[#C21F29]'
                                  }`}
                                >
                                  {sub.actif ? 'Actif' : 'Suspendu'}
                                </span>
                              </div>
                              <div className="text-[#4F6073] text-[12.5px] mt-0.5">
                                {sub.email} · <strong className="text-[#0B4878]">{ROLE_LABELS[sub.roleDefaut]}</strong>
                                {sub.expireLe && <span className="text-[#8A5A00]"> · Expire le {sub.expireLe}</span>}
                              </div>
                              <div className="text-[11.5px] text-[#5A6C7F] mt-0.5">
                                {sub.dossierIds.length} dossier(s) autorisé(s)
                              </div>
                            </div>

                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={async () => {
                                  await api.updateSubAccount(sub.id, { actif: !sub.actif });
                                  await loadSubAccounts();
                                  onNotify(sub.actif ? 'Sous-compte suspendu.' : 'Sous-compte réactivé.', 'info');
                                }}
                                className="h-8 px-2.5 rounded-md border border-[#C4CFDA] bg-white hover:bg-[#F4F7FA] text-[12px] font-semibold text-[#0F2236]"
                              >
                                {sub.actif ? 'Suspendre' : 'Réactiver'}
                              </button>
                              <button
                                type="button"
                                title="Réinitialiser le mot de passe"
                                onClick={() => {
                                  setResetPwId((cur) => (cur === sub.id ? null : sub.id));
                                  setNewPwValue('');
                                }}
                                className="p-1.5 rounded-md border border-[#C4CFDA] bg-white hover:bg-[#F4F7FA] text-[#0B4878]"
                              >
                                <KeyRound className="w-3.5 h-3.5" />
                              </button>
                              {(
                                <button
                                  type="button"
                                  title={`Supprimer ${sub.email}`}
                                  onClick={async () => {
                                    await api.deleteSubAccount(sub.id);
                                    await Promise.all([loadSubAccounts(), onRefresh()]);
                                    onNotify('Sous-compte supprimé.', 'info');
                                  }}
                                  className="p-1.5 rounded-md text-[#5A6C7F] hover:text-[#C21F29]"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              )}
                            </div>
                          </div>

                          {resetPwId === sub.id && (
                            <div className="flex items-center gap-2 pt-1">
                              <FloatField label="Nouveau mot de passe (min. 6 car.)"><input
                                type="password"
                                minLength={6}
                                placeholder=" "
                                value={newPwValue}
                                onChange={(e) => setNewPwValue(e.target.value)}
                                className="flex-1 h-8 px-2.5 rounded-md border border-[#7A8A9A] text-[12.5px]"
                              /></FloatField>
                              <button
                                type="button"
                                onClick={async () => {
                                  try {
                                    await api.updateSubAccount(sub.id, { password: newPwValue });
                                    setResetPwId(null);
                                    setNewPwValue('');
                                    onNotify('Mot de passe mis à jour.', 'success');
                                  } catch (err) {
                                    onNotify(err instanceof Error ? err.message : 'Erreur', 'error');
                                  }
                                }}
                                className="h-8 px-3 rounded-md bg-[#0D7A68] text-white text-[12px] font-semibold"
                              >
                                Enregistrer
                              </button>
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* Members attached to current dossier */}
              <div className="pt-2 border-t border-[#DCE3EA]">
                <div className="text-[12.5px] font-bold text-[#4F6073] mb-2">
                  Accès actifs sur « {bundle.dossier.nom} » ({bundle.membres.length})
                </div>
                <div className="divide-y divide-[#EEF3F8]">
                  {bundle.membres.map((m) => (
                    <div key={m.id} className="py-2.5 flex items-center justify-between gap-2 text-[13px]">
                      <div>
                        <div className="font-semibold text-[#0F2236] flex items-center gap-1.5">
                          <CheckCircle2 className="w-3.5 h-3.5 text-[#0D7A68]" />
                          <span>{m.nom}</span>
                        </div>
                        <div className="text-[#4F6073] text-[12px]">
                          {m.email} · <strong className="uppercase text-[#0B4878]">{m.role}</strong>
                          {m.expireLe && <span className="text-[#8A5A00]"> (expire {m.expireLe})</span>}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </section>
          </div>
        </div>
      )}
    </div>
  );
}
