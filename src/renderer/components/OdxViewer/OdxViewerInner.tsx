// OdxViewerInner — P2 (spec §4.1) split: the original viewer
// implementation, extracted verbatim so OdxViewer can be wrapped in
// a PanelErrorBoundary without changing the outer props contract.
// OdxViewer — v1.22.0 T2 (HIGH: ODX 完全没做).
//
// Read-only modal that renders an `OdxSummary` produced by the main-
// side `parseOdxHandler` (src/main/ipc/parseOdxHandler.ts). Closes
// the v1.21.0 carry-over "ODX 完全没做" gap by giving the user a
// visible UI affordance for "open a .odx file".
//
// Scope is intentionally minimal:
//   - Header: filename + summary counts (DTCs, DIDs, Routines)
//   - 3 sections, one per diagnostic surface, each a table:
//       DTCs: id / DOP name / trouble code / diagnostic text
//       DIDs: id / name
//       Routines: id / name
//   - Error state when `summary === null && error !== undefined`
//
// Out of scope (deferred to v1.22.x follow-ups):
//   - State-chart drill-down (full DIAG-LAYER shape, not just
//     the BASE-VARIANT DTC/DID/Routine lists)
//   - Tabbed UI — T2 ships 3 side-by-side sections; if the user
//     surfaces a "too long" complaint, a Tabs component can be
//     added without breaking this contract
//   - Project integration (ODX ↔ ARXML cross-reference)
//
// Pure presentational — no state, no store access. The host (App.tsx)
// owns the open/close flag and the parse state machine.
//
// Accessibility (mirrors v1.21.0 DbcViewer / StencilWizard pattern):
//   - Escape closes the modal
//   - Backdrop click closes; inner card stopPropagation prevents
//     table-row clicks from accidentally dismissing
//   - Initial focus moves to the close button on open

import { useEffect, useRef } from 'react';

import { t } from '@shared/i18n/index.js';
import type { Locale } from '@shared/i18n/index.js';
import { basename } from '@shared/path';
import type { OdxSummary } from '@shared/types';

import { btnIcon } from '../../styles/classes.js';

export interface OdxViewerInnerProps {
  /** Render-gate — when false, the modal is not in the DOM. */
  readonly open: boolean;
  /** Absolute path of the parsed file — shown in the title. */
  readonly path: string;
  /** Parsed summary, or `null` when in error state. */
  readonly summary: OdxSummary | null;
  /** Error message shown in place of the tables when `summary` is null. */
  readonly error?: string;
  readonly locale: Locale;
  readonly onClose: () => void;
  /** v1.24.0 MINOR T3 — fires when user clicks "Export Diagnostic Extract". */
  readonly onExport: () => void;
  /** v1.24.0 MINOR T3 — true while the export IPC round-trip is in flight; disables the button. */
  readonly exporting: boolean;
}

export function OdxViewerInner({
  open,
  path,
  summary,
  error,
  locale,
  onClose,
  onExport,
  exporting,
}: OdxViewerInnerProps): JSX.Element | null {
  const closeButtonRef = useRef<HTMLButtonElement | null>(null);

  // Escape-to-close. Mount the listener only while the modal is open
  // so a closed modal does not block other Escape handlers.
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

  // Initial focus on the close button.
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
      aria-labelledby="odx-viewer-title"
      data-testid="odx-viewer"
      onClick={onClose}
    >
      <div
        className="flex max-h-[calc(100vh-64px)] w-[720px] max-w-[calc(100vw-32px)] flex-col overflow-y-auto rounded-xl border border-slate-300 bg-slate-200 text-slate-900 shadow-lg"
        onClick={(e): void => {
          e.stopPropagation();
        }}
      >
        <header className="sticky top-0 z-[1] flex items-center justify-between border-b border-slate-300 bg-white px-5 py-3.5">
          <h2
            id="odx-viewer-title"
            className="m-0 font-mono text-base font-semibold text-slate-900"
            data-testid="odx-viewer-title"
          >
            {t(locale, 'odx.viewer.title')} — {basename(path)}
          </h2>
          <button
            ref={closeButtonRef}
            type="button"
            className={btnIcon}
            onClick={onClose}
            aria-label={t(locale, 'odx.viewer.close')}
            data-testid="odx-viewer-close"
          >
            ×
          </button>
        </header>
        {/* v1.24.0 MINOR T3 — Export Diagnostic Extract button.
            Disabled while the export IPC round-trip is in flight
            (`exporting`) or when there's no parsed summary yet
            (null/error arm above renders the error banner instead
            of the tables). Click fires `onExport` so the host
            (App.tsx) can drive the T2 IPC handler. */}
        <button
          type="button"
          className="mx-5 mb-1 mt-3.5 cursor-pointer self-end rounded-md border border-blue-500 bg-blue-500 px-3.5 py-1.5 font-[inherit] text-xs font-semibold text-white hover:border-blue-400 hover:bg-blue-400 disabled:cursor-not-allowed disabled:opacity-50"
          onClick={onExport}
          disabled={exporting || summary === null}
          aria-label={
            exporting
              ? t(locale, 'odx.export.diagnosticExtract.exporting')
              : t(locale, 'odx.export.diagnosticExtract.button')
          }
          data-testid="odx-viewer-export"
        >
          {exporting
            ? t(locale, 'odx.export.diagnosticExtract.exporting')
            : t(locale, 'odx.export.diagnosticExtract.button')}
        </button>
        {summary === null ? (
          <div
            className="mx-5 my-5 rounded-md border border-rose-500 bg-red-50 px-4 py-3.5 text-[13px] leading-normal text-rose-500"
            data-testid="odx-viewer-error"
          >
            <strong>{t(locale, 'odx.viewer.errorTitle')}:</strong> {error ?? '(no message)'}
          </div>
        ) : (
          <>
            <dl className="m-0 mx-5 mb-1 mt-4 flex gap-6 p-0" data-testid="odx-viewer-stats">
              <div className="flex flex-col gap-0.5">
                <dt className="m-0 text-[11px] font-medium uppercase tracking-[0.04em] text-slate-500">
                  {t(locale, 'odx.viewer.tabs.dtc')}
                </dt>
                <dd className="m-0 font-mono text-[13px] font-medium text-blue-500">
                  {t(locale, 'odx.viewer.stats.dtc', { count: summary.dtcCount })}
                </dd>
              </div>
              <div className="flex flex-col gap-0.5">
                <dt className="m-0 text-[11px] font-medium uppercase tracking-[0.04em] text-slate-500">
                  {t(locale, 'odx.viewer.tabs.did')}
                </dt>
                <dd className="m-0 font-mono text-[13px] font-medium text-blue-500">
                  {t(locale, 'odx.viewer.stats.did', { count: summary.didCount })}
                </dd>
              </div>
              <div className="flex flex-col gap-0.5">
                <dt className="m-0 text-[11px] font-medium uppercase tracking-[0.04em] text-slate-500">
                  {t(locale, 'odx.viewer.tabs.routine')}
                </dt>
                <dd className="m-0 font-mono text-[13px] font-medium text-blue-500">
                  {t(locale, 'odx.viewer.stats.routine', { count: summary.routineCount })}
                </dd>
              </div>
            </dl>

            <section className="mx-5 mb-4 mt-2 flex flex-col gap-2">
              <h3 className="m-0 text-xs font-semibold uppercase tracking-[0.05em] text-slate-600">
                {t(locale, 'odx.viewer.tabs.dtc')}
              </h3>
              {summary.dtcs.length === 0 ? (
                <p
                  className="m-0 rounded-md border border-dashed border-slate-300 bg-white px-4 py-3 text-center text-xs italic text-slate-500"
                  data-testid="odx-empty-dtc"
                >
                  {t(locale, 'odx.viewer.empty', { kind: 'DTC' })}
                </p>
              ) : (
                <div className="overflow-x-auto rounded-md border border-slate-300 bg-white">
                  <table
                    className="w-full border-collapse font-mono text-xs"
                    data-testid="odx-dtc-table"
                  >
                    <thead>
                      <tr>
                        <th className="border-b border-slate-300 bg-white px-3 py-2 text-left text-[11px] font-medium uppercase tracking-[0.04em] text-slate-600">
                          {t(locale, 'odx.viewer.dtc.id')}
                        </th>
                        <th className="border-b border-slate-300 bg-white px-3 py-2 text-left text-[11px] font-medium uppercase tracking-[0.04em] text-slate-600">
                          {t(locale, 'odx.viewer.dtc.name')}
                        </th>
                        <th className="border-b border-slate-300 bg-white px-3 py-2 text-left text-[11px] font-medium uppercase tracking-[0.04em] text-slate-600">
                          {t(locale, 'odx.viewer.dtc.code')}
                        </th>
                        <th className="border-b border-slate-300 bg-white px-3 py-2 text-left text-[11px] font-medium uppercase tracking-[0.04em] text-slate-600">
                          {t(locale, 'odx.viewer.dtc.text')}
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {summary.dtcs.map((d) => (
                        <tr
                          key={d.id}
                          className="hover:bg-blue-500/[0.12]"
                          data-testid={`odx-dtc-${d.id}`}
                        >
                          <td className="border-b border-slate-200 px-3 py-1.5 align-top text-slate-900 last:border-b-0">
                            {d.id}
                          </td>
                          <td className="border-b border-slate-200 px-3 py-1.5 align-top text-slate-900 last:border-b-0">
                            {d.shortName}
                          </td>
                          {/* Render the raw ODX `TROUBLE-CODE` value
                              (e.g. `0x123456`). The hex prefix is part
                              of the canonical surface for diagnostic
                              engineers; `displayCode` (prefix-stripped)
                              is kept in the type for callers that want
                              the human form but is not the primary
                              rendered value. */}
                          <td className="border-b border-slate-200 px-3 py-1.5 align-top text-slate-900 last:border-b-0">
                            {d.troubleCode}
                          </td>
                          <td className="border-b border-slate-200 px-3 py-1.5 align-top text-slate-900 last:border-b-0">
                            {d.text}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>

            <section className="mx-5 mb-4 mt-2 flex flex-col gap-2">
              <h3 className="m-0 text-xs font-semibold uppercase tracking-[0.05em] text-slate-600">
                {t(locale, 'odx.viewer.tabs.did')}
              </h3>
              {summary.dids.length === 0 ? (
                <p
                  className="m-0 rounded-md border border-dashed border-slate-300 bg-white px-4 py-3 text-center text-xs italic text-slate-500"
                  data-testid="odx-empty-did"
                >
                  {t(locale, 'odx.viewer.empty', { kind: 'DID' })}
                </p>
              ) : (
                <div className="overflow-x-auto rounded-md border border-slate-300 bg-white">
                  <table
                    className="w-full border-collapse font-mono text-xs"
                    data-testid="odx-did-table"
                  >
                    <thead>
                      <tr>
                        <th className="border-b border-slate-300 bg-white px-3 py-2 text-left text-[11px] font-medium uppercase tracking-[0.04em] text-slate-600">
                          {t(locale, 'odx.viewer.did.id')}
                        </th>
                        <th className="border-b border-slate-300 bg-white px-3 py-2 text-left text-[11px] font-medium uppercase tracking-[0.04em] text-slate-600">
                          {t(locale, 'odx.viewer.did.name')}
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {summary.dids.map((d) => (
                        <tr
                          key={d.id}
                          className="hover:bg-blue-500/[0.12]"
                          data-testid={`odx-did-${d.id}`}
                        >
                          <td className="border-b border-slate-200 px-3 py-1.5 align-top text-slate-900 last:border-b-0">
                            {d.id}
                          </td>
                          <td className="border-b border-slate-200 px-3 py-1.5 align-top text-slate-900 last:border-b-0">
                            {d.shortName}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>

            <section className="mx-5 mb-4 mt-2 flex flex-col gap-2">
              <h3 className="m-0 text-xs font-semibold uppercase tracking-[0.05em] text-slate-600">
                {t(locale, 'odx.viewer.tabs.routine')}
              </h3>
              {summary.routines.length === 0 ? (
                <p
                  className="m-0 rounded-md border border-dashed border-slate-300 bg-white px-4 py-3 text-center text-xs italic text-slate-500"
                  data-testid="odx-empty-routine"
                >
                  {t(locale, 'odx.viewer.empty', { kind: 'Routine' })}
                </p>
              ) : (
                <div className="overflow-x-auto rounded-md border border-slate-300 bg-white">
                  <table
                    className="w-full border-collapse font-mono text-xs"
                    data-testid="odx-routine-table"
                  >
                    <thead>
                      <tr>
                        <th className="border-b border-slate-300 bg-white px-3 py-2 text-left text-[11px] font-medium uppercase tracking-[0.04em] text-slate-600">
                          {t(locale, 'odx.viewer.routine.id')}
                        </th>
                        <th className="border-b border-slate-300 bg-white px-3 py-2 text-left text-[11px] font-medium uppercase tracking-[0.04em] text-slate-600">
                          {t(locale, 'odx.viewer.routine.name')}
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {summary.routines.map((r) => (
                        <tr
                          key={r.id}
                          className="hover:bg-blue-500/[0.12]"
                          data-testid={`odx-routine-${r.id}`}
                        >
                          <td className="border-b border-slate-200 px-3 py-1.5 align-top text-slate-900 last:border-b-0">
                            {r.id}
                          </td>
                          <td className="border-b border-slate-200 px-3 py-1.5 align-top text-slate-900 last:border-b-0">
                            {r.shortName}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          </>
        )}
      </div>
    </div>
  );
}
