// DbcViewerInner — P2 (spec §4.1) split: the original viewer
// implementation, extracted verbatim so DbcViewer can be wrapped in
// a PanelErrorBoundary without changing the outer props contract.
// DbcViewer — v1.21.0 Bug #5 (HIGH: DBC 解析器装上未接入).
//
// Read-only modal that renders a `DbcSummary` produced by the main-
// side `parseDbcHandler` (src/main/ipc/parseDbcHandler.ts). Closes
// the v1.7.0 @dbc-forge/core dead-code gap by giving the user a
// visible UI affordance for "open a .dbc file".
//
// Scope is intentionally minimal:
//   - Header: filename + network stats (version, nodes, messages)
//   - Nodes chip row
//   - Messages table (id / name / dlc / transmitter / signal count)
//   - Error state when `summary === null && error !== undefined`
//
// Out of scope (deferred to follow-ups per MEMORY.md Bug #5):
//   - Signal-level drill-down (would need a second IPC channel that
//     streams the full Network)
//   - Multi-transmitter column (DbcSummary currently exposes only the
//     primary transmitter)
//   - Project integration (CAN network → ARXML mapping)
//
// Pure presentational — no state, no store access. The host (App.tsx)
// owns the open/close flag and the parse state machine.
//
// Accessibility (post-v1.21.0 code-review HIGH-1):
//   - Escape closes the modal (mirrors StencilWizard / ConfirmDialog)
//   - Click on the backdrop closes the modal (matches the user's
//     mental model of a dimmed backdrop being "outside" the modal)
//   - Click on the modal body does NOT close (stopPropagation on the
//     inner card) so table-row clicks don't accidentally dismiss
//   - Initial focus moves to the close button on open so a keyboard
//     user can immediately press Space/Enter to dismiss

import { useEffect, useRef } from 'react';

import { t } from '@shared/i18n/index.js';
import type { Locale } from '@shared/i18n/index.js';
import { basename } from '@shared/path';
import type { DbcSummary } from '@shared/types';

import { btnIcon, shadow } from '../../styles/classes.js';

export interface DbcViewerInnerProps {
  /** Render-gate — when false, the modal is not in the DOM. */
  readonly open: boolean;
  /** Absolute path of the parsed file — shown in the title. */
  readonly path: string;
  /** Parsed summary, or `null` when in error state. */
  readonly summary: DbcSummary | null;
  /** Error message shown in place of the table when `summary` is null. */
  readonly error?: string;
  readonly locale: Locale;
  readonly onClose: () => void;
}

function formatCanId(id: number, isExtended: boolean): string {
  const width = isExtended ? 8 : 3;
  return `0x${id.toString(16).toUpperCase().padStart(width, '0')}`;
}

export function DbcViewerInner({
  open,
  path,
  summary,
  error,
  locale,
  onClose,
}: DbcViewerInnerProps): JSX.Element | null {
  const closeButtonRef = useRef<HTMLButtonElement | null>(null);

  // Escape-to-close. Mount the listener only while the modal is open
  // so a closed modal does not block other Escape handlers (e.g. the
  // menu dropdown's Escape close). Matches StencilWizard's
  // `handleOverlayKeyDown` pattern at StencilWizard.tsx:127-150.
  useEffect(() => {
    if (!open) return;
    const handler = (e: KeyboardEvent): void => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [open, onClose]);

  // Initial focus on the close button so a keyboard-only user can
  // press Space/Enter immediately. requestAnimationFrame defers past
  // the mount paint so the ref is attached.
  useEffect(() => {
    if (!open) return;
    const id = requestAnimationFrame(() => {
      closeButtonRef.current?.focus();
    });
    return () => cancelAnimationFrame(id);
  }, [open]);

  if (!open) return null;
  return (
    <div
      className="fixed inset-0 z-[9996] flex items-center justify-center bg-black/50"
      role="dialog"
      aria-modal="true"
      aria-labelledby="dbc-viewer-title"
      data-testid="dbc-viewer"
      // Backdrop click closes; inner card click stops propagation so
      // the user can interact with the table without dismissing the
      // modal. Matches the StencilWizard backdrop-click pattern.
      onClick={onClose}
    >
      <div
        className={`flex max-h-[86vh] w-[min(960px,92vw)] flex-col overflow-hidden rounded-lg bg-white text-[13px] text-slate-900 ${shadow.viewer}`}
        onClick={(e): void => {
          e.stopPropagation();
        }}
      >
        <header className="flex items-center justify-between border-b border-slate-200 bg-slate-50 px-[18px] py-3.5">
          <h2
            id="dbc-viewer-title"
            className="m-0 text-sm font-semibold tracking-[0.01em] text-slate-900"
            data-testid="dbc-viewer-title"
          >
            {t(locale, 'dbc.viewer.title')} — {basename(path)}
          </h2>
          <button
            ref={closeButtonRef}
            type="button"
            className={btnIcon}
            onClick={onClose}
            aria-label={t(locale, 'dbc.viewer.close')}
            data-testid="dbc-viewer-close"
          >
            ×
          </button>
        </header>
        {summary === null ? (
          <div
            className="bg-red-50 px-[18px] py-6 text-[13px] text-red-700 [&_strong]:mr-1.5 [&_strong]:text-red-700"
            data-testid="dbc-viewer-error"
          >
            <strong>{t(locale, 'dbc.viewer.errorTitle')}:</strong> {error ?? ''}
          </div>
        ) : (
          <>
            <dl
              className="m-0 grid grid-cols-3 gap-3 border-b border-slate-200 px-[18px] py-3.5"
              data-testid="dbc-viewer-stats"
            >
              <div className="flex flex-col gap-0.5">
                <dt className="text-[11px] font-semibold uppercase tracking-[0.04em] text-slate-500">
                  {t(locale, 'dbc.viewer.version')}
                </dt>
                <dd className="m-0 text-sm font-semibold text-slate-900">
                  {summary.version.length > 0 ? summary.version : '—'}
                </dd>
              </div>
              <div className="flex flex-col gap-0.5">
                <dt className="text-[11px] font-semibold uppercase tracking-[0.04em] text-slate-500">
                  {t(locale, 'dbc.viewer.nodes')}
                </dt>
                <dd className="m-0 text-sm font-semibold text-slate-900">{summary.nodeCount}</dd>
              </div>
              <div className="flex flex-col gap-0.5">
                <dt className="text-[11px] font-semibold uppercase tracking-[0.04em] text-slate-500">
                  {t(locale, 'dbc.viewer.messages')}
                </dt>
                <dd className="m-0 text-sm font-semibold text-slate-900">{summary.messageCount}</dd>
              </div>
            </dl>
            <div
              className="flex flex-wrap gap-1.5 border-b border-slate-200 bg-slate-100 px-[18px] py-2.5"
              data-testid="dbc-viewer-nodes"
            >
              {summary.nodes.map((n) => (
                <span
                  key={n}
                  className="inline-block rounded-xl border border-slate-300 bg-white px-2.5 py-0.5 text-xs font-medium text-slate-900"
                >
                  {n}
                </span>
              ))}
            </div>
            <div className="flex-1 overflow-auto">
              <table
                className="w-full border-collapse text-[12.5px]"
                data-testid="dbc-viewer-table"
              >
                <thead>
                  <tr>
                    <th className="sticky top-0 border-b border-slate-200 bg-slate-50 px-3 py-2 text-left text-[11px] font-semibold uppercase tracking-[0.04em] text-slate-600">
                      {t(locale, 'dbc.viewer.column.id')}
                    </th>
                    <th className="sticky top-0 border-b border-slate-200 bg-slate-50 px-3 py-2 text-left text-[11px] font-semibold uppercase tracking-[0.04em] text-slate-600">
                      {t(locale, 'dbc.viewer.column.name')}
                    </th>
                    <th className="sticky top-0 border-b border-slate-200 bg-slate-50 px-3 py-2 text-left text-[11px] font-semibold uppercase tracking-[0.04em] text-slate-600">
                      {t(locale, 'dbc.viewer.column.dlc')}
                    </th>
                    <th className="sticky top-0 border-b border-slate-200 bg-slate-50 px-3 py-2 text-left text-[11px] font-semibold uppercase tracking-[0.04em] text-slate-600">
                      {t(locale, 'dbc.viewer.column.transmitter')}
                    </th>
                    <th className="sticky top-0 border-b border-slate-200 bg-slate-50 px-3 py-2 text-left text-[11px] font-semibold uppercase tracking-[0.04em] text-slate-600">
                      {t(locale, 'dbc.viewer.column.signals')}
                    </th>
                    <th className="sticky top-0 border-b border-slate-200 bg-slate-50 px-3 py-2 text-left text-[11px] font-semibold uppercase tracking-[0.04em] text-slate-600">
                      {t(locale, 'dbc.viewer.column.frame')}
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {summary.messages.map((m) => (
                    <tr
                      key={m.id}
                      className="border-b border-slate-100 transition-colors hover:bg-slate-50"
                      data-testid={`dbc-message-${m.id}`}
                    >
                      <td className="px-3 py-2 font-mono font-semibold tabular-nums text-slate-900">
                        {formatCanId(m.id, m.isExtended)}
                      </td>
                      <td className="px-3 py-2 tabular-nums text-slate-900">{m.name}</td>
                      <td className="px-3 py-2 tabular-nums text-slate-900">{m.dlc}</td>
                      <td className="px-3 py-2 tabular-nums text-slate-900">{m.transmitter}</td>
                      <td className="px-3 py-2 tabular-nums text-slate-900">{m.signalCount}</td>
                      <td
                        className="px-3 py-2 tabular-nums text-slate-900"
                        data-testid={`dbc-message-frame-${m.id}`}
                      >
                        {m.isExtended
                          ? t(locale, 'dbc.viewer.frame.extended')
                          : t(locale, 'dbc.viewer.frame.standard')}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
