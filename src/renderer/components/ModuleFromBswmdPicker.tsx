// ModuleFromBswmdPicker — Sprint 14 / Task 10.
//
// Multi-select picker for choosing 1+ modules across 1+ loaded BSWMD
// files to instantiate as new ECUC ARXML skeletons. Host owns the
// `open` / `onConfirm` / `onClose` lifecycle; the dialog reads
// `useArxmlStore.bswmdSchemas` + `bswmdPaths` (parallel arrays, indexed
// by position) and renders a per-BSWMD tree of checkboxes.
//
// Selection model: `Set<key>` where `key = ${bswmdPath}::${moduleShortName}`.
// This is the same shape `resolveCollisionFilename` (T3) uses internally,
// which means the map the parent computes with `resolveCollisionFilename`
// for the right pane lines up directly with the `selectedPicks` array we
// pass to `onConfirm`.
//
// Disabled modules (`BswmdDocument.disabledModules`) are filtered out via
// `getActiveModules` (T4). When a host pre-selects a specific BSWMD via
// `preSelectedBswmdPath`, every module from that BSWMD is checked on
// mount so the user can directly hit Confirm after opening from a
// ProjectPanel "+" button (Scene ② in the mockup).
//
// Collision UX: when 2+ BSWMDs declare the same `moduleShortName` and
// both are selected, the i18n `ecuc.fromBswmd.collisionWarn` message
// surfaces in the right pane. The actual filename suffixing happens in
// `resolveCollisionFilename` — we just visualise the warning here.
//
// z-index 9994 — sits BELOW BswmdPickerDialog (9995), CascadeConfirmDialog
// (9996), and ConfirmDialog (9998) so any of those can override an open
// BSWMD picker.

import { useEffect, useMemo, useState, type JSX } from 'react';
import { createPortal } from 'react-dom';

import { findFirstEcucModule } from '@core/arxml/path.js';
import { resolveCollisionFilename } from '@core/arxml/skeleton.js';
import type { PickedModule } from '@core/arxml/skeleton.js';
import { getActiveModules } from '@core/project/bswmd.js';
import type { BswmdDocument } from '@core/project/bswmd.js';
import { t } from '@shared/i18n/index.js';
import { bswmdKeyFor } from '@shared/path.js';

import { useArxmlStore } from '../store/useArxmlStore.js';
import {
  borderStrong,
  brand,
  btn,
  btnIcon,
  btnPrimary,
  input,
  modalFooter,
  modalHeader,
  modalPanelWide,
  modalScrim,
  sectionTitle,
  surfaceApp,
  textPrimary,
  textSecondary,
  zIndex,
} from '../styles/classes.js';

interface Props {
  readonly open: boolean;
  readonly projectDir: string;
  readonly onConfirm: (picks: readonly PickedModule[]) => void;
  readonly onClose: () => void;
  /**
   * Optional BSWMD path whose modules should be pre-checked on mount.
   * Used when the dialog is opened from a ProjectPanel "+" button so the
   * user lands inside the right BSWMD without having to scroll.
   */
  readonly preSelectedBswmdPath?: string;
}

/**
 * Stable, collision-safe identifier for a (bswmdPath, moduleShortName)
 * pair. Matches the key shape used by `resolveCollisionFilename`.
 */
function pickKey(p: PickedModule): string {
  return `${p.bswmdPath}::${p.moduleShortName}`;
}

export function ModuleFromBswmdPicker({
  open,
  projectDir,
  onConfirm,
  onClose,
  preSelectedBswmdPath,
}: Props): JSX.Element | null {
  const bswmdSchemas = useArxmlStore((s) => s.bswmdSchemas);
  const bswmdPaths = useArxmlStore((s) => s.bswmdPaths);
  const documents = useArxmlStore((s) => s.documents);
  const locale = useArxmlStore((s) => s.locale);

  // Sprint 16 — set-semantic pre-seed. Walk every loaded document and
  // pre-check the (bswmdPath, moduleShortName) tuples that already have
  // an ECUC instance in the project. Unchecking such a row will mark
  // it for exclusion on Confirm; checking a previously-absent row
  // marks it for generation. `preSelectedBswmdPath` (when supplied by
  // the host) further seeds every active module from that BSWMD so a
  // user opening the picker from a ProjectPanel "+" lands inside it.

  // Sprint A (P0-A1) — derive a `bswmdKey → schema` map so the
  // pre-selection lookup resolves across the manifest-relative /
  // absolute Windows shape mismatch. Same approach as
  // `ProjectPanelInfo` (see that file for the full rationale). This
  // memo MUST be declared before the `useState` initializer below
  // that consumes it (Rules of Hooks: no hooks-after-state-init
  // cross-talk).
  const bswmdKeyToSchema = useMemo<ReadonlyMap<string, BswmdDocument>>(() => {
    const map = new Map<string, BswmdDocument>();
    bswmdPaths.forEach((path, idx) => {
      const schema = bswmdSchemas[idx];
      if (schema === undefined) return;
      map.set(bswmdKeyFor(path), schema);
    });
    return map;
  }, [bswmdSchemas, bswmdPaths]);

  const [selected, setSelected] = useState<Set<string>>(() => {
    const seeds = new Set<string>();
    for (const doc of documents) {
      if (doc.sourceBswmdPath === undefined) continue;
      // Sprint X — nested-package parity. The flat `doc.packages[0]
      // ?.elements[0]` shortcut silently returns undefined on
      // vendor-prefix source docs (e.g. the user-reported
      // `JWQ_CDD_PACK > JWQ_Packet > JWQ3399` shape). Use
      // `findFirstEcucModule` so pre-selected seeds populate on both
      // the canonical flat shape and the vendor-prefix nested shape.
      const moduleEl = findFirstEcucModule(doc);
      if (moduleEl === null) continue;
      seeds.add(pickKey({ bswmdPath: doc.sourceBswmdPath, moduleShortName: moduleEl.shortName }));
    }
    if (preSelectedBswmdPath !== undefined) {
      // Sprint A (P0-A1) — `preSelectedBswmdPath` arrives as a
      // manifest-relative POSIX path; `bswmdPaths` holds absolute
      // Windows paths. A strict `indexOf` never matches. Resolve via
      // `bswmdKeyFor` against a key→schema map derived from the
      // store's parallel arrays (same approach ProjectPanel uses).
      const schema = bswmdKeyToSchema.get(bswmdKeyFor(preSelectedBswmdPath));
      if (schema !== undefined) {
        for (const m of getActiveModules(schema)) {
          seeds.add(pickKey({ bswmdPath: preSelectedBswmdPath, moduleShortName: m.shortName }));
        }
      }
    }
    return seeds;
  });
  const [filter, setFilter] = useState('');

  // If `preSelectedBswmdPath` changes mid-flight (rare — host usually
  // re-opens), reseed. We intentionally keep this off the normal
  // render path so user-driven check toggles aren't overwritten.
  useEffect(() => {
    if (preSelectedBswmdPath === undefined) return;
    // Sprint A (P0-A1) — same path-shape mismatch fix as the initial
    // seed above: resolve via `bswmdKeyFor` against the canonical
    // key→schema map.
    const schema = bswmdKeyToSchema.get(bswmdKeyFor(preSelectedBswmdPath));
    if (schema === undefined) return;
    setSelected((prev) => {
      // Add the new pre-selection seeds; preserve any existing checks
      // outside the target BSWMD.
      const next = new Set(prev);
      for (const m of getActiveModules(schema)) {
        next.add(pickKey({ bswmdPath: preSelectedBswmdPath, moduleShortName: m.shortName }));
      }
      return next;
    });
  }, [preSelectedBswmdPath, bswmdKeyToSchema]);

  // Enumerate (bswmdPath, moduleShortName) pairs across all BSWMDs,
  // applying the disabled-module filter (`getActiveModules`) and the
  // substring filter. Order matches `bswmdPaths` order so the UI
  // grouping is stable.
  const allPicks = useMemo<readonly PickedModule[]>(() => {
    const lowerFilter = filter.toLowerCase();
    const out: PickedModule[] = [];
    bswmdPaths.forEach((bp, idx) => {
      const schema = bswmdSchemas[idx];
      if (schema === undefined) return;
      for (const m of getActiveModules(schema)) {
        if (
          lowerFilter !== '' &&
          !m.shortName.toLowerCase().includes(lowerFilter) &&
          !m.path.toLowerCase().includes(lowerFilter)
        ) {
          continue;
        }
        out.push({ bswmdPath: bp, moduleShortName: m.shortName });
      }
    });
    return out;
  }, [bswmdSchemas, bswmdPaths, filter]);

  // Subset of `allPicks` the user has checked.
  const selectedPicks = useMemo(
    () => allPicks.filter((p) => selected.has(pickKey(p))),
    [allPicks, selected],
  );

  // Collision resolution: same logic the parent will use downstream to
  // pick filenames. We compute it here so the right pane can show the
  // final write target.
  const collisionMap = useMemo(
    () => resolveCollisionFilename(selectedPicks, projectDir),
    [selectedPicks, projectDir],
  );

  // A collision exists when the user has selected 2+ picks sharing a
  // `moduleShortName` (i.e. one module picked across 2+ BSWMDs).
  const hasCollision = useMemo(() => {
    const seen = new Set<string>();
    for (const p of selectedPicks) {
      if (seen.has(p.moduleShortName)) return true;
      seen.add(p.moduleShortName);
    }
    return false;
  }, [selectedPicks]);

  if (!open) return null;

  const handleBackdropClick = (): void => {
    onClose();
  };

  const handleDialogClick = (e: React.MouseEvent<HTMLDivElement>): void => {
    e.stopPropagation();
  };

  const handleOverlayKeyDown = (e: React.KeyboardEvent<HTMLDivElement>): void => {
    if (e.key === 'Escape') {
      e.preventDefault();
      onClose();
    }
  };

  const handleToggle = (p: PickedModule, checked: boolean): void => {
    const key = pickKey(p);
    setSelected((prev) => {
      const next = new Set(prev);
      if (checked) next.add(key);
      else next.delete(key);
      return next;
    });
  };

  const handleConfirm = (): void => {
    if (selectedPicks.length === 0) return;
    onConfirm(selectedPicks);
  };

  return createPortal(
    <div
      className={`${modalScrim} ${zIndex.modalPicker}`}
      data-testid="mfbp-overlay"
      onClick={handleBackdropClick}
      onKeyDown={handleOverlayKeyDown}
    >
      <div
        className={`${modalPanelWide} ${textPrimary}`}
        role="dialog"
        aria-modal="true"
        aria-label={t(locale, 'ecuc.fromBswmd.menu')}
        onClick={handleDialogClick}
      >
        <div className={modalHeader}>
          <div>
            <h2 className="m-0 text-base font-semibold">{t(locale, 'ecuc.fromBswmd.menu')}</h2>
            <div className={`mt-1 break-all font-mono text-xs ${textSecondary}`}>
              {t(locale, 'ecuc.fromBswmd.willCreate')} → <code>{projectDir}/</code>
            </div>
          </div>
          <button
            type="button"
            className={btnIcon}
            data-testid="mfbp-close"
            aria-label="close"
            onClick={onClose}
          >
            ×
          </button>
        </div>
        <div className="flex min-h-0 flex-1 overflow-hidden">
          <div
            className={`flex w-[380px] shrink-0 flex-col gap-2.5 overflow-y-auto border-r border-slate-300 p-3.5 ${surfaceApp}`}
          >
            <input
              type="search"
              className={`${input} w-full`}
              data-testid="mfbp-filter"
              placeholder={t(locale, 'ecuc.fromBswmd.filter')}
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
              autoComplete="off"
              spellCheck={false}
            />
            <div className="flex flex-col gap-2">
              {bswmdPaths.map((bp, idx) => {
                const schema = bswmdSchemas[idx];
                if (schema === undefined) return null;
                const activeModules = getActiveModules(schema);
                const lowerFilter = filter.toLowerCase();
                const visible = activeModules.filter(
                  (m) =>
                    lowerFilter === '' ||
                    m.shortName.toLowerCase().includes(lowerFilter) ||
                    m.path.toLowerCase().includes(lowerFilter),
                );
                if (visible.length === 0 && lowerFilter !== '') return null;
                return (
                  <details
                    key={bp}
                    className={`group overflow-hidden rounded-md border ${borderStrong}`}
                    open
                  >
                    <summary className="flex cursor-pointer list-none select-none items-center gap-1.5 bg-slate-100 px-3 py-2 text-xs font-medium [&::-webkit-details-marker]:hidden">
                      <span
                        className={`text-[10px] transition-transform group-open:rotate-90 ${textSecondary}`}
                      >
                        ▶
                      </span>
                      <span className="flex-1 truncate font-mono text-xs">
                        {bp.split(/[\\/]/).pop() ?? bp}
                      </span>
                      <span className={`font-mono text-[10px] ${textSecondary}`}>
                        {visible.length}/{activeModules.length}
                      </span>
                    </summary>
                    <ul className="m-0 list-none py-1">
                      {visible.map((m) => {
                        const p: PickedModule = { bswmdPath: bp, moduleShortName: m.shortName };
                        const key = pickKey(p);
                        const checked = selected.has(key);
                        return (
                          <li key={key}>
                            <label className="flex cursor-pointer items-center gap-2 py-1.5 pl-6 pr-3 text-xs hover:bg-slate-100">
                              <input
                                type="checkbox"
                                className="m-0 cursor-pointer accent-blue-600"
                                aria-label={m.shortName}
                                data-testid={`mfbp-row-${m.shortName}`}
                                checked={checked}
                                onChange={(e) => handleToggle(p, e.target.checked)}
                              />
                              <span className="font-mono font-medium">{m.shortName}</span>
                              <span
                                className={`ml-1 flex-1 truncate font-mono text-[10px] ${textSecondary}`}
                              >
                                {m.path}
                              </span>
                            </label>
                          </li>
                        );
                      })}
                    </ul>
                  </details>
                );
              })}
            </div>
          </div>
          <div className="min-w-0 flex-1 overflow-y-auto px-5 py-3.5">
            <div className="mb-3 text-xs">
              <strong className="font-semibold">
                {t(locale, 'ecuc.fromBswmd.selectedCount', { count: selectedPicks.length })}
              </strong>
            </div>
            {hasCollision && (
              <div
                className="mb-3 flex items-center gap-2 rounded-md border border-amber-200 bg-amber-50 px-3 py-2.5 text-xs text-amber-800"
                data-testid="mfbp-collision"
              >
                <span className="text-sm">⚠</span>
                <span>{t(locale, 'ecuc.fromBswmd.collisionWarn')}</span>
              </div>
            )}
            {selectedPicks.length > 0 && (
              <>
                <p
                  className={`m-0 mb-1.5 font-mono text-[11px] italic ${textSecondary}`}
                  data-testid="ecuc-output-dir-hint"
                >
                  {t(locale, 'ecuc.fromBswmd.outputDir', { dir: 'ecuc' })}
                </p>
                <h3 className={`m-0 mb-1.5 ${sectionTitle}`}>
                  {t(locale, 'ecuc.fromBswmd.willCreate')}
                </h3>
                <ul
                  className={`mb-3 list-none rounded-md border ${borderStrong} bg-slate-50 px-3 py-2.5 font-mono text-xs leading-relaxed ${brand}`}
                  data-testid="mfbp-files"
                >
                  {selectedPicks.map((p) => (
                    <li key={pickKey(p)}>
                      <code className="break-all">{collisionMap.get(pickKey(p))}</code>
                    </li>
                  ))}
                </ul>
                <div className={`font-mono text-[11px] ${textSecondary}`}>
                  {t(locale, 'ecuc.fromBswmd.targetDir')}:{' '}
                  <code className={textPrimary}>{projectDir}/</code>
                </div>
              </>
            )}
          </div>
        </div>
        <div className={modalFooter}>
          <button type="button" className={btn} data-testid="mfbp-cancel" onClick={onClose}>
            {t(locale, 'common.cancel')}
          </button>
          <button
            type="button"
            className={btnPrimary}
            data-testid="mfbp-confirm"
            disabled={selectedPicks.length === 0}
            onClick={handleConfirm}
          >
            {t(locale, 'ecuc.fromBswmd.createN', { count: selectedPicks.length })}
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
