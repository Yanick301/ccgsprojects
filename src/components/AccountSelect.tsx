import React, { useEffect, useMemo, useRef, useState } from 'react';
import { FloatField } from './glass/GlassKit';
import { createPortal } from 'react-dom';
import { ChevronDown, Search } from 'lucide-react';
import type { Compte } from '../lib/types';

interface AccountSelectProps {
  comptes: Compte[];
  value: string;
  onChange: (compteId: string) => void;
  placeholder?: string;
  disabled?: boolean;
  filterFn?: (c: Compte) => boolean;
  id?: string;
  ariaLabel?: string;
}

export function AccountSelect({
  comptes,
  value,
  onChange,
  placeholder = '',
  disabled = false,
  filterFn,
  id,
  ariaLabel,
}: AccountSelectProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [highlightIdx, setHighlightIdx] = useState(0);
  const [coords, setCoords] = useState<{ top: number; left: number; width: number }>({
    top: 0,
    left: 0,
    width: 320,
  });

  const buttonRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  const selected = useMemo(() => comptes.find((c) => c.id === value) ?? null, [comptes, value]);

  const filtered = useMemo(() => {
    const base = comptes.filter((c) => c.actif && (!filterFn || filterFn(c)));
    const q = query.trim().toLowerCase();
    if (!q) return base.slice(0, 80);

    const prefixMatches: Compte[] = [];
    const labelMatches: Compte[] = [];
    for (const c of base) {
      if (c.numero.toLowerCase().startsWith(q)) {
        prefixMatches.push(c);
      } else if (c.numero.toLowerCase().includes(q) || c.libelle.toLowerCase().includes(q)) {
        labelMatches.push(c);
      }
      if (prefixMatches.length + labelMatches.length >= 120) break;
    }
    return [...prefixMatches, ...labelMatches].slice(0, 60);
  }, [comptes, filterFn, query]);

  const updatePosition = () => {
    if (!buttonRef.current) return;
    const rect = buttonRef.current.getBoundingClientRect();
    setCoords({
      top: Math.min(window.innerHeight - 280, rect.bottom + 4),
      left: Math.max(8, Math.min(window.innerWidth - Math.max(rect.width, 320) - 8, rect.left)),
      width: Math.max(rect.width, 320),
    });
  };

  useEffect(() => {
    if (!open) return;
    updatePosition();
    const onScrollOrResize = () => updatePosition();
    const onOutside = (e: MouseEvent) => {
      const target = e.target as Node;
      if (
        buttonRef.current &&
        !buttonRef.current.contains(target) &&
        menuRef.current &&
        !menuRef.current.contains(target)
      ) {
        setOpen(false);
      }
    };
    window.addEventListener('scroll', onScrollOrResize, true);
    window.addEventListener('resize', onScrollOrResize);
    document.addEventListener('mousedown', onOutside);
    return () => {
      window.removeEventListener('scroll', onScrollOrResize, true);
      window.removeEventListener('resize', onScrollOrResize);
      document.removeEventListener('mousedown', onOutside);
    };
  }, [open]);

  const handleSelect = (c: Compte) => {
    onChange(c.id);
    setOpen(false);
    setQuery('');
  };

  return (
    <div className="relative w-full">
      <button
        ref={buttonRef}
        id={id}
        type="button"
        disabled={disabled}
        aria-label={ariaLabel}
        aria-expanded={open}
        aria-haspopup="listbox"
        onClick={() => {
          if (!disabled) {
            updatePosition();
            setOpen((v) => !v);
            setHighlightIdx(0);
          }
        }}
        className={`w-full h-9 px-2.5 rounded-md border text-left text-[13px] flex items-center justify-between gap-2 transition-colors ${
          disabled
            ? 'bg-[#EEF3F8] border-[#DCE3EA] text-[#5A6C7F] cursor-not-allowed'
            : 'bg-white border-[#7A8A9A] text-[#0F2236] hover:border-[#0B4878]'
        }`}
      >
        <span className="truncate">
          {selected ? (
            <>
              <span className="font-mono-num font-semibold text-[#0B4878] mr-1.5">{selected.numero}</span>
              <span>{selected.libelle}</span>
            </>
          ) : (
            <span className="text-[#5A6C7F]">{placeholder}</span>
          )}
        </span>
        <ChevronDown className="w-3.5 h-3.5 text-[#5A6C7F] shrink-0" />
      </button>

      {open &&
        createPortal(
          <div
            ref={menuRef}
            style={{ top: coords.top, left: coords.left, width: coords.width }}
            className="fixed z-[100] rounded-[10px] bg-white border border-[#C4CFDA] shadow-2xl overflow-hidden"
          >
            <div className="p-2 border-b border-[#DCE3EA] bg-[#F4F7FA] flex items-center gap-2">
              <Search className="w-3.5 h-3.5 text-[#5A6C7F] shrink-0" />
              <FloatField label="Rechercher par numéro ou libellé"><input
                type="text"
                autoFocus
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setHighlightIdx(0);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'ArrowDown') {
                    e.preventDefault();
                    setHighlightIdx((i) => Math.min(filtered.length - 1, i + 1));
                  } else if (e.key === 'ArrowUp') {
                    e.preventDefault();
                    setHighlightIdx((i) => Math.max(0, i - 1));
                  } else if (e.key === 'Enter' && filtered[highlightIdx]) {
                    e.preventDefault();
                    handleSelect(filtered[highlightIdx]);
                  } else if (e.key === 'Escape') {
                    e.preventDefault();
                    setOpen(false);
                  }
                }}
                placeholder=" "
                className="w-full text-[13px] bg-transparent outline-none text-[#0F2236] placeholder:text-[#5A6C7F]"
              /></FloatField>
            </div>
            <ul role="listbox" className="max-h-60 overflow-y-auto divide-y divide-[#EEF3F8]">
              {filtered.length === 0 ? (
                <li className="px-3 py-3 text-[12.5px] text-[#5A6C7F] text-center">
                  Aucun compte correspondant.
                </li>
              ) : (
                filtered.map((c, idx) => (
                  <li key={c.id}>
                    <button
                      type="button"
                      role="option"
                      aria-selected={c.id === value}
                      onClick={() => handleSelect(c)}
                      className={`w-full px-3 py-2 text-left text-[13px] flex items-baseline gap-2.5 transition-colors ${
                        idx === highlightIdx || c.id === value
                          ? 'bg-[#E6EFF7] text-[#0F2236]'
                          : 'hover:bg-[#F4F7FA] text-[#0F2236]'
                      }`}
                    >
                      <span className="font-mono-num font-semibold text-[#0B4878] shrink-0 w-16">{c.numero}</span>
                      <span className="text-[#4F6073] truncate">{c.libelle}</span>
                    </button>
                  </li>
                ))
              )}
            </ul>
          </div>,
          document.body
        )}
    </div>
  );
}
