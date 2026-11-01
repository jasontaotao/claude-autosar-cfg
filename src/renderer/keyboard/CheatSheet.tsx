// src/renderer/keyboard/CheatSheet.tsx
// v1.6.0 Cluster U — "Press ?" keyboard shortcuts reference dialog.
//
// Renders the full shortcut catalog grouped by category. Pure
// presentational: takes the categorized data + handlers from the host.
// The host builds the data via `registry.byCategory()` + i18n lookup.
//
// A11y (WCAG 2.2 AA — U spec §6.5):
//   - `role="dialog" aria-modal="true"` announces the modal
//   - Search input + Esc close + click-outside close
//   - Each section uses `<section aria-labelledby>` for SR navigation
//
// Per `react/coding-style.md` the file uses `type Props = {}` (closed
// component shape) and destructure props in the parameter list.

import { useEffect, useMemo, useRef, useState, type JSX } from 'react';

import { t, type MessageKey } from '@shared/i18n/index.js';

import {
  borderSubtle,
  btnIcon,
  focusOutline,
  focusRing,
  input,
  modalBody,
  modalHeader,
  modalPanelWide,
  modalScrim,
  sectionTitle,
  textMuted,
  textPrimary,
  zIndex,
} from '../styles/classes.js';

import type { CommandCategory } from './ShortcutRegistry.js';

export interface CheatSheetEntry {
  readonly commandId: string;
  readonly label: string;
  readonly bindingsDisplay: readonly string[];
}

export interface CheatSheetSection {
  readonly category: CommandCategory;
  readonly categoryLabelKey: MessageKey;
  readonly items: readonly CheatSheetEntry[];
}

export interface CheatSheetProps {
  readonly open: boolean;
  readonly sections: readonly CheatSheetSection[];
  readonly locale: 'zh-CN' | 'en';
  readonly onClose: () => void;
}

export function CheatSheet({
  open,
  sections,
  locale,
  onClose,
}: CheatSheetProps): JSX.Element | null {
  const [query, setQuery] = useState('');
  const inputRef = useRef<HTMLInputElement | null>(null);
  const previouslyFocused = useRef<HTMLElement | null>(null);

  // Filter sections by search query (label + binding).
  const filtered = useMemo<readonly CheatSheetSection[]>(() => {
    const q = query.trim().toLowerCase();
    if (q === '') return sections;
    return sections
      .map((s) => {
        const items = s.items.filter((it) => {
          const hay = `${it.label} ${it.bindingsDisplay.join(' ')}`.toLowerCase();
          return hay.includes(q);
        });
        return { ...s, items };
      })
      .filter((s) => s.items.length > 0);
  }, [sections, query]);

  // Focus management: capture opener, focus input on open, restore on close.
  useEffect(() => {
    if (!open) return;
    previouslyFocused.current = document.activeElement as HTMLElement | null;
    const id = requestAnimationFrame(() => {
      inputRef.current?.focus();
    });
    const onKey = (e: KeyboardEvent): void => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    return () => {
      cancelAnimationFrame(id);
      document.removeEventListener('keydown', onKey);
      previouslyFocused.current?.focus();
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className={`${modalScrim} ${zIndex.cheatSheet}`}
      role="dialog"
      aria-modal="true"
      aria-label={t(locale, 'cheatSheet.title')}
      data-testid="cheat-sheet"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className={`${modalPanelWide} ${textPrimary}`}>
        <header className={modalHeader}>
          <h2 className="m-0 text-lg font-semibold">{t(locale, 'cheatSheet.title')}</h2>
          <button
            type="button"
            className={btnIcon}
            onClick={onClose}
            aria-label={t(locale, 'cheatSheet.closeAria')}
            data-testid="cheat-sheet-close"
          >
            ×
          </button>
        </header>
        <input
          ref={inputRef}
          type="text"
          className={`${input} ${focusRing} mx-4 my-3`}
          placeholder={t(locale, 'cheatSheet.searchPlaceholder')}
          value={query}
          onChange={(e) => setQuery(e.currentTarget.value)}
          data-testid="cheat-sheet-search"
        />
        <div className={modalBody}>
          {filtered.length === 0 ? (
            <p className={`p-6 text-center ${textMuted}`}>
              {t(locale, 'commandPalette.noResults')}
            </p>
          ) : (
            filtered.map((section) => (
              <section
                key={section.category}
                className="mt-3"
                aria-labelledby={`cheat-sheet-${section.category}`}
              >
                <h3
                  id={`cheat-sheet-${section.category}`}
                  className={`${sectionTitle} mb-1.5 border-b ${borderSubtle} pb-1`}
                >
                  {t(locale, section.categoryLabelKey)}
                </h3>
                <ul className="m-0 list-none p-0">
                  {section.items.map((item) => (
                    <li
                      key={item.commandId}
                      className={`flex items-center justify-between px-1 py-1.5 ${focusOutline}`}
                      data-testid={`cheat-sheet-item-${item.commandId}`}
                    >
                      <span className="flex-1">{item.label}</span>
                      <span className={`font-mono text-xs ${textMuted}`}>
                        {item.bindingsDisplay.join(' / ')}
                      </span>
                    </li>
                  ))}
                </ul>
              </section>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
