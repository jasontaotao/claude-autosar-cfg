// DiagnosticExtractSuccessDialog — v1.24.0 MINOR T3.
//
// Shown after a successful ODX→Diagnostic Extract export (T2 IPC
// `importDiagnosticExtract` returned `ok: true`). Surfaces the 2
// generated file paths + the parsed counts (DTCs / DIDs / Routines)
// so the user can locate the freshly-written Dem_Extract.arxml +
// Dcm_Extract.arxml without scanning the file tree.
//
// Pure presentational — no state, no store access. The host
// (App.tsx) owns the open/close flag and the IPC response.
//
// Accessibility (mirrors v1.22.0 T2 OdxViewer / v1.21.0 T4 DbcViewer
// modal pattern):
//   - Escape closes the modal
//   - Backdrop click closes; inner card stopPropagation prevents
//     file-path row clicks from accidentally dismissing
//   - Initial focus moves to the close button on open
//
// i18n: all user-facing strings go through `t(locale, key, params)`
// per the v1.23.1 T1 L1 i18n-bypass-pattern lesson — no hardcoded
// English diagnostic strings (zh-CN bundle covers the locale="zh-CN"
// default path through the same keys).

import { useEffect, useRef } from 'react';

import { t } from '@shared/i18n/index.js';
import type { Locale } from '@shared/i18n/index.js';

import { shadow, zIndex } from '../styles/classes.js';

export interface DiagnosticExtractSuccessDialogProps {
  /** Render-gate — when false, the modal is not in the DOM. */
  readonly open: boolean;
  /** Absolute path of the generated Dem_Extract.arxml. */
  readonly demPath: string;
  /** Absolute path of the generated Dcm_Extract.arxml. */
  readonly dcmPath: string;
  /** Counts parsed from the ODX summary; matches the T2 IPC stats payload. */
  readonly stats: {
    readonly dtcCount: number;
    readonly didCount: number;
    readonly routineCount: number;
  };
  readonly locale: Locale;
  readonly onClose: () => void;
  /** Explicitly load both generated extracts into the workspace. */
  readonly onOpenInWorkspace: () => void | Promise<void>;
}

export function DiagnosticExtractSuccessDialog(
  props: DiagnosticExtractSuccessDialogProps,
): JSX.Element | null {
  const { open, demPath, dcmPath, stats, locale, onClose, onOpenInWorkspace } = props;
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
      className={`fixed inset-0 flex items-center justify-center bg-black/50 ${zIndex.diagExtract}`}
      role="dialog"
      aria-modal="true"
      aria-labelledby="diag-extract-success-title"
      data-testid="diag-extract-success-dialog"
      onClick={onClose}
    >
      <div
        className={`flex w-[520px] max-w-[calc(100vw-32px)] flex-col gap-4 rounded-xl border border-slate-300 bg-slate-200 px-6 pb-5 pt-6 text-slate-900 ${shadow.diagExtract}`}
        onClick={(e): void => {
          e.stopPropagation();
        }}
      >
        <h2
          id="diag-extract-success-title"
          className="m-0 font-mono text-base font-semibold text-emerald-500"
          data-testid="diag-extract-success-title"
        >
          {t(locale, 'odx.export.diagnosticExtract.success.title')}
        </h2>
        <p
          className="m-0 text-[13px] leading-relaxed text-slate-900"
          data-testid="diag-extract-success-body"
        >
          {t(locale, 'odx.export.diagnosticExtract.success.body', {
            dtcCount: stats.dtcCount,
            didCount: stats.didCount,
            routineCount: stats.routineCount,
          })}
        </p>
        <dl
          className="m-0 flex flex-col gap-2.5 rounded-md border border-slate-300 bg-white px-3.5 py-3"
          data-testid="diag-extract-success-paths"
        >
          <div className="flex flex-col gap-0.5 [&_code]:select-text [&_code]:break-all [&_code]:font-mono [&_code]:text-[11px] [&_code]:text-blue-500 [&_dd]:m-0 [&_dt]:m-0 [&_dt]:text-[10px] [&_dt]:font-medium [&_dt]:uppercase [&_dt]:tracking-[0.04em] [&_dt]:text-slate-500">
            <dt>Dem</dt>
            <dd>
              <code>{demPath}</code>
            </dd>
          </div>
          <div className="flex flex-col gap-0.5 [&_code]:select-text [&_code]:break-all [&_code]:font-mono [&_code]:text-[11px] [&_code]:text-blue-500 [&_dd]:m-0 [&_dt]:m-0 [&_dt]:text-[10px] [&_dt]:font-medium [&_dt]:uppercase [&_dt]:tracking-[0.04em] [&_dt]:text-slate-500">
            <dt>Dcm</dt>
            <dd>
              <code>{dcmPath}</code>
            </dd>
          </div>
        </dl>
        <button
          type="button"
          className="cursor-pointer rounded-md border border-blue-500 bg-blue-500 px-4 py-1.5 text-xs font-semibold text-white transition-colors hover:border-blue-400 hover:bg-blue-400"
          data-testid="diag-extract-open-in-workspace"
          onClick={() => {
            void onOpenInWorkspace();
          }}
        >
          {t(locale, 'diagExtract.openInWorkspace.button')}
        </button>
        <div className="flex justify-end">
          <button
            ref={closeButtonRef}
            type="button"
            className="cursor-pointer rounded-md border border-blue-500 bg-blue-500 px-4 py-1.5 text-xs font-semibold text-white transition-colors hover:border-blue-400 hover:bg-blue-400"
            onClick={onClose}
            data-testid="diag-extract-success-close"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
