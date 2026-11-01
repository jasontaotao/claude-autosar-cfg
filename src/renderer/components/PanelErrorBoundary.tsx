// P2 (spec §4.1) — reusable in-panel error boundary. Wraps the existing
// ErrorBoundary and renders a token-styled error card that fills the
// hosting panel without affecting sibling panels.
import { useState, type JSX, type ReactNode } from 'react';

import { t, type Locale } from '../../shared/i18n/index.js';
import { btn, btnPrimary } from '../styles/classes.js';

import { ErrorBoundary } from './ErrorBoundary.js';

export type PanelErrorId =
  | 'tree'
  | 'param-editor'
  | 'script-panel'
  | 'dbc-viewer'
  | 'odx-viewer'
  | 'validation-panel'
  | 'diagnostics';

export interface PanelErrorBoundaryProps {
  /** Stable panel id — drives the `panel-error-<panel>` testid. */
  readonly panel: PanelErrorId;
  readonly locale: Locale;
  /** Optional close action for modal-style panels (DBC/ODX viewers). */
  readonly onClose?: () => void;
  readonly children: ReactNode;
}

interface PanelErrorCardProps {
  readonly error: Error;
  readonly panel: PanelErrorId;
  readonly locale: Locale;
  readonly onClose?: () => void;
  readonly reset: () => void;
}

function PanelErrorCard({
  error,
  panel,
  locale,
  onClose,
  reset,
}: PanelErrorCardProps): JSX.Element {
  const [copied, setCopied] = useState(false);
  const copyDetails = (): void => {
    const detail = `${error.message}\n${error.stack ?? ''}`;
    const clipboard = navigator.clipboard;
    if (clipboard === undefined) return;
    clipboard
      .writeText(detail)
      .then(() => {
        setCopied(true);
      })
      .catch(() => undefined);
  };
  return (
    <section
      className="flex h-full min-h-[120px] w-full flex-col items-center justify-center gap-1.5 rounded-md border border-rose-500 bg-red-50 p-3 text-center text-red-700"
      role="alert"
      data-testid={`panel-error-${panel}`}
    >
      <span className="text-base" aria-hidden="true">
        ⚠
      </span>
      <h3 className="m-0 text-sm font-semibold">{t(locale, 'panel.error.title')}</h3>
      <p className="m-0 max-w-[90%] break-words text-xs text-slate-600">{error.message}</p>
      <div className="flex gap-1.5">
        <button type="button" className={btnPrimary} onClick={reset}>
          {t(locale, 'panel.error.retry')}
        </button>
        <button type="button" className={btn} onClick={copyDetails}>
          {copied ? t(locale, 'panel.error.copied') : t(locale, 'panel.error.copyDetails')}
        </button>
        {onClose !== undefined && (
          <button type="button" className={btn} onClick={onClose}>
            {t(locale, 'panel.error.close')}
          </button>
        )}
      </div>
    </section>
  );
}

export function PanelErrorBoundary({
  panel,
  locale,
  onClose,
  children,
}: PanelErrorBoundaryProps): JSX.Element {
  return (
    <ErrorBoundary
      fallback={(error, reset) => (
        <PanelErrorCard
          error={error}
          panel={panel}
          locale={locale}
          onClose={onClose}
          reset={reset}
        />
      )}
    >
      {children}
    </ErrorBoundary>
  );
}
