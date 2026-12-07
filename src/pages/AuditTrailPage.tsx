import React, { useMemo, useState } from 'react';
import type { DossierBundle } from '../api';
import { AuditIcon, ExportIcon, HistoriqueIcon } from '../components/icons/ComptaIcons';
import {
  GlassBadge,
  GlassButton,
  GlassEmptyState,
  GlassInput,
  GlassSelect,
  GlassSurface,
} from '../components/glass/GlassKit';

interface AuditTrailPageProps {
  bundle: DossierBundle;
  onNotify: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

export function AuditTrailPage({ bundle, onNotify }: AuditTrailPageProps) {
  const [search, setSearch] = useState('');
  const [actorFilter, setActorFilter] = useState<string>('tous');
  const [actionFilter, setActionFilter] = useState<string>('toutes');

  const actors = useMemo(() => {
    const set = new Set(bundle.audit.map((a) => a.utilisateur));
    return Array.from(set);
  }, [bundle.audit]);

  const actions = useMemo(() => {
    const set = new Set(bundle.audit.map((a) => a.action));
    return Array.from(set);
  }, [bundle.audit]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return [...bundle.audit]
      .sort((a, b) => (a.date < b.date ? 1 : -1))
      .filter((ev) => {
        if (actorFilter !== 'tous' && ev.utilisateur !== actorFilter) return false;
        if (actionFilter !== 'toutes' && ev.action !== actionFilter) return false;
        if (!q) return true;
        return `${ev.utilisateur} ${ev.action} ${ev.objet} ${ev.detail}`
          .toLowerCase()
          .includes(q);
      });
  }, [actionFilter, actorFilter, bundle.audit, search]);

  const handleExportCsv = () => {
    const lines = ['Date;Utilisateur;Action;Objet;Detail'];
    for (const ev of filtered) {
      lines.push(
        [ev.date, ev.utilisateur, ev.action, ev.objet, ev.detail]
          .map((v) => `"${String(v).replace(/"/g, '""')}"`)
          .join(';')
      );
    }
    const blob = new Blob([`\uFEFF${lines.join('\n')}`], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `audit-${bundle.dossier.nom.toLowerCase().replace(/\s+/g, '-')}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    onNotify('Piste d’audit exportée en CSV.', 'success');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="font-display text-[24px] sm:text-[28px] font-bold text-[var(--color-text)]">
            <span className="font-light">Piste</span> d&apos;audit
          </h1>
          </div>
        <GlassButton variant="glass" size="sm" onClick={handleExportCsv}>
          <ExportIcon className="w-4 h-4" />
          <span>Exporter CSV ({filtered.length})</span>
        </GlassButton>
      </div>

      {/* Filtres */}
      <GlassSurface level={1} className="p-5 grid grid-cols-1 md:grid-cols-3 gap-4">
        <GlassInput
          label="Filtrer par mot-clé ou référence"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <GlassSelect
          label="Utilisateur"
          value={actorFilter}
          onChange={(e) => setActorFilter(e.target.value)}
        >
          <option value="tous">Tous les utilisateurs ({actors.length})</option>
          {actors.map((u) => (
            <option key={u} value={u}>
              {u}
            </option>
          ))}
        </GlassSelect>
        <GlassSelect
          label="Type d’opération"
          value={actionFilter}
          onChange={(e) => setActionFilter(e.target.value)}
        >
          <option value="toutes">Toutes les opérations ({actions.length})</option>
          {actions.map((act) => (
            <option key={act} value={act}>
              {act}
            </option>
          ))}
        </GlassSelect>
      </GlassSurface>

      {/* Chronologie */}
      {filtered.length === 0 ? (
        <GlassEmptyState
          title="Aucun événement trouvé"
          description="Modifiez les filtres ou enregistrez une écriture."
          actionLabel={search || actorFilter !== 'tous' || actionFilter !== 'toutes' ? 'Réinitialiser les filtres' : undefined}
          onAction={() => {
            setSearch('');
            setActorFilter('tous');
            setActionFilter('toutes');
          }}
        />
      ) : (
        <div className="space-y-3">
          {filtered.map((ev) => (
            <GlassSurface key={ev.id} level={1} className="p-4 sm:p-5 flex flex-wrap items-start justify-between gap-4">
              <div className="flex items-start gap-3.5 min-w-0">
                <div className="h-10 w-10 rounded-[12px] bg-[#0b4878]/10 dark:bg-[#42c6ae]/15 text-[#0b4878] dark:text-[#42c6ae] flex items-center justify-center shrink-0">
                  <AuditIcon className="w-5 h-5" />
                </div>
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <GlassBadge tone="blue">{ev.action}</GlassBadge>
                    <span className="text-[13.5px] font-bold text-[var(--color-text)] truncate">
                      {ev.objet}
                    </span>
                  </div>
                  <p className="text-[13px] text-[var(--color-text-muted)]">{ev.detail}</p>
                </div>
              </div>
              <div className="text-right shrink-0 space-y-1">
                <div className="text-[12px] font-semibold text-[var(--color-text)]">
                  {ev.utilisateur}
                </div>
                <div className="inline-flex items-center gap-1.5 text-[11.5px] font-mono-num text-[var(--color-text-muted)]">
                  <HistoriqueIcon className="w-3.5 h-3.5" />
                  <span>{new Date(ev.date).toLocaleString('fr-FR')}</span>
                </div>
              </div>
            </GlassSurface>
          ))}
        </div>
      )}
    </div>
  );
}
