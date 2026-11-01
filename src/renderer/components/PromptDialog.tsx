// PromptDialog — Electron-safe replacement for window.prompt().
//
// In Electron with `contextIsolation: true`, `window.prompt()` is silently
// disabled (returns null immediately). This module provides a promise-based
// `prompt()` function that renders a minimal modal dialog via React and
// resolves with the user's input string, or `null` on cancel.
//
// Sprint 17a — the Cancel / OK button labels are now locale-reactive.

import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

import { t } from '@shared/i18n/index.js';

import { useArxmlStore } from '../store/useArxmlStore';
import { focusRing, promptBtn, shadow, zIndex } from '../styles/classes.js';

export interface PromptOptions {
  readonly message: string;
  readonly defaultValue?: string;
}

interface PromptState {
  readonly options: PromptOptions;
  readonly resolve: (value: string | null) => void;
}

let externalSetState: ((state: PromptState | null) => void) | null = null;

/**
 * Show a prompt dialog. Returns a promise that resolves with the user's
 * input string, or `null` if the user cancels or closes the dialog.
 *
 * This is the Electron-safe equivalent of `window.prompt()`.
 */
export function prompt(options: PromptOptions): Promise<string | null> {
  return new Promise<string | null>((resolve) => {
    if (externalSetState === null) {
      // PromptRoot hasn't mounted yet — fall back to null.
      resolve(null);
      return;
    }
    externalSetState({ options, resolve });
  });
}

/**
 * Root-level component that renders the prompt dialog when one is active.
 * Mount once in the app root (e.g. inside `App`).
 */
export function PromptRoot(): JSX.Element | null {
  const [state, setState] = useState<PromptState | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  // Subscribe to locale so the Cancel / OK labels re-render when the
  // user toggles the language mid-modal.
  const locale = useArxmlStore((s) => s.locale);

  // Expose setState to the module-level `prompt()` function.
  useEffect(() => {
    externalSetState = setState;
    return () => {
      externalSetState = null;
    };
  }, []);

  // Auto-focus the input when the dialog opens.
  useEffect(() => {
    if (state !== null) {
      // Defer to next frame so the DOM node is painted.
      requestAnimationFrame(() => inputRef.current?.select());
    }
  }, [state]);

  if (state === null) return null;

  const handleConfirm = (): void => {
    const value = inputRef.current?.value ?? '';
    const resolved = value.trim().length > 0 ? value.trim() : null;
    setState(null);
    state.resolve(resolved);
  };

  const handleCancel = (): void => {
    setState(null);
    state.resolve(null);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>): void => {
    if (e.key === 'Enter') {
      e.preventDefault();
      handleConfirm();
    }
    if (e.key === 'Escape') {
      e.preventDefault();
      handleCancel();
    }
  };

  return createPortal(
    <div
      className={`fixed inset-0 flex items-center justify-center bg-black/50 ${zIndex.newProject}`}
      data-testid="prompt-overlay"
    >
      <div
        className={`min-w-[320px] max-w-[480px] rounded-md border border-slate-300 border-t-2 border-t-blue-500 bg-white px-6 py-5 ${shadow.prompt}`}
        role="dialog"
        aria-modal="true"
      >
        <label className="mb-2 block text-[13px] font-medium text-slate-900">
          {state.options.message}
        </label>
        <input
          ref={inputRef}
          type="text"
          // 最终审查 #2 — 原 `focus:ring-2 focus:ring-blue-500/[0.12]`：12% 不透明度
          // 的蓝环叠在白底上几乎看不见（WCAG 2.4.11 焦点外观）。改用统一的
          // `focusRing`（60% 不透明度的实心环）。`focus:` 保留而非
          // `focus-visible:`：这是对话框里的文本输入框，点进去就该有环。
          className={`box-border block w-full rounded border border-slate-300 bg-slate-50 px-2.5 py-1.5 text-[13px] text-slate-900 outline-none focus:border-blue-500 focus:bg-white ${focusRing}`}
          defaultValue={state.options.defaultValue ?? ''}
          onKeyDown={handleKeyDown}
          data-testid="prompt-input"
        />
        <div className="mt-4 flex justify-end gap-2">
          <button
            type="button"
            className={`${promptBtn} border-slate-300 bg-slate-100 text-slate-900 hover:border-slate-400 hover:bg-slate-200`}
            onClick={handleCancel}
            data-testid="prompt-cancel"
          >
            {t(locale, 'prompt.cancel')}
          </button>
          <button
            type="button"
            className={`${promptBtn} border-blue-500 bg-blue-500 font-medium text-white hover:border-blue-500 hover:bg-blue-500`}
            onClick={handleConfirm}
            data-testid="prompt-confirm"
          >
            {t(locale, 'prompt.confirm')}
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
