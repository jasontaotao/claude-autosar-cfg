// RemoveModuleConfirmDialog — Sprint 17 P2.
//
// 4-option modal shown when the user requests a BSWMD-remove on a
// schema that has 1+ dependent value-side ARXML files. Mirrors the
// visual shell + module-level state pattern of CascadeConfirmDialog
// (Sprint 15) but the 4th option lets the user ALSO unlink the BSWMD
// file from disk on top of the cascade.
//
// Resolution semantics (returned by `confirmRemoveBswmd`):
//   - 'cancel'             — user backed out, no mutation applied
//   - 'only'               — drop BSWMD from project in-memory, leave
//                            the on-disk file alone, leave dependents
//                            dangling (validation will flag them as
//                            `schema-unknown`)
//   - 'cascade'            — drop BSWMD in-memory + delete each
//                            dependent value-side ARXML from disk
//                            (calls `project:deleteArxml` per
//                            dependent). BSWMD file stays on disk.
//   - 'cascade-and-unlink' — `cascade` + ALSO unlink the BSWMD file
//                            from disk (calls `bswmd:delete` IPC via
//                            the `removeBswmdFromDisk` store action
//                            added in Sprint 17 P1). The on-disk
//                            BSWMD file is gone; in-memory schema
//                            is captured into `lastRemoveSnapshot`
//                            so a single-level `undoLastRemoveBswmd`
//                            can restore the in-memory state.
//
// All three "exit" paths (Esc, backdrop click, Cancel button) resolve
// with `'cancel'` — the user has not committed to a destructive
// action. "Only remove" is the auto-focused default because it is
// the safest of the 3 destructive choices (no disk unlink, no
// cascade side effects on dependents).
//
// Design decision (Sprint 17 P1): kept separate from
// CascadeConfirmDialog (no extension of its 3-option union). The
// 'cascade' meaning diverges from the ECUC-container-delete case
// ("delete references") to "delete dependent ARXML files", so the
// 4th option's semantics (`cascade-and-unlink`) would overload the
// existing dialog's vocabulary.

import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';

import { t } from '../../shared/i18n/index.js';
import { useArxmlStore } from '../store/useArxmlStore.js';
import { modalScrim } from '../styles/classes.js';

export type RemoveBswmdChoice = 'cancel' | 'only' | 'cascade' | 'cascade-and-unlink';

/**
 * A single value-side ARXML that depends on the BSWMD the user is
 * about to remove. Surfaced verbatim in the dialog body so the
 * engineer can audit which files will be touched by the cascade.
 *
 * For the BSWMD-remove case, the only meaningful identifier is the
 * `filePath` — unlike the ECUC container-delete case, the dependent
 * is a whole ARXML, not a single `<REFERENCE-VALUES>` entry.
 */
export interface RemoveBswmdDependent {
  readonly filePath: string;
}

export interface RemoveBswmdConfirmOptions {
  readonly targetShortName: string;
  readonly dependents: readonly RemoveBswmdDependent[];
}

interface RemoveBswmdState {
  readonly options: RemoveBswmdConfirmOptions;
  readonly resolve: (value: RemoveBswmdChoice) => void;
}

let externalSetState: ((state: RemoveBswmdState | null) => void) | null = null;

/** Maximum number of dependents to render before truncating with a
 *  "... and N more" footer. Mirrors `CascadeConfirmDialog.MAX_REFS_VISIBLE`. */
const MAX_DEPS_VISIBLE = 10;

/**
 * Show the BSWMD-remove confirm dialog. Returns a promise that
 * resolves with the user's choice. If `RemoveModuleConfirmRoot` has
 * not mounted yet, the promise resolves immediately with `'cancel'`
 * — a safe fallback (BSWMD removal is destructive and must not
 * proceed without explicit user consent).
 */
export function confirmRemoveBswmd(options: RemoveBswmdConfirmOptions): Promise<RemoveBswmdChoice> {
  return new Promise<RemoveBswmdChoice>((resolve) => {
    if (externalSetState === null) {
      resolve('cancel');
      return;
    }
    externalSetState({ options, resolve });
  });
}

/**
 * Root-level component that renders the BSWMD-remove confirm dialog
 * when one is active. Mount once in the app root (alongside
 * CascadeConfirmRoot). Returns `null` when no dialog is active.
 */
export function RemoveModuleConfirmRoot(): JSX.Element | null {
  const [state, setState] = useState<RemoveBswmdState | null>(null);
  const locale = useArxmlStore((s) => s.locale);

  // Expose setState to the module-level `confirmRemoveBswmd()`
  // function. Mirrors the pattern in CascadeConfirmDialog.
  useEffect(() => {
    externalSetState = setState;
    return () => {
      externalSetState = null;
    };
  }, []);

  if (state === null) return null;

  const close = (choice: RemoveBswmdChoice): void => {
    setState(null);
    state.resolve(choice);
  };

  const handleCancel = (): void => close('cancel');
  const handleOnly = (): void => close('only');
  const handleCascade = (): void => close('cascade');
  const handleCascadeAndUnlink = (): void => close('cascade-and-unlink');

  // Backdrop click resolves with 'cancel' — same convention as the
  // other dialogs: clicking outside the dialog is treated as "I
  // didn't mean to commit". Clicks inside the dialog body must not
  // bubble, so we stopPropagation on the dialog itself.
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

  const titleId = 'remove-dialog-title';
  const messageId = 'remove-dialog-message';

  const { targetShortName, dependents } = state.options;
  const visibleDeps = dependents.slice(0, MAX_DEPS_VISIBLE);
  const hiddenCount = dependents.length - visibleDeps.length;
  const title = t(locale, 'confirm.removeBswmd.title', { name: targetShortName });
  const message = t(locale, 'confirm.removeBswmd.message', {
    name: targetShortName,
    count: dependents.length,
  });

  return createPortal(
    <div
      className={`${modalScrim} z-[9997]`}
      data-testid="remove-overlay"
      onClick={handleBackdropClick}
      onKeyDown={handleKeyDown}
    >
      <div
        className="flex max-h-[80vh] w-full min-w-[480px] max-w-[620px] flex-col overflow-hidden rounded-xl border border-slate-300 bg-slate-200 text-slate-900 shadow-lg"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={messageId}
        onClick={handleDialogClick}
      >
        <div className="border-b border-slate-300 bg-white px-5 py-3.5 [&_h2]:m-0 [&_h2]:text-base [&_h2]:font-semibold [&_h2]:text-slate-900">
          <h2 id={titleId} data-testid="remove-title">
            {title}
          </h2>
        </div>
        <div className="flex flex-col gap-2.5 overflow-y-auto px-5 py-4">
          <div
            id={messageId}
            className="mb-1 text-sm leading-relaxed text-slate-900"
            data-testid="remove-message"
          >
            {message}
          </div>
          <ul
            className="m-0 flex max-h-[280px] list-none flex-col gap-1 overflow-y-auto rounded-md border border-slate-200 bg-white px-3 py-2 text-xs text-slate-600"
            data-testid="remove-deps"
          >
            {visibleDeps.map((dep, i) => (
              <li
                key={`${dep.filePath}::${i}`}
                className="break-all font-mono leading-snug"
                data-testid="remove-dep-item"
              >
                <span className="font-semibold text-blue-500">{dep.filePath}</span>
              </li>
            ))}
          </ul>
          {hiddenCount > 0 ? (
            <div className="text-right text-xs italic text-slate-600" data-testid="remove-more">
              {`... and ${hiddenCount} more`}
            </div>
          ) : null}
        </div>
        <div className="flex justify-end gap-2 border-t border-slate-300 bg-white px-5 py-3">
          <button
            type="button"
            className="cursor-pointer rounded-md border border-slate-300 bg-slate-300 px-4 py-[7px] text-[13px] font-medium text-slate-900 transition-colors"
            data-testid="remove-cancel"
            onClick={handleCancel}
          >
            {t(locale, 'confirm.removeBswmd.cancel')}
          </button>
          <button
            type="button"
            className="cursor-pointer rounded-md border border-blue-500 bg-blue-500 px-4 py-[7px] text-[13px] font-semibold text-white transition-colors hover:border-blue-300 hover:bg-blue-300"
            data-testid="remove-only"
            onClick={handleOnly}
            autoFocus
          >
            {t(locale, 'confirm.removeBswmd.only')}
          </button>
          <button
            type="button"
            className="cursor-pointer rounded-md border border-rose-500 bg-rose-500 px-4 py-[7px] text-[13px] font-semibold text-white transition-colors"
            data-testid="remove-cascade"
            onClick={handleCascade}
          >
            {t(locale, 'confirm.removeBswmd.cascade')}
          </button>
          <button
            type="button"
            className="cursor-pointer rounded-md border border-amber-500 bg-amber-500 px-4 py-[7px] text-[13px] font-semibold text-white transition-colors"
            data-testid="remove-cascadeAndUnlink"
            onClick={handleCascadeAndUnlink}
          >
            {t(locale, 'confirm.removeBswmd.cascadeAndUnlink')}
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
