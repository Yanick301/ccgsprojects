import React from 'react';

export interface ComptaIconProps {
  className?: string;
  glass?: boolean;
  'aria-hidden'?: boolean;
}

interface BaseProps extends ComptaIconProps {
  children: React.ReactNode;
}

function SvgBase({ className = 'w-5 h-5', glass = false, children }: BaseProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.6}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={`shrink-0 transition-transform duration-200 ${className}`}
    >
      {glass && (
        <rect
          x="2.25"
          y="2.25"
          width="19.5"
          height="19.5"
          rx="6"
          fill="rgba(66, 198, 174, 0.22)"
          stroke="rgba(255, 255, 255, 0.45)"
          strokeWidth={1}
        />
      )}
      {children}
    </svg>
  );
}

const MINT = '#42c6ae';

export function DashboardIcon(p: ComptaIconProps) {
  return (
    <SvgBase {...p}>
      <rect x="3" y="3" width="8" height="8" rx="2" />
      <rect x="13" y="3" width="8" height="5" rx="2" stroke={MINT} />
      <rect x="13" y="10" width="8" height="11" rx="2" />
      <rect x="3" y="13" width="8" height="8" rx="2" />
    </SvgBase>
  );
}

export function DossierIcon(p: ComptaIconProps) {
  return (
    <SvgBase {...p}>
      <path d="M3 7a2 2 0 0 1 2-2h4.2l2 2.2H19a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7Z" />
      <path d="M8 13h8" stroke={MINT} />
    </SvgBase>
  );
}

export function EcritureIcon(p: ComptaIconProps) {
  return (
    <SvgBase {...p}>
      <path d="M4 20h4.2L19 9.2a1.8 1.8 0 0 0 0-2.6l-1.6-1.6a1.8 1.8 0 0 0-2.6 0L4 15.8V20Z" />
      <path d="m13.2 6.8 4 4" stroke={MINT} />
      <path d="M12 20h8" />
    </SvgBase>
  );
}

export function PieceIcon(p: ComptaIconProps) {
  return (
    <SvgBase {...p}>
      <path d="M15.5 7.5 8.8 14.2a2.4 2.4 0 1 0 3.4 3.4l7-7a4 4 0 0 0-5.6-5.7l-7.2 7.2a5.5 5.5 0 0 0 7.8 7.8L19 15" />
      <circle cx="17" cy="7" r="1" fill={MINT} stroke="none" />
    </SvgBase>
  );
}

export function JournalIcon(p: ComptaIconProps) {
  return (
    <SvgBase {...p}>
      <path d="M5 4h11a3 3 0 0 1 3 3v13H7a2 2 0 0 1-2-2V4Z" />
      <path d="M9 9h6M9 13h4" stroke={MINT} />
      <path d="M5 18h14" />
    </SvgBase>
  );
}

export function GrandLivreIcon(p: ComptaIconProps) {
  return (
    <SvgBase {...p}>
      <path d="M3 5.5A2.5 2.5 0 0 1 5.5 3H12v17H5.5A2.5 2.5 0 0 1 3 17.5v-12Z" />
      <path d="M21 5.5A2.5 2.5 0 0 0 18.5 3H12v17h6.5a2.5 2.5 0 0 0 2.5-2.5v-12Z" />
      <path d="M6.5 8h2.5M15 8h2.5M15 12h2.5" stroke={MINT} />
    </SvgBase>
  );
}

export function BalanceIcon(p: ComptaIconProps) {
  return (
    <SvgBase {...p}>
      <path d="M12 4v16M7 20h10" />
      <path d="M5 7h14" stroke={MINT} />
      <path d="m6 7-2.5 6h5L6 7Zm12 0-2.5 6h5L18 7Z" />
    </SvgBase>
  );
}

export function BilanIcon(p: ComptaIconProps) {
  return (
    <SvgBase {...p}>
      <rect x="3" y="4" width="18" height="16" rx="2.5" />
      <path d="M12 4v16" stroke={MINT} />
      <path d="M6.5 9h2.5M6.5 13h2.5M15 9h2.5M15 13h2.5" />
    </SvgBase>
  );
}

export function ResultatIcon(p: ComptaIconProps) {
  return (
    <SvgBase {...p}>
      <path d="M4 19h16" />
      <path d="m5 15 4.5-4.5 3.5 3L19 7" stroke={MINT} />
      <path d="M15.5 7H19v3.5" stroke={MINT} />
    </SvgBase>
  );
}

export function FluxIcon(p: ComptaIconProps) {
  return (
    <SvgBase {...p}>
      <path d="M4 8h13l-2.5-2.5" stroke={MINT} />
      <path d="M20 16H7l2.5 2.5" />
      <circle cx="12" cy="12" r="1.5" fill={MINT} stroke="none" />
    </SvgBase>
  );
}

export function PlanComptableIcon(p: ComptaIconProps) {
  return (
    <SvgBase {...p}>
      <path d="M5 5h4v4H5zM13 7h6M13 13h6M13 19h6" />
      <path d="M7 9v10h4M7 13h4" stroke={MINT} />
    </SvgBase>
  );
}

export function LettrageIcon(p: ComptaIconProps) {
  return (
    <SvgBase {...p}>
      <path d="M9 15 15 9" stroke={MINT} />
      <path d="M10.5 6.5 12 5a4.2 4.2 0 1 1 6 6l-1.5 1.5" />
      <path d="M13.5 17.5 12 19a4.2 4.2 0 1 1-6-6l1.5-1.5" />
    </SvgBase>
  );
}

export function RapprochementIcon(p: ComptaIconProps) {
  return (
    <SvgBase {...p}>
      <rect x="3" y="4" width="7" height="16" rx="2" />
      <rect x="14" y="4" width="7" height="16" rx="2" />
      <path d="M10 9h4M10 15h4" stroke={MINT} />
    </SvgBase>
  );
}

export function BanqueIcon(p: ComptaIconProps) {
  return (
    <SvgBase {...p}>
      <path d="M3 9.5 12 4l9 5.5H3Z" />
      <path d="M6 10v8M10 10v8M14 10v8M18 10v8" />
      <path d="M3 20h18" stroke={MINT} />
    </SvgBase>
  );
}

export function CaisseIcon(p: ComptaIconProps) {
  return (
    <SvgBase {...p}>
      <rect x="3" y="6" width="18" height="12" rx="2.5" />
      <circle cx="12" cy="12" r="2.5" stroke={MINT} />
      <path d="M6.5 9.5h.5M17 14.5h.5" />
    </SvgBase>
  );
}

export function ImmobilisationIcon(p: ComptaIconProps) {
  return (
    <SvgBase {...p}>
      <path d="M4 20V6a2 2 0 0 1 2-2h7v16" />
      <path d="M13 10h5a2 2 0 0 1 2 2v8H4" />
      <path d="M7.5 8.5h2M7.5 12.5h2M16 14h1.5" stroke={MINT} />
    </SvgBase>
  );
}

export function AmortissementIcon(p: ComptaIconProps) {
  return (
    <SvgBase {...p}>
      <path d="M4 5v15h16" />
      <path d="M6 8c5 0 7 4 13 8" stroke={MINT} />
      <circle cx="19" cy="16" r="1.4" fill={MINT} stroke="none" />
    </SvgBase>
  );
}

export function BudgetIcon(p: ComptaIconProps) {
  return (
    <SvgBase {...p}>
      <path d="M12 3a9 9 0 1 0 9 9h-9V3Z" />
      <path d="M15.5 3.8A9 9 0 0 1 20.2 8.5H15.5V3.8Z" stroke={MINT} />
    </SvgBase>
  );
}

export function AnalytiqueIcon(p: ComptaIconProps) {
  return (
    <SvgBase {...p}>
      <circle cx="6" cy="6" r="2.5" />
      <circle cx="18" cy="6" r="2.5" stroke={MINT} />
      <circle cx="12" cy="18" r="2.5" />
      <path d="M8 7.8 11 15.6M16 7.8 13 15.6" />
    </SvgBase>
  );
}

export function ClientIcon(p: ComptaIconProps) {
  return (
    <SvgBase {...p}>
      <circle cx="10" cy="8" r="3.2" />
      <path d="M4 19a6 6 0 0 1 12 0" />
      <path d="m16 11 1.6 1.6L21 9.2" stroke={MINT} />
    </SvgBase>
  );
}

export function FournisseurIcon(p: ComptaIconProps) {
  return (
    <SvgBase {...p}>
      <path d="M3 7h11v9H3z" />
      <path d="M14 10h4l3 3v3h-7v-6Z" stroke={MINT} />
      <circle cx="7" cy="18" r="1.6" />
      <circle cx="17.5" cy="18" r="1.6" />
    </SvgBase>
  );
}

export function TvaIcon(p: ComptaIconProps) {
  return (
    <SvgBase {...p}>
      <rect x="4" y="4" width="16" height="16" rx="3" />
      <path d="m8.5 15.5 7-7" stroke={MINT} />
      <circle cx="9" cy="9" r="1.2" />
      <circle cx="15" cy="15" r="1.2" />
    </SvgBase>
  );
}

export function ImpotIcon(p: ComptaIconProps) {
  return (
    <SvgBase {...p}>
      <path d="M6 3h9l4 4v14H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Z" />
      <path d="M9 12h6M9 16h4" stroke={MINT} />
    </SvgBase>
  );
}

export function PaieIcon(p: ComptaIconProps) {
  return (
    <SvgBase {...p}>
      <rect x="3" y="5" width="18" height="14" rx="2.5" />
      <path d="M7 10h6M7 14h4" />
      <circle cx="16.5" cy="12" r="2" stroke={MINT} />
    </SvgBase>
  );
}

export function ImportIcon(p: ComptaIconProps) {
  return (
    <SvgBase {...p}>
      <path d="M12 4v11" stroke={MINT} />
      <path d="m8.5 11.5 3.5 3.5 3.5-3.5" stroke={MINT} />
      <path d="M4 16v3a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-3" />
    </SvgBase>
  );
}

export function ExportIcon(p: ComptaIconProps) {
  return (
    <SvgBase {...p}>
      <path d="M12 15V4" stroke={MINT} />
      <path d="m8.5 7.5 3.5-3.5 3.5 3.5" stroke={MINT} />
      <path d="M4 16v3a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-3" />
    </SvgBase>
  );
}

export function PdfIcon(p: ComptaIconProps) {
  return (
    <SvgBase {...p}>
      <path d="M6 3h8l5 5v12a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1Z" />
      <path d="M14 3v5h5" />
      <path d="M8.5 15h3a1.5 1.5 0 0 0 0-3h-3v5" stroke={MINT} />
    </SvgBase>
  );
}

export function ExcelIcon(p: ComptaIconProps) {
  return (
    <SvgBase {...p}>
      <rect x="4" y="3" width="16" height="18" rx="2.5" />
      <path d="M4 9h16M4 15h16M10 9v12" />
      <path d="M13.5 12h3.5" stroke={MINT} />
    </SvgBase>
  );
}

export function SuggestionIcon(p: ComptaIconProps) {
  return (
    <SvgBase {...p}>
      <path d="M12 3c1.2 4 3 5.8 7 7-4 1.2-5.8 3-7 7-1.2-4-3-5.8-7-7 4-1.2 5.8-3 7-7Z" stroke={MINT} />
      <circle cx="18.5" cy="18.5" r="1.5" />
      <circle cx="5.5" cy="5.5" r="1.2" />
    </SvgBase>
  );
}

export function EtincelleIcon(p: ComptaIconProps) {
  return (
    <SvgBase {...p}>
      <path d="M12 4v16M4 12h16" stroke={MINT} />
      <path d="m7 7 10 10M17 7 7 17" strokeOpacity={0.55} />
    </SvgBase>
  );
}

export function CadenasIcon(p: ComptaIconProps) {
  return (
    <SvgBase {...p}>
      <rect x="5" y="11" width="14" height="9" rx="2.5" />
      <path d="M8 11V7.5a4 4 0 1 1 8 0V11" />
      <circle cx="12" cy="15.5" r="1.2" fill={MINT} stroke="none" />
    </SvgBase>
  );
}

export function BouclierIcon(p: ComptaIconProps) {
  return (
    <SvgBase {...p}>
      <path d="M12 3 4.5 6.2v5.4c0 5 3.3 8.4 7.5 9.6 4.2-1.2 7.5-4.6 7.5-9.6V6.2L12 3Z" />
      <path d="m9 12 2 2 4-4" stroke={MINT} />
    </SvgBase>
  );
}

export function CleIcon(p: ComptaIconProps) {
  return (
    <SvgBase {...p}>
      <circle cx="8" cy="15" r="3.5" />
      <path d="m10.8 12.2 8.2-8.2M16 7l2.5 2.5" stroke={MINT} />
    </SvgBase>
  );
}

export function UtilisateurIcon(p: ComptaIconProps) {
  return (
    <SvgBase {...p}>
      <circle cx="12" cy="8" r="3.5" />
      <path d="M5 20a7 7 0 0 1 14 0" />
      <circle cx="12" cy="8" r="1" fill={MINT} stroke="none" />
    </SvgBase>
  );
}

export function EquipeIcon(p: ComptaIconProps) {
  return (
    <SvgBase {...p}>
      <circle cx="9" cy="8.5" r="3" />
      <path d="M3.5 19a5.5 5.5 0 0 1 11 0" />
      <circle cx="16.5" cy="9.5" r="2.2" stroke={MINT} />
      <path d="M16 14.5a4.5 4.5 0 0 1 4.5 4.5" stroke={MINT} />
    </SvgBase>
  );
}

export function RoleIcon(p: ComptaIconProps) {
  return (
    <SvgBase {...p}>
      <rect x="3" y="5" width="18" height="14" rx="2.5" />
      <circle cx="8.5" cy="11" r="2" />
      <path d="M13 10h5M13 14h3.5" stroke={MINT} />
    </SvgBase>
  );
}

export function InvitationIcon(p: ComptaIconProps) {
  return (
    <SvgBase {...p}>
      <rect x="3" y="5" width="18" height="14" rx="2.5" />
      <path d="m4 7 8 6 8-6" stroke={MINT} />
    </SvgBase>
  );
}

export function NotificationIcon(p: ComptaIconProps) {
  return (
    <SvgBase {...p}>
      <path d="M6 15.5h12l-1.5-2.5V10a4.5 4.5 0 1 0-9 0v3L6 15.5Z" />
      <path d="M10 18.5a2 2 0 0 0 4 0" />
      <circle cx="17.5" cy="6.5" r="1.5" fill={MINT} stroke="none" />
    </SvgBase>
  );
}

export function RechercheIcon(p: ComptaIconProps) {
  return (
    <SvgBase {...p}>
      <circle cx="11" cy="11" r="6.5" />
      <path d="m16 16 4.5 4.5" stroke={MINT} />
    </SvgBase>
  );
}

export function FiltreIcon(p: ComptaIconProps) {
  return (
    <SvgBase {...p}>
      <path d="M4 5h16l-6 7v6l-4 2v-8L4 5Z" />
      <path d="M8 8h8" stroke={MINT} />
    </SvgBase>
  );
}

export function TriIcon(p: ComptaIconProps) {
  return (
    <SvgBase {...p}>
      <path d="M8 5v14M8 5 5 8M8 5l3 3" />
      <path d="M16 19V5m0 14-3-3m3 3 3-3" stroke={MINT} />
    </SvgBase>
  );
}

export function CalendrierIcon(p: ComptaIconProps) {
  return (
    <SvgBase {...p}>
      <rect x="3" y="5" width="18" height="16" rx="2.5" />
      <path d="M8 3v4M16 3v4M3 10h18" />
      <circle cx="12" cy="15" r="1.3" fill={MINT} stroke="none" />
    </SvgBase>
  );
}

export function ExerciceClosIcon(p: ComptaIconProps) {
  return (
    <SvgBase {...p}>
      <rect x="3" y="5" width="18" height="16" rx="2.5" />
      <path d="m8.5 14 2.2 2.2 4.8-4.8" stroke={MINT} />
      <path d="M8 3v3M16 3v3" />
    </SvgBase>
  );
}

export function VerrouIcon(p: ComptaIconProps) {
  return (
    <SvgBase {...p}>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M9.5 12v-1.5a2.5 2.5 0 0 1 5 0V12" stroke={MINT} />
      <rect x="8.5" y="12" width="7" height="5" rx="1.5" />
    </SvgBase>
  );
}

export function HistoriqueIcon(p: ComptaIconProps) {
  return (
    <SvgBase {...p}>
      <path d="M4 12a8 8 0 1 0 2.6-5.8L4 8.5" />
      <path d="M4 4.5v4h4" />
      <path d="M12 8v4l2.8 1.6" stroke={MINT} />
    </SvgBase>
  );
}

export function AuditIcon(p: ComptaIconProps) {
  return (
    <SvgBase {...p}>
      <rect x="4" y="3" width="16" height="18" rx="2.5" />
      <path d="M8 8h8M8 12h5" />
      <circle cx="15" cy="16" r="2.2" stroke={MINT} />
      <path d="m16.7 17.7 1.8 1.8" stroke={MINT} />
    </SvgBase>
  );
}

export function ReglagesIcon(p: ComptaIconProps) {
  return (
    <SvgBase {...p}>
      <circle cx="12" cy="12" r="3" stroke={MINT} />
      <path d="M12 3.5v2M12 18.5v2M3.5 12h2M18.5 12h2M6 6l1.4 1.4M16.6 16.6 18 18M18 6l-1.4 1.4M7.4 16.6 6 18" />
    </SvgBase>
  );
}

export function AideIcon(p: ComptaIconProps) {
  return (
    <SvgBase {...p}>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M9.8 9.5a2.4 2.4 0 0 1 4.5 1.1c0 1.6-2.3 2-2.3 3.4" stroke={MINT} />
      <circle cx="12" cy="16.8" r="1" fill={MINT} stroke="none" />
    </SvgBase>
  );
}

export function InstallationIcon(p: ComptaIconProps) {
  return (
    <SvgBase {...p}>
      <rect x="4" y="4" width="16" height="12" rx="2" />
      <path d="M8 20h8M12 8v5m0 0-2.2-2.2M12 13l2.2-2.2" stroke={MINT} />
    </SvgBase>
  );
}

export function EnLigneIcon(p: ComptaIconProps) {
  return (
    <SvgBase {...p}>
      <path d="M4.5 9.5a11 11 0 0 1 15 0" />
      <path d="M7.8 12.8a6.2 6.2 0 0 1 8.4 0" stroke={MINT} />
      <circle cx="12" cy="16.5" r="1.5" fill={MINT} stroke="none" />
    </SvgBase>
  );
}

export function HorsLigneIcon(p: ComptaIconProps) {
  return (
    <SvgBase {...p}>
      <path d="M4.5 9.5a11 11 0 0 1 15 0" />
      <path d="m4 4 16 16" stroke="#f23436" />
      <circle cx="12" cy="16.5" r="1.5" />
    </SvgBase>
  );
}

export function SyncIcon(p: ComptaIconProps) {
  return (
    <SvgBase {...p}>
      <path d="M5 10a7 7 0 0 1 12-3.5L19 8" stroke={MINT} />
      <path d="M19 14a7 7 0 0 1-12 3.5L5 16" />
    </SvgBase>
  );
}

export function SuccesIcon(p: ComptaIconProps) {
  return (
    <SvgBase {...p}>
      <circle cx="12" cy="12" r="8.5" />
      <path d="m8.5 12.3 2.3 2.3 4.7-4.8" stroke={MINT} />
    </SvgBase>
  );
}

export function AlerteIcon(p: ComptaIconProps) {
  return (
    <SvgBase {...p}>
      <path d="M12 4 3.5 19h17L12 4Z" />
      <path d="M12 10v4" stroke={MINT} />
      <circle cx="12" cy="16.5" r="0.9" fill={MINT} stroke="none" />
    </SvgBase>
  );
}

export function ErreurIcon(p: ComptaIconProps) {
  return (
    <SvgBase {...p}>
      <circle cx="12" cy="12" r="8.5" />
      <path d="m9.5 9.5 5 5m0-5-5 5" stroke="#f23436" />
    </SvgBase>
  );
}

export function InfoIcon(p: ComptaIconProps) {
  return (
    <SvgBase {...p}>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M12 11v5" stroke={MINT} />
      <circle cx="12" cy="8" r="1" fill={MINT} stroke="none" />
    </SvgBase>
  );
}

export function FlecheDroiteIcon(p: ComptaIconProps) {
  return (
    <SvgBase {...p}>
      <path d="M5 12h14" />
      <path d="m13 6 6 6-6 6" stroke={MINT} />
    </SvgBase>
  );
}

export function FlecheGaucheIcon(p: ComptaIconProps) {
  return (
    <SvgBase {...p}>
      <path d="M19 12H5" />
      <path d="m11 6-6 6 6 6" stroke={MINT} />
    </SvgBase>
  );
}

export function FlecheHautIcon(p: ComptaIconProps) {
  return (
    <SvgBase {...p}>
      <path d="M12 19V5" />
      <path d="m6 11 6-6 6 6" stroke={MINT} />
    </SvgBase>
  );
}

export function FlecheBasIcon(p: ComptaIconProps) {
  return (
    <SvgBase {...p}>
      <path d="M12 5v14" />
      <path d="m6 13 6 6 6-6" stroke={MINT} />
    </SvgBase>
  );
}

export function PlusIcon(p: ComptaIconProps) {
  return (
    <SvgBase {...p}>
      <path d="M12 5v14" />
      <path d="M5 12h14" stroke={MINT} />
    </SvgBase>
  );
}

export function MoinsIcon(p: ComptaIconProps) {
  return (
    <SvgBase {...p}>
      <path d="M5 12h14" />
    </SvgBase>
  );
}

export function FermerIcon(p: ComptaIconProps) {
  return (
    <SvgBase {...p}>
      <path d="m6 6 12 12M18 6 6 18" />
    </SvgBase>
  );
}

export function MenuIcon(p: ComptaIconProps) {
  return (
    <SvgBase {...p}>
      <path d="M4 7h16M4 12h12M4 17h16" />
      <circle cx="19" cy="12" r="1" fill={MINT} stroke="none" />
    </SvgBase>
  );
}

export function ConsolidationIcon(p: ComptaIconProps) {
  return (
    <SvgBase {...p}>
      <circle cx="6" cy="6" r="2.2" />
      <circle cx="6" cy="18" r="2.2" />
      <circle cx="18" cy="12" r="2.5" stroke={MINT} />
      <path d="M8.2 7 15.6 11M8.2 17l7.4-4" />
    </SvgBase>
  );
}

export function PedagogieIcon(p: ComptaIconProps) {
  return (
    <SvgBase {...p}>
      <path d="M3 9.5 12 5l9 4.5-9 4.5-9-4.5Z" />
      <path d="M7 11.8v4.7c0 1.4 2.2 2.5 5 2.5s5-1.1 5-2.5v-4.7" stroke={MINT} />
    </SvgBase>
  );
}

export function DeconnexionIcon(p: ComptaIconProps) {
  return (
    <SvgBase {...p}>
      <path d="M9 4H5a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h4" />
      <path d="M16 16l4-4-4-4M9 12h11" stroke={MINT} />
    </SvgBase>
  );
}

export function SoleilIcon(p: ComptaIconProps) {
  return (
    <SvgBase {...p}>
      <circle cx="12" cy="12" r="4" stroke={MINT} />
      <path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6l1.4 1.4M17 17l1.4 1.4M18.4 5.6 17 7M7 17l-1.4 1.4" />
    </SvgBase>
  );
}

export function LuneIcon(p: ComptaIconProps) {
  return (
    <SvgBase {...p}>
      <path d="M19 14.5A7.5 7.5 0 0 1 9.5 5a7.5 7.5 0 1 0 9.5 9.5Z" />
      <circle cx="17" cy="7" r="1.2" fill={MINT} stroke="none" />
    </SvgBase>
  );
}

export function OeilIcon(p: ComptaIconProps) {
  return (
    <SvgBase {...p}>
      <path d="M2.5 12s3.5-6 9.5-6 9.5 6 9.5 6-3.5 6-9.5 6-9.5-6-9.5-6Z" />
      <circle cx="12" cy="12" r="2.5" stroke={MINT} />
    </SvgBase>
  );
}

export function AbonnementIcon(p: ComptaIconProps) {
  return (
    <SvgBase {...p}>
      <rect x="3" y="5" width="18" height="14" rx="2.5" />
      <path d="M3 10h18" />
      <path d="M7 15h4" stroke={MINT} />
    </SvgBase>
  );
}
