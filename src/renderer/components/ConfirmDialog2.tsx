// ConfirmDialog2 — 2-button modal for destructive yes/no confirms
// (Sprint ... v1.36.0 MINOR T4).
//
// Pattern mirrors the v1.x ConfirmDialog (Sprint 12 #3): module-level
// `externalSetState` + promise resolve. The host component mounts once
// at the app root. Calling `confirmDestructive(options)` shows a
// 2-button modal and resolves with the user's choice.
//
// 2-button shape is intentionally distinct from the existing
// 3-button ConfirmDialog (continue/discard/saveAndProceed for
// unsaved-changes). Lesson: confirm-dialogs-serve-different-scenarios
// — 3-button (unsaved-changes) and 2-button (destructive yes/no) are
// different UI patterns; don't force one API.

import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';

import { t } from '@shared/i18n/index.js';

import { useArxmlStore } from '../store/useArxmlStore';
import { btnIcon, confirmDestructiveBtn, focusRing, shadow } from '../styles/classes.js';

export type DestructiveChoice = 'confirm' | 'cancel';

export interface ConfirmDestructiveOptions {
  readonly title: string;
  readonly message: string;
  readonly confirmLabel?: string;
  readonly cancelLabel?: string;
}

interface ConfirmState {
  readonly options: ConfirmDestructiveOptions;
  readonly resolve: (value: DestructiveChoice) => void;
}

let externalSetState: ((state: ConfirmState | null) => void) | null = null;

/**
 * Show a destructive confirm dialog. Returns a promise that resolves
 * with the user's choice.
 *
 * Esc / × / backdrop click all resolve with 'cancel' — the user has
 * not committed to a destructive action.
 *
 * If `ConfirmRoot2` has not mounted yet, the promise resolves
 * immediately with 'cancel'. This is intentionally a safe fallback
 * (do not destroy user data).
 */
export function confirmDestructive(options: ConfirmDestructiveOptions): Promise<DestructiveChoice> {
  return new Promise<DestructiveChoice>((resolve) => {
    if (externalSetState === null) {
      resolve('cancel');
      return;
    }
    externalSetState({ options, resolve });
  });
}

/**
 * Root-level component that renders the destructive confirm dialog
 * when one is active. Mount once in the app root (e.g. inside `App`).
 */
export function ConfirmRoot2(): JSX.Element | null {
  const [state, setState] = useState<ConfirmState | null>(null);
  const locale = useArxmlStore((s) => s.locale);

  useEffect(() => {
    externalSetState = setState;
    return () => {
      externalSetState = null;
    };
  }, []);

  if (state === null) return null;

  const close = (choice: DestructiveChoice): void => {
    setState(null);
    state.resolve(choice);
  };

  const handleConfirm = (): void => close('confirm');
  const handleCancel = (): void => close('cancel');
  const handleBackdropClick = (): void => close('cancel');
  const handleDialogClick = (e: React.MouseEvent<HTMLDivElement>): void => {
    e.stopPropagation();
  };
  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>): void => {
    if (e.key === 'Escape') {
      e.preventDefault();
      close('cancel');
    }
  };

  const titleId = 'confirm-destructive-title';
  // Default labels resolved via t() — can be overridden by options.
  const confirmLabel =
    state.options.confirmLabel ?? t(locale, 'dcmConfig.generateNew.confirm.confirm');
  const cancelLabel =
    state.options.cancelLabel ?? t(locale, 'dcmConfig.generateNew.confirm.cancel');

  return createPortal(
    <div
      className="fixed inset-0 z-[1200] flex items-center justify-center bg-black/50"
      data-testid="confirm-destructive-overlay"
      onClick={handleBackdropClick}
      onKeyDown={handleKeyDown}
    >
      <div
        className={`min-w-[320px] max-w-[480px] rounded-md bg-white p-4 ${shadow.card}`}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        onClick={handleDialogClick}
      >
        <div className="mb-3 flex items-center justify-between">
          <h2
            id={titleId}
            className="m-0 text-base font-semibold"
            data-testid="confirm-destructive-title"
          >
            {state.options.title}
          </h2>
          <button
            type="button"
            className={`${btnIcon} ${focusRing}`}
            aria-label="close"
            data-testid="confirm-destructive-close"
            onClick={handleCancel}
          >
            ✕
          </button>
        </div>
        <div className="mb-4">
          <div className="text-[13px] text-slate-900" data-testid="confirm-destructive-message">
            {state.options.message}
          </div>
        </div>
        <div className="flex justify-end gap-2">
          <button
            type="button"
            className={`${confirmDestructiveBtn} border-slate-300 bg-white text-slate-900`}
            data-testid="confirm-destructive-cancel"
            onClick={handleCancel}
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            className={`${confirmDestructiveBtn} border-red-300 bg-red-50 text-red-700`}
            data-testid="confirm-destructive-confirm"
            onClick={handleConfirm}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
