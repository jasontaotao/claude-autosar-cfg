// src/renderer/keyboard/CommandPalette.tsx
// v1.6.0 Cluster U — VS Code-style command palette (Cmd-K / Ctrl-K).
//
// Pure presentational component: takes `commands` + handlers from the
// host, renders a dialog with a filterable list. State (query,
// selectedIndex) is internal; the host only learns of `onExecute(id)`
// when the user picks a row.
//
// A11y (WCAG 2.2 AA — U spec §6.5):
//   - `<div role="dialog" aria-modal="true">` announces the modal
//   - `<input>` auto-focuses on open; Escape closes
//   - Empty state uses `role="status" aria-live="polite"`
//   - Selected row carries `aria-selected="true"`
//
// Reuses `t()` from `@shared/i18n` for the empty-state copy.

import { useEffect, useMemo, useRef, useState, type JSX } from 'react';

import { t } from '@shared/i18n/index.js';

import {
  borderSubtle,
  focusOutline,
  modalPanel,
  modalScrim,
  textMuted,
  textPrimary,
  zIndex,
} from '../styles/classes.js';

import type { CommandCategory } from './ShortcutRegistry.js';
import { trapFocus } from './a11y/focusTrap.js';

export interface PaletteCommand {
  readonly id: string;
  readonly label: string;
  readonly description: string;
  readonly bindings: readonly string[];
  readonly category: CommandCategory;
}

export interface CommandPaletteProps {
  readonly open: boolean;
  readonly commands: readonly PaletteCommand[];
  readonly locale: 'zh-CN' | 'en';
  readonly onExecute: (id: string) => void;
  readonly onClose: () => void;
}

export function CommandPalette({
  open,
  commands,
  locale,
  onExecute,
  onClose,
}: CommandPaletteProps): JSX.Element | null {
  const [query, setQuery] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const listRef = useRef<HTMLUListElement | null>(null);
  // 面板容器引用：focus trap 用它圈定可聚焦范围，不再依赖 CSS 类名。
  const panelRef = useRef<HTMLDivElement | null>(null);
  // Remember the element that opened the palette so we can restore
  // focus on close (WCAG 2.4.3 Focus Order).
  const previouslyFocused = useRef<HTMLElement | null>(null);

  // Filter commands by case-insensitive substring match on label +
  // description + id. Computed via useMemo so typing stays cheap.
  const filtered = useMemo<readonly PaletteCommand[]>(() => {
    const q = query.trim().toLowerCase();
    if (q === '') return commands;
    return commands.filter((c) => {
      const hay = `${c.label} ${c.description} ${c.id}`.toLowerCase();
      return hay.includes(q);
    });
  }, [commands, query]);

  // Reset selection when the filtered list shrinks past the cursor.
  useEffect(() => {
    if (selectedIndex >= filtered.length) {
      setSelectedIndex(filtered.length > 0 ? 0 : 0);
    }
  }, [filtered.length, selectedIndex]);

  // Capture the opener BEFORE the panel mounts.
  //
  // 这个 effect 必须排在下面那个 focus-trap effect **之前**：两个 effect 在
  // 同一次提交里按声明顺序执行，先跑的那个看到的 `document.activeElement`
  // 还是打开前的元素。若顺序颠倒，trapFocus 已经把焦点移进面板，
  // 捕获到的就是面板自身，关闭时焦点等于没还。
  //
  // 只捕获、不释放 —— 释放放在下面的清理函数里，那里才知道 `open` 真的变 false。
  useEffect(() => {
    if (open) {
      const active = document.activeElement;
      previouslyFocused.current =
        active instanceof HTMLElement && active !== document.body ? active : null;
    }
  }, [open]);

  // Focus management: install focus trap on open, release + restore
  // opener on close (per U spec §6.5 + WCAG 2.2 AA).
  useEffect(() => {
    if (!open) return;
    const dialog = panelRef.current;
    if (dialog !== null) {
      const handle = trapFocus(dialog);
      const opener = previouslyFocused.current;
      return () => {
        handle.release();
        // opener 为 null 时说明面板是通过键盘快捷键打开的、此前焦点在
        // <body> 上 —— 没什么可还的，静默跳过是正确的。
        opener?.focus();
        previouslyFocused.current = null;
      };
    }
    return undefined;
  }, [open]);

  if (!open) return null;

  const onKeyDown = (e: React.KeyboardEvent<HTMLInputElement>): void => {
    if (e.key === 'Escape') {
      e.preventDefault();
      onClose();
      return;
    }
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (filtered.length === 0) return;
      setSelectedIndex((i) => (i + 1) % filtered.length);
      return;
    }
    if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (filtered.length === 0) return;
      setSelectedIndex((i) => (i - 1 + filtered.length) % filtered.length);
      return;
    }
    if (e.key === 'Enter') {
      e.preventDefault();
      const cmd = filtered[selectedIndex];
      if (cmd === undefined) return;
      onExecute(cmd.id);
      onClose();
      return;
    }
  };

  const onItemClick = (idx: number, cmd: PaletteCommand): void => {
    setSelectedIndex(idx);
    onExecute(cmd.id);
    onClose();
  };

  const noResultsId = 'command-palette-empty';

  return (
    <div
      className={`${modalScrim} ${zIndex.toast}`}
      role="dialog"
      aria-modal="true"
      aria-label={t(locale, 'commandPalette.title')}
      data-testid="command-palette"
    >
      <div ref={panelRef} className={`${modalPanel} ${textPrimary}`}>
        <input
          ref={inputRef}
          type="text"
          className={`w-full border-b ${borderSubtle} bg-transparent px-4 py-3.5 text-base ${textPrimary} outline-none placeholder:text-slate-500 ${focusOutline}`}
          placeholder={t(locale, 'commandPalette.placeholder')}
          value={query}
          onChange={(e) => {
            setQuery(e.currentTarget.value);
            setSelectedIndex(0);
          }}
          onKeyDown={onKeyDown}
          aria-controls="command-palette-list"
          aria-autocomplete="list"
          data-testid="command-palette-input"
        />
        {filtered.length === 0 ? (
          <div
            id={noResultsId}
            className={`p-6 text-center ${textMuted}`}
            role="status"
            aria-live="polite"
          >
            {t(locale, 'commandPalette.noResults')}
          </div>
        ) : (
          <ul
            id="command-palette-list"
            ref={listRef}
            className="m-0 list-none overflow-y-auto py-1"
            role="listbox"
          >
            {filtered.map((cmd, idx) => {
              const isSelected = idx === selectedIndex;
              return (
                <li
                  key={cmd.id}
                  role="option"
                  aria-selected={isSelected}
                  className={`grid cursor-pointer grid-cols-[1fr_auto_auto] items-center gap-2 px-4 py-2 hover:bg-blue-50 ${focusOutline} ${isSelected ? 'bg-blue-50' : ''}`}
                  onMouseEnter={() => setSelectedIndex(idx)}
                  onClick={() => onItemClick(idx, cmd)}
                  data-testid={`command-palette-item-${cmd.id}`}
                >
                  <span className="font-medium">{cmd.label}</span>
                  <span className={`text-[13px] ${textMuted}`}>{cmd.description}</span>
                  <span className={`font-mono text-xs ${textMuted}`}>
                    {cmd.bindings.join(' · ')}
                  </span>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}
