import React, { useCallback, useEffect, useState } from 'react';
import { api } from '../api';
import { TARIFS_COMPTA_PLUS, type PlanTarifaire } from '../config/pricing';
import { formatDateFr, formatMontant } from '../lib/accounting';
import type { BillingState, RoleMembre } from '../lib/types';
import {
  AbonnementIcon,
  InfoIcon,
  PdfIcon,
  SuccesIcon,
} from '../components/icons/ComptaIcons';
import {
  GlassBadge,
  GlassButton,
  GlassDrawer,
  GlassInput,
  GlassSegmented,
  GlassSkeleton,
  GlassSurface,
} from '../components/glass/GlassKit';

interface SubscriptionBillingPageProps {
  dossiersCount: number;
  collaboratorsCount: number;
  activeRole?: RoleMembre;
  onNotify: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

export function SubscriptionBillingPage({
  dossiersCount,
  collaboratorsCount,
  activeRole = 'admin',
  onNotify,
}: SubscriptionBillingPageProps) {
  const [billing, setBilling] = useState<BillingState | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);

  const [titulaire, setTitulaire] = useState('');
  const [numeroFacturation, setNumeroFacturation] = useState('');
  const [emailFacturation, setEmailFacturation] = useState('');

  const loadBilling = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.getBilling();
      setBilling(res.billing);
      setTitulaire(res.billing.titulaire || '');
      setEmailFacturation(res.billing.emailFacturation || '');
      setNumeroFacturation(res.billing.referencePaiement || '');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Chargement impossible', 'error');
    } finally {
      setLoading(false);
    }
  }, [onNotify]);

  useEffect(() => {
    loadBilling();
  }, [loadBilling]);

  const cadence = billing?.cadence ?? 'mensuel';
  const activePlanId = billing?.planId ?? 'cabinet';
  const activePlan: PlanTarifaire =
    TARIFS_COMPTA_PLUS.find((p) => p.id === activePlanId) ?? TARIFS_COMPTA_PLUS[1];

  const isAdmin = activeRole === 'admin';

  const handleSelectPlan = async (plan: PlanTarifaire) => {
    if (!isAdmin) {
      onNotify("Seule l'Administration peut changer de formule.", 'error');
      return;
    }
    setSaving(true);
    try {
      const res = await api.updateBilling({ planId: plan.id });
      setBilling(res.billing);
      onNotify(`Formule « ${plan.nom} » activée. Aucun paiement en ligne n’est demandé.`, 'success');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Changement de formule impossible', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleChangeCadence = async (next: 'mensuel' | 'annuel') => {
    if (!isAdmin) {
      onNotify("Seule l'Administration peut changer le rythme de facturation.", 'error');
      return;
    }
    try {
      const res = await api.updateBilling({ cadence: next });
      setBilling(res.billing);
      onNotify(`Facturation passée en ${next === 'mensuel' ? 'mensuel' : 'annuel'}.`, 'success');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Changement impossible', 'error');
    }
  };

  const handleSavePayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!titulaire.trim() || !emailFacturation.trim()) {
      onNotify('Renseignez le titulaire et l’adresse e-mail de facturation.', 'error');
      return;
    }
    setSaving(true);
    try {
      const res = await api.updateBilling({
        titulaire: titulaire.trim(),
        emailFacturation: emailFacturation.trim(),
        referencePaiement: numeroFacturation.trim(),
      });
      setBilling(res.billing);
      setDrawerOpen(false);
      onNotify('Coordonnées de facturation enregistrées.', 'success');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Enregistrement impossible', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDownloadPdf = async (invoiceId: string, reference: string) => {
    try {
      await api.downloadFile(`/api/billing/invoices/${invoiceId}/pdf`, `${reference}.pdf`);
      onNotify(`Quittance ${reference} téléchargée.`, 'success');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Impossible de télécharger la quittance', 'error');
    }
  };

  const formatPrix = (p: PlanTarifaire) =>
    `${(cadence === 'mensuel' ? p.prixMensuelFcfa : p.prixAnnuelFcfa).toLocaleString('fr-FR')} FCFA / mois`;

  if (loading && !billing) {
    return <GlassSkeleton rows={5} />;
  }

  const maxDossiers = activePlanId === 'essentiel' ? 1 : activePlanId === 'cabinet' ? 15 : 99;
  const maxMembres = activePlanId === 'essentiel' ? 2 : activePlanId === 'cabinet' ? 12 : 99;
  const storageUsedGb = Math.round(((billing?.storageUsedMb ?? 0) / 1024) * 100) / 100 || (billing?.storageUsedMb ?? 0) / 1000;
  const storageLimitGb = billing?.storageLimitGb ?? 20;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="text-[11.5px] font-bold uppercase tracking-[0.05em] text-[#0d7a68] dark:text-[#42c6ae] mb-1">
            Abonnement
          </div>
          <h1 className="font-display text-[clamp(2rem,4vw,3rem)] leading-[1.05] tracking-tight font-light text-[var(--color-text)]">
            <span className="font-extrabold">Formule</span> et facturation
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <GlassSegmented
            value={cadence}
            onChange={handleChangeCadence}
            ariaLabel="Rythme de facturation"
            options={[
              { value: 'mensuel', label: 'Mensuel' },
              { value: 'annuel', label: 'Annuel (−16 %)' },
            ]}
          />
          {isAdmin && (
            <GlassButton variant="blue" size="sm" onClick={() => setDrawerOpen(true)}>
              <AbonnementIcon className="w-4 h-4" />
              <span>Coordonnées de facturation</span>
            </GlassButton>
          )}
        </div>
      </div>

      <GlassSurface level={1} className="p-4 flex items-center gap-3">
        <InfoIcon className="w-4 h-4 text-[#0b4878] dark:text-[#42c6ae] shrink-0" />
        <p className="text-[12.5px] text-[var(--color-text-muted)]">
          Tarifs fixés avec CCGS Conseils et Expertises. Titulaire :{' '}
          <strong>{billing?.titulaire || 'Non renseigné'}</strong> ({billing?.emailFacturation || '—'}).
        </p>
      </GlassSurface>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <GlassSurface level={2} className="p-6 lg:col-span-2 space-y-5">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <GlassBadge tone="mint">Formule active</GlassBadge>
              <h2 className="font-display text-[22px] font-bold text-[var(--color-text)] mt-2">
                {activePlan.nom}
              </h2>
              <p className="text-[13px] text-[var(--color-text-muted)] mt-0.5">
                {activePlan.cible}
              </p>
            </div>
            <div className="text-right">
              <div className="font-display text-[24px] font-bold text-[var(--color-text)] tabular-nums">
                {formatPrix(activePlan)}
              </div>
              <div className="text-[12px] text-[var(--color-text-muted)]">
                {cadence === 'mensuel' ? 'Facturation mensuelle' : 'Engagement annuel'}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2 border-t border-[var(--color-border)]">
            {[
              { label: 'Dossiers actifs', val: dossiersCount, max: maxDossiers, unit: 'dossiers' },
              { label: 'Membres et accès', val: collaboratorsCount, max: maxMembres, unit: 'membres' },
              {
                label: 'Stockage pièces',
                val: Number(storageUsedGb.toFixed(2)),
                max: storageLimitGb,
                unit: 'Go',
              },
            ].map((u) => {
              const pct = Math.min(100, Math.round((u.val / Math.max(u.max, 1)) * 100));
              return (
                <div key={u.label} className="space-y-1.5">
                  <div className="flex items-center justify-between text-[12px]">
                    <span className="text-[var(--color-text-muted)] font-medium">{u.label}</span>
                    <span className="font-mono-num font-bold text-[var(--color-text)]">
                      {u.val} / {u.max === 99 ? 'Illimité' : u.max} {u.max === 99 ? '' : u.unit}
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-[var(--color-surface-sunken)] overflow-hidden">
                    <div className="h-full rounded-full bg-[#42c6ae]" style={{ width: `${pct}%` }} />
                  </div>
                </div>
              );
            })}
          </div>
        </GlassSurface>

        <GlassSurface level={1} className="p-6 space-y-3">
          <div className="text-[12px] font-bold uppercase tracking-wider text-[var(--color-text-muted)]">
            Cabinet partenaire
          </div>
          <h3 className="font-display text-[17px] font-bold text-[var(--color-text)]">
            CCGS Conseils et Expertises
          </h3>
          <p className="text-[13px] text-[var(--color-text-muted)] leading-relaxed">
            Accompagnement à la prise en main et à la révision de vos comptes SYSCOHADA et SYSCEBNL.
          </p>
          <GlassButton
            variant="glass"
            size="sm"
            onClick={async () => {
              try {
                const res = await api.updateBilling({ genererQuittance: true });
                setBilling(res.billing);
                onNotify('Quittance générée.', 'success');
              } catch (err) {
                onNotify(err instanceof Error ? err.message : 'Erreur', 'error');
              }
            }}
          >
            Générer une quittance
          </GlassButton>
        </GlassSurface>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        {TARIFS_COMPTA_PLUS.map((plan) => {
          const isCurrent = plan.id === activePlanId;
          const points = Object.values(plan.limites);
          return (
            <GlassSurface
              key={plan.id}
              level={plan.misEnAvant ? 2 : 1}
              className={`p-6 flex flex-col justify-between gap-5 ${
                plan.misEnAvant ? 'border-[#42c6ae]/60' : ''
              }`}
            >
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-display text-[18px] font-bold text-[var(--color-text)]">
                    {plan.nom}
                  </h3>
                  {plan.misEnAvant && <GlassBadge tone="mint">Conseillée</GlassBadge>}
                </div>
                <div className="font-display text-[22px] font-bold text-[var(--color-text)] tabular-nums">
                  {formatPrix(plan)}
                </div>
                <p className="text-[12.5px] text-[var(--color-text-muted)]">{plan.cible}</p>
                <ul className="space-y-2 pt-2 border-t border-[var(--color-border)] text-[13px] text-[var(--color-text)]">
                  {points.map((av) => (
                    <li key={av} className="flex items-start gap-2">
                      <SuccesIcon className="w-4 h-4 text-[#0d7a68] dark:text-[#42c6ae] shrink-0 mt-0.5" />
                      <span>{av}</span>
                    </li>
                  ))}
                </ul>
              </div>
              <GlassButton
                variant={isCurrent ? 'glass' : plan.misEnAvant ? 'mint' : 'blue'}
                size="sm"
                disabled={saving || isCurrent || !isAdmin}
                onClick={() => handleSelectPlan(plan)}
                className="w-full"
              >
                {isCurrent ? 'Formule active' : 'Choisir'}
              </GlassButton>
            </GlassSurface>
          );
        })}
      </div>

      <GlassSurface level={1} className="p-6 space-y-4">
        <h2 className="font-display text-[17px] font-bold text-[var(--color-text)]">
          Quittances
        </h2>
        <div className="overflow-x-auto">
          <table className="w-full text-[13.5px]">
            <thead>
              <tr className="border-b border-[var(--color-border)] text-left text-[11.5px] uppercase tracking-wider text-[var(--color-text-muted)]">
                <th className="py-2.5 pr-4">Référence</th>
                <th className="py-2.5 pr-4">Date</th>
                <th className="py-2.5 pr-4">Formule</th>
                <th className="py-2.5 pr-4 text-right">Montant</th>
                <th className="py-2.5 pr-4">Statut</th>
                <th className="py-2.5 text-right">Action</th>
              </tr>
            </thead>
            <tbody>
              {(billing?.invoices ?? []).map((f) => (
                <tr key={f.id} className="border-b border-[var(--color-border)]/70">
                  <td className="py-3 pr-4 font-mono-num font-semibold text-[var(--color-text)]">{f.reference}</td>
                  <td className="py-3 pr-4 font-mono-num text-[var(--color-text-muted)]">{formatDateFr(f.date)}</td>
                  <td className="py-3 pr-4 text-[var(--color-text)]">{f.formule} ({f.cadence})</td>
                  <td className="py-3 pr-4 text-right font-mono-num font-semibold text-[var(--color-text)]">
                    {formatMontant(f.montantFcfa)} FCFA
                  </td>
                  <td className="py-3 pr-4">
                    <GlassBadge tone="mint">{f.statut === 'reglee' ? 'Réglée' : 'En attente'}</GlassBadge>
                  </td>
                  <td className="py-3 text-right">
                    <GlassButton
                      variant="ghost"
                      size="sm"
                      onClick={() => handleDownloadPdf(f.id, f.reference)}
                    >
                      <PdfIcon className="w-4 h-4" />
                      <span>PDF</span>
                    </GlassButton>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </GlassSurface>

      <GlassDrawer
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        title="Coordonnées de facturation"
        subtitle="Ces informations figurent sur vos quittances."
      >
        <form onSubmit={handleSavePayment} className="space-y-4">
          <GlassInput
            label="Raison sociale ou titulaire"
            required
            value={titulaire}
            onChange={(e) => setTitulaire(e.target.value)}
          />
          <GlassInput
            label="E-mail de réception des factures"
            type="email"
            required
            value={emailFacturation}
            onChange={(e) => setEmailFacturation(e.target.value)}
          />
          <GlassInput
            label="Référence de règlement (facultative)"
            value={numeroFacturation}
            onChange={(e) => setNumeroFacturation(e.target.value)}
          />
          <div className="pt-2 flex justify-end gap-2">
            <GlassButton variant="ghost" onClick={() => setDrawerOpen(false)}>
              Annuler
            </GlassButton>
            <GlassButton type="submit" variant="mint" disabled={saving}>
              {saving ? 'Enregistrement…' : 'Enregistrer'}
            </GlassButton>
          </div>
        </form>
      </GlassDrawer>
    </div>
  );
}
