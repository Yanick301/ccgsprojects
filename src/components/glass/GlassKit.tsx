import React, { useEffect, useId, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { EASE_SETTLE, SPRING_LIQUID, SPRING_SNAPPY } from '../../design/tokens';
import {
  ErreurIcon,
  FermerIcon,
  InfoIcon,
  SuccesIcon,
} from '../icons/ComptaIcons';

/**
 * Filtres SVG globaux montés une seule fois pour l'effet lentille Liquid Glass,
 * la fusion fluide (gooey) et le grain filmique.
 */
export function GlassSvgFilters() {
  return (
    <svg
      aria-hidden="true"
      className="pointer-events-none fixed h-0 w-0 opacity-0"
      focusable="false"
    >
      <defs>
        <filter id="liquid-refract-soft" x="-10%" y="-10%" width="120%" height="120%">
          <feTurbulence
            type="fractalNoise"
            baseFrequency="0.014 0.022"
            numOctaves={2}
            seed={4}
            result="noise"
          />
          <feDisplacementMap
            in="SourceGraphic"
            in2="noise"
            scale={3}
            xChannelSelector="R"
            yChannelSelector="G"
            result="disp"
          />
          <feSpecularLighting
            in="noise"
            surfaceScale={1.5}
            specularConstant={0.28}
            specularExponent={22}
            lightingColor="#ffffff"
            result="spec"
          >
            <fePointLight x={80} y={-40} z={180} />
          </feSpecularLighting>
          <feComposite in="spec" in2="SourceAlpha" operator="in" result="specClip" />
          <feMerge>
            <feMergeNode in="disp" />
            <feMergeNode in="specClip" />
          </feMerge>
        </filter>

        <filter id="liquid-goo">
          <feGaussianBlur in="SourceGraphic" stdDeviation="6" result="blur" />
          <feColorMatrix
            in="blur"
            mode="matrix"
            values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 18 -7"
            result="goo"
          />
          <feComposite in="SourceGraphic" in2="goo" operator="atop" />
        </filter>

        <filter id="film-grain">
          <feTurbulence type="fractalNoise" baseFrequency="0.82" numOctaves={2} stitchTiles="stitch" />
        </filter>
      </defs>
    </svg>
  );
}

export interface GlassSurfaceProps extends React.HTMLAttributes<HTMLDivElement> {
  level?: 1 | 2 | 3 | 4;
  tone?: 'auto' | 'dark';
  refract?: boolean;
  specular?: boolean;
}

export function GlassSurface({
  level = 1,
  tone = 'auto',
  refract = false,
  specular = true,
  className = '',
  children,
  onPointerMove,
  ...rest
}: GlassSurfaceProps) {
  const ref = useRef<HTMLDivElement>(null);

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (specular && ref.current) {
      const rect = ref.current.getBoundingClientRect();
      const x = ((e.clientX - rect.left) / Math.max(rect.width, 1)) * 100;
      const y = ((e.clientY - rect.top) / Math.max(rect.height, 1)) * 100;
      ref.current.style.setProperty('--mx', `${x.toFixed(1)}%`);
      ref.current.style.setProperty('--my', `${y.toFixed(1)}%`);
    }
    onPointerMove?.(e);
  };

  const levelClass =
    tone === 'dark'
      ? level >= 2
        ? 'liquid-glass-dark-2'
        : 'liquid-glass-dark'
      : level === 4
      ? 'liquid-glass-4'
      : level === 3
      ? 'liquid-glass-3'
      : level === 2
      ? 'liquid-glass-2'
      : 'liquid-glass';

  return (
    <div
      ref={ref}
      onPointerMove={handlePointerMove}
      className={`${levelClass} liquid-rim ${specular ? 'liquid-sheen' : ''} ${
        refract ? 'liquid-refract' : ''
      } rounded-[22px] ${className}`}
      {...rest}
    >
      {children}
    </div>
  );
}

export interface GlassButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'mint' | 'blue' | 'glass' | 'glass-dark' | 'danger' | 'ghost';
  size?: 'sm' | 'md' | 'lg';
  magnetic?: boolean;
}

export function GlassButton({
  variant = 'blue',
  size = 'md',
  magnetic = false,
  className = '',
  children,
  disabled,
  ...rest
}: GlassButtonProps) {
  const [offset, setOffset] = useState({ x: 0, y: 0 });

  const sizeCls =
    size === 'sm'
      ? 'h-10 px-4 text-[13px]'
      : size === 'lg'
      ? 'h-12 px-6 text-[14.5px]'
      : 'h-11 px-5 text-[13.5px]';

  const variantCls =
    variant === 'mint'
      ? 'bg-[#42c6ae] hover:bg-[#52d1ba] text-[#062a3f] font-bold shadow-[0_10px_28px_-6px_rgba(66,198,174,0.45)]'
      : variant === 'blue'
      ? 'bg-[#0b4878] hover:bg-[#083a63] text-white font-semibold shadow-[0_10px_28px_-6px_rgba(8,43,79,0.40)]'
      : variant === 'danger'
      ? 'bg-[#c21f29] hover:bg-[#a61821] text-white font-semibold shadow-[0_8px_22px_-6px_rgba(194,31,41,0.35)]'
      : variant === 'glass-dark'
      ? 'liquid-glass-dark liquid-rim text-white hover:bg-white/15 font-semibold'
      : variant === 'ghost'
      ? 'bg-transparent hover:bg-[#0b4878]/8 dark:hover:bg-white/10 text-[var(--color-text)] font-medium'
      : 'liquid-glass-2 liquid-rim text-[var(--color-text)] hover:bg-white/85 dark:hover:bg-[#0f3d6b]/80 font-semibold';

  const handleMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (!magnetic || disabled) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const dx = ((e.clientX - (rect.left + rect.width / 2)) / rect.width) * 8;
    const dy = ((e.clientY - (rect.top + rect.height / 2)) / rect.height) * 8;
    setOffset({ x: Math.max(-8, Math.min(8, dx)), y: Math.max(-8, Math.min(8, dy)) });
  };

  return (
    <motion.button
      type={rest.type ?? 'button'}
      disabled={disabled}
      onPointerMove={handleMove}
      onPointerLeave={() => magnetic && setOffset({ x: 0, y: 0 })}
      animate={magnetic ? { x: offset.x, y: offset.y } : undefined}
      whileHover={disabled ? undefined : { scale: 1.018 }}
      whileTap={disabled ? undefined : { scale: 0.972 }}
      transition={SPRING_SNAPPY}
      className={`btn-sheen inline-flex items-center justify-center gap-2 rounded-full whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed transition-colors ${sizeCls} ${variantCls} ${className}`}
      {...(rest as Record<string, unknown>)}
    >
      {children}
    </motion.button>
  );
}

/**
 * Champ de saisie Liquid Glass conforme aux règles strictes :
 * - Aucun texte pré-rempli, aucune phrase d'exemple en placeholder.
 * - Étiquette flottante qui s'élève au focus ou lorsque rempli.
 * - Masque structurel affiché uniquement au focus si fourni (ex. JJ/MM/AAAA).
 * - Validation inline en français à la perte du focus avec icône.
 */
export interface GlassInputProps
  extends Omit<React.InputHTMLAttributes<HTMLInputElement>, 'placeholder'> {
  label: string;
  helperText?: string;
  errorText?: string | null;
  focusMask?: string;
  numericAmount?: boolean;
  onBlurValidate?: (value: string) => string | null;
  rightAdornment?: React.ReactNode;
  tone?: 'auto' | 'dark';
}

export function formatThinSpaces(raw: string): string {
  const cleaned = raw.replace(/\s+/g, '').replace(/[^\d.-]/g, '');
  if (!cleaned) return '';
  const neg = cleaned.startsWith('-') ? '-' : '';
  const body = cleaned.replace(/-/g, '');
  const [intPart, decPart] = body.split('.');
  const formattedInt = (intPart || '').replace(/\B(?=(\d{3})+(?!\d))/g, '\u202F');
  return decPart !== undefined ? `${neg}${formattedInt}.${decPart}` : `${neg}${formattedInt}`;
}

export function GlassInput({
  label,
  helperText,
  errorText,
  focusMask,
  numericAmount = false,
  onBlurValidate,
  rightAdornment,
  tone = 'auto',
  value,
  defaultValue,
  onChange,
  onFocus,
  onBlur,
  className = '',
  id,
  ...rest
}: GlassInputProps) {
  const autoId = useId();
  const inputId = id || autoId;
  const [focused, setFocused] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);
  const strValue = value !== undefined ? String(value) : defaultValue !== undefined ? String(defaultValue) : '';
  const hasValue = strValue.length > 0;
  const raised = focused || hasValue || rest.type === 'date';
  const activeError = errorText !== undefined ? errorText : localError;

  const isDarkSurface = tone === 'dark';

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (numericAmount) {
      const stripped = e.target.value.replace(/\u202F/g, '').replace(/\s+/g, '');
      const synthetic = {
        ...e,
        target: { ...e.target, value: stripped },
      } as React.ChangeEvent<HTMLInputElement>;
      onChange?.(synthetic);
      return;
    }
    onChange?.(e);
  };

  const displayValue =
    numericAmount && value !== undefined
      ? formatThinSpaces(String(value))
      : value;

  return (
    <div className="space-y-1.5">
      <div
        className={`relative rounded-[18px] min-h-[54px] transition-all duration-200 border ${
          activeError
            ? 'border-[#c21f29] ring-2 ring-[#c21f29]/25'
            : focused
            ? 'border-[#42c6ae] ring-2 ring-[#42c6ae]/35'
            : isDarkSurface
            ? 'border-white/20 hover:border-white/35'
            : 'border-[var(--color-border-input)] hover:border-[#0b4878]/50'
        } ${
          isDarkSurface
            ? 'bg-[#061f3a]/70 text-white'
            : 'bg-white/80 dark:bg-[#061f3a]/75 text-[var(--color-text)]'
        }`}
      >
        <label
          htmlFor={inputId}
          className={`pointer-events-none absolute left-3.5 transition-all duration-200 origin-left ${
            raised
              ? 'top-1.5 text-[11px] font-semibold tracking-wide'
              : 'top-1/2 -translate-y-1/2 text-[13.5px] font-medium'
          } ${
            activeError
              ? 'text-[#c21f29]'
              : focused
              ? isDarkSurface
                ? 'text-[#42c6ae]'
                : 'text-[#0d7a68] dark:text-[#42c6ae]'
              : isDarkSurface
              ? 'text-[#c5d4e3]'
              : 'text-[var(--color-text-muted)]'
          }`}
        >
          {label}
          {rest.required ? ' *' : ''}
        </label>

        <input
          id={inputId}
          value={displayValue}
          defaultValue={defaultValue}
          onChange={handleChange}
          onFocus={(e) => {
            setFocused(true);
            onFocus?.(e);
          }}
          onBlur={(e) => {
            setFocused(false);
            if (onBlurValidate) {
              setLocalError(onBlurValidate(e.target.value));
            } else if (rest.required && !e.target.value.trim()) {
              setLocalError('Ce champ est requis.');
            } else if (rest.type === 'email' && e.target.value.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e.target.value.trim())) {
              setLocalError('Adresse e-mail invalide.');
            } else if (rest.minLength && e.target.value.length > 0 && e.target.value.length < rest.minLength) {
              setLocalError(`Minimum ${rest.minLength} caractères requis.`);
            } else {
              setLocalError(null);
            }
            onBlur?.(e);
          }}
          placeholder={focused && focusMask ? focusMask : undefined}
          className={`w-full min-h-[52px] bg-transparent pt-5 pb-1.5 px-3.5 text-[14px] focus:outline-none ${
            rightAdornment ? 'pr-12' : ''
          } ${numericAmount ? 'text-right font-mono-num font-semibold' : ''} ${className}`}
          {...rest}
        />

        {rightAdornment && (
          <div className="absolute right-2.5 top-1/2 -translate-y-1/2">{rightAdornment}</div>
        )}
      </div>

      {activeError ? (
        <div role="alert" className="flex items-center gap-1.5 text-[12px] font-medium text-[#c21f29] dark:text-[#f23436]">
          <ErreurIcon className="w-3.5 h-3.5 shrink-0" />
          <span>{activeError}</span>
        </div>
      ) : helperText ? (
        <div className={`text-[11.5px] ${isDarkSurface ? 'text-[#c5d4e3]/80' : 'text-[var(--color-text-muted)]'}`}>
          {helperText}
        </div>
      ) : null}
    </div>
  );
}

export interface GlassSelectProps extends React.SelectHTMLAttributes<HTMLSelectElement> {
  label: string;
  tone?: 'auto' | 'dark';
}

export function GlassSelect({
  label,
  tone = 'auto',
  className = '',
  children,
  id,
  ...rest
}: GlassSelectProps) {
  const autoId = useId();
  const selectId = id || autoId;
  const isDark = tone === 'dark';

  return (
    <div
      className={`relative rounded-[18px] min-h-[54px] border transition-colors ${
        isDark
          ? 'border-white/20 bg-[#061f3a]/75 text-white focus-within:border-[#42c6ae]'
          : 'border-[var(--color-border-input)] bg-white/80 dark:bg-[#061f3a]/75 text-[var(--color-text)] focus-within:border-[#42c6ae]'
      } focus-within:ring-2 focus-within:ring-[#42c6ae]/30`}
    >
      <label
        htmlFor={selectId}
        className={`pointer-events-none absolute left-3.5 top-1.5 text-[11px] font-semibold tracking-wide ${
          isDark ? 'text-[#c5d4e3]' : 'text-[var(--color-text-muted)]'
        }`}
      >
        {label}
      </label>
      <select
        id={selectId}
        className={`w-full min-h-[52px] bg-transparent pt-5 pb-1.5 px-3.5 text-[13.5px] font-medium focus:outline-none ${className}`}
        {...rest}
      >
        {children}
      </select>
    </div>
  );
}

export function GlassToggle({
  checked,
  onChange,
  label,
  disabled = false,
}: {
  checked: boolean;
  onChange: (next: boolean) => void;
  label?: string;
  disabled?: boolean;
}) {
  return (
    <label className={`inline-flex items-center gap-3 ${disabled ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'}`}>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        disabled={disabled}
        onClick={() => !disabled && onChange(!checked)}
        className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full p-1 transition-colors border ${
          checked
            ? 'bg-[#42c6ae] border-[#0d7a68]/30'
            : 'bg-[#0b4878]/15 dark:bg-white/15 border-[#c4cfda] dark:border-white/20'
        }`}
      >
        <motion.span
          layout
          transition={SPRING_LIQUID}
          className={`h-5 w-5 rounded-full bg-white shadow-sm ${
            checked ? 'translate-x-5' : 'translate-x-0'
          }`}
        />
      </button>
      {label && <span className="text-[13.5px] font-medium text-[var(--color-text)]">{label}</span>}
    </label>
  );
}

export function GlassSegmented<T extends string>({
  options,
  value,
  onChange,
  tone = 'auto',
  ariaLabel = 'Sélection',
}: {
  options: Array<{ value: T; label: string }>;
  value: T;
  onChange: (v: T) => void;
  tone?: 'auto' | 'dark';
  ariaLabel?: string;
}) {
  const uid = useId();
  const isDark = tone === 'dark';

  return (
    <div
      role="group"
      aria-label={ariaLabel}
      className={`inline-flex items-center p-1 rounded-full border ${
        isDark
          ? 'bg-[#061f3a]/70 border-white/15'
          : 'liquid-glass border-[var(--color-border)]'
      }`}
    >
      {options.map((opt) => {
        const active = opt.value === value;
        return (
          <button
            key={opt.value}
            type="button"
            onClick={() => onChange(opt.value)}
            className={`relative px-4 py-1.5 text-[13px] font-semibold rounded-full whitespace-nowrap transition-colors cursor-pointer ${
              active
                ? isDark
                  ? 'text-[#062a3f]'
                  : 'text-white dark:text-[#062a3f]'
                : isDark
                ? 'text-[#c5d4e3] hover:text-white'
                : 'text-[var(--color-text-muted)] hover:text-[var(--color-text)]'
            }`}
          >
            {active && (
              <motion.span
                layoutId={`seg-thumb-${uid}`}
                transition={SPRING_LIQUID}
                className={`absolute inset-0 rounded-full ${
                  isDark ? 'bg-[#42c6ae]' : 'bg-[#0b4878] dark:bg-[#42c6ae]'
                }`}
              />
            )}
            <span className="relative z-10">{opt.label}</span>
          </button>
        );
      })}
    </div>
  );
}

export function GlassTabs<T extends string>({
  tabs,
  value,
  onChange,
}: {
  tabs: Array<{ id: T; label: string; count?: number }>;
  value: T;
  onChange: (id: T) => void;
}) {
  const uid = useId();
  return (
    <div className="flex flex-wrap items-center gap-1 border-b border-[var(--color-border)] pb-1" role="tablist">
      {tabs.map((tab) => {
        const active = tab.id === value;
        return (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(tab.id)}
            className={`relative px-4 py-2 text-[13.5px] font-semibold whitespace-nowrap transition-colors cursor-pointer ${
              active
                ? 'text-[#0b4878] dark:text-[#42c6ae]'
                : 'text-[var(--color-text-muted)] hover:text-[var(--color-text)]'
            }`}
          >
            <span className="inline-flex items-center gap-2">
              <span>{tab.label}</span>
              {tab.count !== undefined && (
                <span className="font-mono-num text-[11.5px] opacity-75">({tab.count})</span>
              )}
            </span>
            {active && (
              <motion.span
                layoutId={`tab-underline-${uid}`}
                transition={SPRING_SNAPPY}
                className="absolute left-2 right-2 -bottom-[5px] h-[2.5px] rounded-full bg-[#42c6ae]"
              />
            )}
          </button>
        );
      })}
    </div>
  );
}

export function GlassDrawer({
  open,
  onClose,
  title,
  subtitle,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: React.ReactNode;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-50 flex justify-end">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={onClose}
            className="fixed inset-0 bg-[#061f3a]/55 backdrop-blur-sm"
          />
          <motion.aside
            role="dialog"
            aria-modal="true"
            aria-label={title}
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={SPRING_LIQUID}
            className="relative z-10 w-full max-w-lg h-full liquid-glass-3 liquid-rim rounded-none sm:rounded-l-[24px] flex flex-col overflow-hidden"
          >
            <div className="px-6 py-5 border-b border-[var(--color-border)] flex items-start justify-between gap-4">
              <div>
                <h2 className="font-display text-[19px] font-bold text-[var(--color-text)]">{title}</h2>
                {subtitle && <p className="text-[13px] text-[var(--color-text-muted)] mt-0.5">{subtitle}</p>}
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Fermer le panneau"
                className="h-10 w-10 rounded-full inline-flex items-center justify-center hover:bg-[#0b4878]/10 dark:hover:bg-white/10 text-[var(--color-text)]"
              >
                <FermerIcon className="w-5 h-5" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-6">{children}</div>
          </motion.aside>
        </div>
      )}
    </AnimatePresence>
  );
}

export function GlassModal({
  open,
  onClose,
  title,
  children,
  maxWidth = 'max-w-lg',
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: React.ReactNode;
  maxWidth?: string;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 bg-[#061f3a]/60 backdrop-blur-sm"
          />
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label={title}
            initial={{ opacity: 0, scale: 0.96, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 12 }}
            transition={SPRING_LIQUID}
            className={`relative z-10 w-full ${maxWidth} liquid-glass-4 liquid-rim rounded-[24px] p-6 max-h-[88svh] overflow-y-auto`}
          >
            <div className="flex items-center justify-between gap-4 pb-4 mb-4 border-b border-[var(--color-border)]">
              <h2 className="font-display text-[19px] font-bold text-[var(--color-text)]">{title}</h2>
              <button
                type="button"
                onClick={onClose}
                aria-label="Fermer la fenêtre"
                className="h-9 w-9 rounded-full inline-flex items-center justify-center hover:bg-[#0b4878]/10 dark:hover:bg-white/10"
              >
                <FermerIcon className="w-4 h-4" />
              </button>
            </div>
            {children}
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}

export function GlassTooltip({ text, children }: { text: string; children: React.ReactNode }) {
  const [show, setShow] = useState(false);
  return (
    <span
      className="relative inline-flex"
      onMouseEnter={() => setShow(true)}
      onMouseLeave={() => setShow(false)}
      onFocus={() => setShow(true)}
      onBlur={() => setShow(false)}
    >
      {children}
      {show && (
        <span
          role="tooltip"
          className="pointer-events-none absolute bottom-full left-1/2 -translate-x-1/2 mb-2 px-3 py-1.5 rounded-full liquid-glass-dark-2 text-white text-[11.5px] font-medium whitespace-nowrap z-50"
        >
          {text}
        </span>
      )}
    </span>
  );
}

export function GlassToast({
  msg,
  type,
  onClose,
}: {
  msg: string;
  type: 'success' | 'error' | 'info';
  onClose: () => void;
}) {
  return (
    <motion.div
      role={type === 'error' ? 'alert' : 'status'}
      aria-live={type === 'error' ? 'assertive' : 'polite'}
      initial={{ opacity: 0, y: 18, scale: 0.96 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: 12, scale: 0.96 }}
      transition={SPRING_SNAPPY}
      className={`fixed bottom-5 right-5 z-50 max-w-md rounded-full liquid-glass-4 liquid-rim px-4 py-2.5 flex items-center gap-3 text-[13.5px] font-medium ${
        type === 'error'
          ? 'border-[#c21f29]/45 text-[#c21f29] dark:text-[#ffb4b8]'
          : type === 'success'
          ? 'border-[#0d7a68]/40 text-[#0d7a68] dark:text-[#42c6ae]'
          : 'text-[#0b4878] dark:text-white'
      }`}
    >
      {type === 'error' ? (
        <ErreurIcon className="w-4 h-4 shrink-0" />
      ) : type === 'success' ? (
        <SuccesIcon className="w-4 h-4 shrink-0" />
      ) : (
        <InfoIcon className="w-4 h-4 shrink-0" />
      )}
      <span className="flex-1">{msg}</span>
      <button
        type="button"
        onClick={onClose}
        aria-label="Fermer la notification"
        className="h-7 w-7 rounded-full inline-flex items-center justify-center hover:bg-black/5 dark:hover:bg-white/10"
      >
        <FermerIcon className="w-3.5 h-3.5" />
      </button>
    </motion.div>
  );
}

export function GlassBadge({
  tone = 'blue',
  children,
}: {
  tone?: 'blue' | 'mint' | 'danger' | 'neutral';
  children: React.ReactNode;
}) {
  const cls =
    tone === 'mint'
      ? 'bg-[#e2f6f2] dark:bg-[#42c6ae]/20 text-[#0d7a68] dark:text-[#42c6ae] border-[#0d7a68]/20'
      : tone === 'danger'
      ? 'bg-[#fdecec] dark:bg-[#c21f29]/25 text-[#c21f29] dark:text-[#ff9aa0] border-[#c21f29]/25'
      : tone === 'neutral'
      ? 'bg-[#eef3f8] dark:bg-white/10 text-[#4f6073] dark:text-[#c5d4e3] border-[var(--color-border)]'
      : 'bg-[#e6eff7] dark:bg-[#0b4878]/50 text-[#0b4878] dark:text-[#c5d4e3] border-[#0b4878]/20';
  return (
    <span className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full border text-[11.5px] font-semibold whitespace-nowrap ${cls}`}>
      {children}
    </span>
  );
}

export function AnimatedCounter({
  value,
  formatter = (v: number) => Math.round(v).toLocaleString('fr-FR'),
}: {
  value: number;
  formatter?: (n: number) => string;
}) {
  const [display, setDisplay] = useState(value);
  const prevRef = useRef(value);

  useEffect(() => {
    const start = prevRef.current;
    const end = value;
    if (start === end) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setDisplay(end);
      prevRef.current = end;
      return;
    }
    const startTime = performance.now();
    const duration = 520;
    let raf = 0;
    const tick = (now: number) => {
      const p = Math.min(1, (now - startTime) / duration);
      const eased = 1 - Math.pow(1 - p, 3);
      setDisplay(start + (end - start) * eased);
      if (p < 1) {
        raf = requestAnimationFrame(tick);
      } else {
        prevRef.current = end;
      }
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [value]);

  return <span className="tabular-nums">{formatter(display)}</span>;
}

export function GlassKpiTile({
  label,
  value,
  sublabel,
  icon,
  sparkline = [18, 24, 21, 30, 28, 36, 42],
  accent = 'blue',
  onClick,
}: {
  label: string;
  value: number;
  sublabel: string;
  icon: React.ReactNode;
  sparkline?: number[];
  accent?: 'blue' | 'mint' | 'danger';
  onClick?: () => void;
}) {
  const max = Math.max(...sparkline, 1);
  const min = Math.min(...sparkline, 0);
  const span = Math.max(max - min, 1);
  const pts = sparkline
    .map((v, i) => {
      const x = (i / Math.max(sparkline.length - 1, 1)) * 96;
      const y = 26 - ((v - min) / span) * 20;
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');

  const P = pts.split(' ').map((q) => q.split(',').map(Number));
  const curve = P.map((q, i) => {
    if (i === 0) return `M${q[0]},${q[1]}`;
    const pr = P[i - 1];
    const mx = (pr[0] + q[0]) / 2;
    return `C${mx},${pr[1]} ${mx},${q[1]} ${q[0]},${q[1]}`;
  }).join(' ');
  const stroke = accent === 'mint' ? '#42c6ae' : accent === 'danger' ? '#c21f29' : '#0b4878';

  return (
    <motion.div
      whileHover={{ y: -2 }}
      transition={SPRING_LIQUID}
      onClick={onClick}
      className={onClick ? 'cursor-pointer' : ''}
    >
      <GlassSurface level={1} className="p-6 space-y-4 h-full">
        <div className="flex items-center justify-between gap-3">
          <span className="text-[11px] font-bold uppercase tracking-[0.05em] text-[var(--color-text-muted)]">
            {label}
          </span>
          <span className="text-[#0b4878] dark:text-[#42c6ae]">{icon}</span>
        </div>

        <div className="flex items-end justify-between gap-3">
          <div
            className={`font-display text-[28px] sm:text-[32px] font-bold tracking-tight tabular-nums leading-none ${
              accent === 'mint'
                ? 'text-[#0d7a68] dark:text-[#42c6ae]'
                : accent === 'danger'
                ? 'text-[#c21f29] dark:text-[#f23436]'
                : 'text-[var(--color-text)]'
            }`}
          >
            <AnimatedCounter value={value} />
          </div>
          <svg viewBox="0 0 96 30" className="w-24 h-8 shrink-0" aria-hidden="true">
            <defs>
              <linearGradient id={`kg-${accent}`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0" stopColor={stroke} stopOpacity="0.28" />
                <stop offset="1" stopColor={stroke} stopOpacity="0" />
              </linearGradient>
            </defs>
            <path d={`${curve} L96,30 L0,30 Z`} fill={`url(#kg-${accent})`} />
            <path d={curve} fill="none" stroke={stroke} strokeWidth="2" strokeLinecap="round" />
          </svg>
        </div>

        <div className="text-[12px] text-[var(--color-text-muted)]">{sublabel}</div>
      </GlassSurface>
    </motion.div>
  );
}

/** Jauge liquide d'équilibre Débit / Crédit (rouge déséquilibre -> menthe équilibré) */
export function GlassGauge({
  debit,
  credit,
}: {
  debit: number;
  credit: number;
}) {
  const total = debit + credit;
  const diff = Math.abs(debit - credit);
  const balanced = debit > 0 && diff === 0;
  const ratio = total > 0 ? Math.min(100, Math.round((Math.min(debit, credit) / Math.max(debit, credit, 1)) * 100)) : 0;

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2 text-[12.5px]">
        <span className="font-semibold text-[var(--color-text)]">
          Jauge d&apos;équilibre Débit / Crédit
        </span>
        <span
          className={`font-mono-num font-bold ${
            balanced
              ? 'text-[#0d7a68] dark:text-[#42c6ae]'
              : total === 0
              ? 'text-[var(--color-text-muted)]'
              : 'text-[#c21f29] dark:text-[#f23436]'
          }`}
        >
          {balanced
            ? 'Équilibrée (0 écart)'
            : total === 0
            ? 'En attente de montants'
            : `Déséquilibre : ${diff.toLocaleString('fr-FR')}`}
        </span>
      </div>
      <div className="h-3 w-full rounded-full bg-[#eef3f8] dark:bg-[#061f3a] border border-[var(--color-border)] overflow-hidden p-0.5">
        <motion.div
          animate={{ width: `${Math.max(ratio, total > 0 ? 8 : 0)}%` }}
          transition={SPRING_LIQUID}
          className={`h-full rounded-full transition-colors duration-300 ${
            balanced
              ? 'bg-[#42c6ae]'
              : total === 0
              ? 'bg-[#c4cfda]'
              : 'bg-[#f23436]'
          }`}
        />
      </div>
    </div>
  );
}

export function GlassSkeleton({ rows = 4 }: { rows?: number }) {
  return (
    <GlassSurface level={1} className="p-6 space-y-3" aria-busy="true" aria-label="Chargement en cours">
      <div className="h-5 w-44 rounded-full bg-[#0b4878]/10 dark:bg-white/10 animate-pulse" />
      {Array.from({ length: rows }).map((_, i) => (
        <div
          key={i}
          className="h-10 w-full rounded-xl bg-[#0b4878]/6 dark:bg-white/6 animate-pulse"
        />
      ))}
    </GlassSurface>
  );
}

export function GlassEmptyState({
  title,
  description,
  actionLabel,
  onAction,
}: {
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
}) {
  return (
    <GlassSurface level={1} className="p-8 sm:p-10 text-center flex flex-col items-center justify-center gap-4">
      <svg viewBox="0 0 88 64" className="w-20 h-14 text-[#0b4878] dark:text-[#42c6ae]" aria-hidden="true">
        <rect x="10" y="10" width="68" height="44" rx="10" fill="none" stroke="currentColor" strokeWidth="1.5" strokeDasharray="4 4" opacity="0.55" />
        <path d="M26 28h36M26 38h22" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
        <circle cx="62" cy="38" r="4" fill="#42c6ae" />
      </svg>
      <div className="max-w-md space-y-1.5">
        <h3 className="font-display text-[17px] font-bold text-[var(--color-text)]">{title}</h3>
        <p className="text-[13.5px] text-[var(--color-text-muted)]">{description}</p>
      </div>
      {actionLabel && onAction && (
        <GlassButton variant="blue" size="sm" onClick={onAction}>
          {actionLabel}
        </GlassButton>
      )}
    </GlassSurface>
  );
}

export function GlassStepper({
  steps,
}: {
  steps: Array<{ num: number; label: string; detail: string; done: boolean; onClick?: () => void }>;
}) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
      {steps.map((s) => (
        <button
          key={s.num}
          type="button"
          onClick={s.onClick}
          className={`text-left rounded-[16px] p-3.5 border transition-all cursor-pointer ${
            s.done
              ? 'bg-[#e2f6f2]/85 dark:bg-[#42c6ae]/15 border-[#0d7a68]/30 dark:border-[#42c6ae]/40'
              : 'bg-white/60 dark:bg-[#082b4f]/50 border-[var(--color-border)] hover:border-[#0b4878]/40'
          }`}
        >
          <div className="flex items-center justify-between gap-2 mb-1">
            <span className="text-[11px] font-bold uppercase tracking-wider text-[var(--color-text-muted)]">
              Étape {s.num}
            </span>
            {s.done && <SuccesIcon className="w-4 h-4 text-[#0d7a68] dark:text-[#42c6ae]" />}
          </div>
          <div className="text-[13px] font-bold text-[var(--color-text)] leading-snug">{s.label}</div>
          <div className="text-[11.5px] text-[var(--color-text-muted)] mt-0.5">{s.detail}</div>
        </button>
      ))}
    </div>
  );
}

export function formatEase(_n: number): string {
  return EASE_SETTLE.join(',');
}


/** Libellé flottant universel : le champ reste vide, le mot monte sur le bord dès qu'on écrit ou qu'on clique. */
export function FloatField({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <span className="float-field">
      {children}
      <span className="float-field-label">{label}</span>
    </span>
  );
}
