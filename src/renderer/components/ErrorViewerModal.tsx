// ErrorViewerModal — dedicated "view 窗口" for the current store.error.
//
// Sprint 13+ follow-up to ErrorBanner. The banner is the always-visible
// quick read; this modal is the explicit "view window" the user asked
// for when long errors overflow even the banner's capped scroll area.
//
// Why a modal (not a side-panel / popover): the user described the
// desired affordance as "view 窗口" and modal semantics match — a
// dedicated window that pauses the workspace, focuses the message,
// and offers copy + close. Side panels would steal horizontal real
// estate from the already-narrow left column; a popover anchored to
// the banner would clip when the message is long.
//
// Portal target: `document.body` so the overlay sits above every
// workspace layer regardless of how the banner is mounted (sibling
// of AppHeader today; could move into LeftPanel later). z-index
// matches NewProjectDialog (9999) so this modal sits on the same
// top stack.

import type { JSX, MouseEvent } from 'react';
import { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';

import { t } from '@shared/i18n/index.js';

import { useArxmlStore } from '../store/useArxmlStore';
import { focusOutline } from '../styles/classes.js';

const MODAL_Z_INDEX = 9999;

interface ErrorViewerModalProps {
  readonly message: string;
  readonly onClose: () => void;
}

export function ErrorViewerModal({ message, onClose }: ErrorViewerModalProps): JSX.Element | null {
  const locale = useArxmlStore((s) => s.locale);
  const setError = useArxmlStore((s) => s.setError);
  const copyBtnRef = useRef<HTMLButtonElement | null>(null);

  // Escape closes the modal (keyboard parity with NewProjectDialog /
  // ConfirmDialog).
  useEffect(() => {
    const handler = (e: KeyboardEvent): void => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', handler);
    return () => document.removeEventListener('keydown', handler);
  }, [onClose]);

  // Backdrop click closes (but not clicks inside the panel).
  const onBackdropClick = (e: MouseEvent<HTMLDivElement>): void => {
    if (e.target === e.currentTarget) onClose();
  };

  const onCopy = (): void => {
    try {
      void navigator.clipboard.writeText(message);
    } catch {
      // Same rationale as ErrorBanner — silently degrade.
    }
  };

  const onDismissAll = (): void => {
    setError(null);
    onClose();
  };

  if (typeof document === 'undefined') return null;

  return createPortal(
    <div
      className="fixed inset-0 flex items-center justify-center bg-black/50 p-4"
      onClick={onBackdropClick}
      style={{ zIndex: MODAL_Z_INDEX }}
      data-testid="error-viewer-overlay"
      role="dialog"
      aria-modal="true"
      aria-label={t(locale, 'app.error.viewerTitle')}
    >
      <div className="flex max-h-[80vh] w-[min(960px,100%)] flex-col rounded-md border border-slate-600 bg-slate-900 text-slate-100 shadow-lg">
        <header className="flex items-center justify-between border-b border-slate-600 px-3 py-2 text-[13px] font-semibold">
          <span className="text-red-300">{t(locale, 'app.error.viewerTitle')}</span>
          <button
            type="button"
            className={`cursor-pointer border-0 bg-transparent px-1 text-lg leading-none text-slate-400 hover:text-slate-100 ${focusOutline}`}
            onClick={onClose}
            data-testid="error-viewer-close"
            aria-label={t(locale, 'app.error.viewerCloseAria')}
          >
            ×
          </button>
        </header>
        <pre
          className="m-0 min-h-[200px] flex-1 overflow-auto whitespace-pre-wrap break-words bg-slate-900 p-3 font-mono text-xs leading-normal text-red-300"
          data-testid="error-viewer-body"
        >
          {message}
        </pre>
        <footer className="flex justify-end gap-2 border-t border-slate-600 px-3 py-2">
          <button
            ref={copyBtnRef}
            type="button"
            className={`cursor-pointer rounded-[3px] border border-slate-600 bg-slate-600 px-3 py-1 text-xs text-slate-100 ${focusOutline}`}
            onClick={onCopy}
            data-testid="error-viewer-copy"
          >
            {t(locale, 'app.error.copy')}
          </button>
          <button
            type="button"
            className={`cursor-pointer rounded-[3px] border border-red-700 bg-red-700 px-3 py-1 text-xs text-slate-100 ${focusOutline}`}
            onClick={onDismissAll}
            data-testid="error-viewer-dismiss"
          >
            {t(locale, 'app.error.dismissAll')}
          </button>
        </footer>
      </div>
    </div>,
    document.body,
  );
}
