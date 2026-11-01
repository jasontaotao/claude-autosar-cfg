// ValidationPanel — S3-T5: surface validation results from the store.
// Reads `validationErrors` and `lastValidatedAt` from useArxmlStore and
// renders one of three states: empty (no doc), valid (no errors), or
// invalid (errors grouped by kind with click-to-select).
//
// Sprint 11 Phase 1 (Option A) i18n: title / subtitle / counts go
// through t(locale, key).
//
// Sprint 14 #1 Phase C (T15): appends a "Script 校验" collapsible
// group at the bottom of the panel that lists scripts of kind
// 'validator' and their latest run violations. The group is hidden
// when no validator script has been run, or when the latest run has
// no violations. Phase D will wire a click-to-open-ScriptPanel
// affordance; for now the rows render the violation message as
// read-only text.

import type { JSX } from 'react';

import type { ValidationError } from '@core/validation';
import { t } from '@shared/i18n/index.js';

import { useArxmlStore } from '../store/useArxmlStore';
import { useScriptStore } from '../store/useScriptStore';
import { validationKindToneByKind } from '../styles/classes.js';

const KIND_BADGE = 'rounded-[3px] px-1.5 py-px text-[10px] font-semibold uppercase';

/**
 * Group errors by their `kind` for the collapsible sectioned display.
 * Pure helper — extracted so the render stays readable.
 */
function groupByKind(
  errors: readonly ValidationError[],
): Record<string, readonly ValidationError[]> {
  const acc: Record<string, ValidationError[]> = {};
  for (const err of errors) {
    const bucket = acc[err.kind] ?? [];
    bucket.push(err);
    acc[err.kind] = bucket;
  }
  return acc;
}

/**
 * Sprint 10 #3: branch on err.paramKey to fix the element-level click
 * bug. Pre-Sprint 10 #3, this function always stripped the trailing
 * segment from err.path, which produced the wrong click target for
 * element-level errors (multiplicity / cross-ref / ref-dest / ref-cycle)
 * where err.path IS the element path itself (no paramKey).
 *
 * - param-level errors (range / enum / reference / required / schema):
 *   err.path = container path + '/' + paramKey. Strip the paramKey
 *   so the click selects the container that owns the param.
 * - element-level errors (multiplicity / cross-ref / ref-dest /
 *   ref-cycle): paramKey is undefined. err.path is the element path
 *   itself. Return it unchanged so the click selects the element.
 */
function extractContainerPath(err: ValidationError): string {
  if (err.paramKey === undefined) {
    return err.path;
  }
  const idx = err.path.lastIndexOf('/');
  return idx > 0 ? err.path.slice(0, idx) : err.path;
}

export function ValidationPanel({ embedded = false }: { embedded?: boolean }): JSX.Element {
  const errors = useArxmlStore((s) => s.validationErrors);
  const lastValidatedAt = useArxmlStore((s) => s.lastValidatedAt);
  const select = useArxmlStore((s) => s.select);
  const locale = useArxmlStore((s) => s.locale);
  // Sprint 14 / T15 — Script 校验 group. Read validator scripts + their
  // latest run from the script store. The group only renders when at
  // least one validator exists AND has produced at least one
  // violation. We compute it before the early-return paths so the
  // group can attach to every state (empty / valid / invalid).
  const validatorScripts = useScriptStore((s) => s.scripts.filter((x) => x.kind === 'validator'));
  const scriptRunResult = useScriptStore((s) => s.runResult);
  const hasScriptGroup =
    validatorScripts.length > 0 &&
    scriptRunResult !== null &&
    scriptRunResult.violations.length > 0;
  const scriptGroupBlock = hasScriptGroup ? (
    <details data-testid="validation-script-group" open>
      <summary className="flex cursor-pointer items-center gap-2 rounded border border-slate-100 bg-slate-50 px-1.5 py-1">
        <span className={`${KIND_BADGE} ${validationKindToneByKind['script-violation']}`}>
          script:*
        </span>
        <span className="text-[11px] text-slate-500">
          {scriptRunResult?.violations.length ?? 0}
        </span>
        <span>{t(locale, 'script.violation.group')}</span>
      </summary>
      <ul className="mt-1 mb-0 list-none py-0 pl-2 pr-0">
        {scriptRunResult?.violations.map((v, i) => (
          <li key={`sv-${i}`}>
            <span
              className="mb-[3px] flex w-full cursor-pointer flex-col rounded border border-slate-200 border-l-[3px] border-l-slate-200 bg-white px-2 py-1 text-left font-[inherit] transition-colors hover:border-l-blue-500 hover:bg-slate-50"
              title={v.message}
              data-testid={`script-violation-row-${i}`}
            >
              <code className="font-mono text-[11px] text-slate-600">{v.kind}</code>
              <span className="text-xs text-red-700">{v.message}</span>
            </span>
          </li>
        ))}
      </ul>
    </details>
  ) : null;

  // No doc loaded
  if (lastValidatedAt === null) {
    const inner = (
      <>
        <p className="my-1 italic text-slate-500">{t(locale, 'arxmlPanel.empty')}</p>
        {scriptGroupBlock}
      </>
    );
    if (embedded) {
      return (
        <div
          className="h-full min-h-0 overflow-y-auto bg-white"
          data-testid="validation-embedded-empty"
        >
          {inner}
        </div>
      );
    }
    return (
      <aside
        className="rounded border border-slate-200 border-l-[3px] border-l-slate-300 bg-white px-3 py-2 text-[13px] italic text-slate-500"
        aria-label={t(locale, 'validation.title')}
      >
        {inner}
      </aside>
    );
  }

  // Doc loaded, no errors
  if (errors.length === 0) {
    if (embedded) {
      return (
        <div
          className="h-full min-h-0 overflow-y-auto bg-white"
          data-testid="validation-embedded-valid"
        >
          <p className="my-1 italic text-slate-500">{t(locale, 'validation.subtitle')}</p>
          {scriptGroupBlock}
        </div>
      );
    }
    return (
      <aside
        className="rounded border border-slate-200 border-l-[3px] border-l-emerald-500 bg-white px-3 py-2 text-[13px]"
        aria-label={t(locale, 'validation.title')}
        role="status"
      >
        <header className="mb-1.5 flex items-center justify-between">
          <h3 className="m-0 text-[13px] font-semibold">{t(locale, 'validation.title')}</h3>
          <span className="rounded border border-emerald-100 bg-emerald-100 px-1.5 py-0.5 text-[11px] font-medium text-emerald-500">
            {t(locale, 'validation.allPassed')}
          </span>
        </header>
        <p className="my-1 italic text-slate-500">{t(locale, 'validation.subtitle')}</p>
        {scriptGroupBlock}
      </aside>
    );
  }

  // Doc loaded with errors — group by kind
  const grouped = groupByKind(errors);
  const count = errors.length;

  if (embedded) {
    return (
      <div
        className="h-full min-h-0 overflow-y-auto bg-white"
        data-testid="validation-embedded-invalid"
      >
        <ul className="m-0 list-none p-0 [&>li]:mb-1.5">
          {Object.entries(grouped).map(([kind, items]) => (
            <li key={kind}>
              <details open>
                <summary className="flex cursor-pointer items-center gap-2 rounded border border-slate-100 bg-slate-50 px-1.5 py-1">
                  <span className={`${KIND_BADGE} ${validationKindToneByKind[kind] ?? ''}`}>
                    {kind}
                  </span>
                  <span className="text-[11px] text-slate-500">{items.length}</span>
                </summary>
                <ul className="mt-1 mb-0 list-none py-0 pl-2 pr-0">
                  {items.map((err, i) => {
                    const key = `${err.path}-${err.paramKey ?? ''}-${i}`;
                    return (
                      <li key={key}>
                        <button
                          type="button"
                          className="mb-[3px] flex w-full cursor-pointer flex-col rounded border border-slate-200 border-l-[3px] border-l-slate-200 bg-white px-2 py-1 text-left font-[inherit] transition-colors hover:border-l-blue-500 hover:bg-slate-50"
                          onClick={() => select(extractContainerPath(err))}
                          title={err.message}
                          data-testid={`error-row-${i}`}
                        >
                          <code className="font-mono text-[11px] text-slate-600">
                            {err.paramKey !== undefined
                              ? `${err.path} (${err.paramKey})`
                              : err.path}
                          </code>
                          <span className="text-xs text-red-700">{err.message}</span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </details>
            </li>
          ))}
        </ul>
      </div>
    );
  }

  return (
    <aside
      className="rounded border border-slate-200 border-l-[3px] border-l-rose-500 bg-white px-3 py-2 text-[13px]"
      aria-label={t(locale, 'validation.title')}
      role="alert"
    >
      <header className="mb-1.5 flex items-center justify-between">
        <h3 className="m-0 text-[13px] font-semibold">{t(locale, 'validation.title')}</h3>
        <span className="rounded border border-red-100 bg-red-50 px-1.5 py-0.5 text-[11px] font-medium text-red-700">
          {count === 1
            ? t(locale, 'validation.violation', { count })
            : t(locale, 'validation.violations', { count })}
        </span>
      </header>
      <ul className="m-0 list-none p-0 [&>li]:mb-1.5">
        {Object.entries(grouped).map(([kind, items]) => (
          <li key={kind}>
            <details open>
              <summary className="flex cursor-pointer items-center gap-2 rounded border border-slate-100 bg-slate-50 px-1.5 py-1">
                <span className={`${KIND_BADGE} ${validationKindToneByKind[kind] ?? ''}`}>
                  {kind}
                </span>
                <span className="text-[11px] text-slate-500">{items.length}</span>
              </summary>
              <ul className="mt-1 mb-0 list-none py-0 pl-2 pr-0">
                {items.map((err, i) => {
                  const key = `${err.path}-${err.paramKey ?? ''}-${i}`;
                  return (
                    <li key={key}>
                      <button
                        type="button"
                        className="mb-[3px] flex w-full cursor-pointer flex-col rounded border border-slate-200 border-l-[3px] border-l-slate-200 bg-white px-2 py-1 text-left font-[inherit] transition-colors hover:border-l-blue-500 hover:bg-slate-50"
                        onClick={() => select(extractContainerPath(err))}
                        title={err.message}
                        data-testid={`error-row-${i}`}
                      >
                        <code className="font-mono text-[11px] text-slate-600">
                          {err.paramKey !== undefined ? `${err.path} (${err.paramKey})` : err.path}
                        </code>
                        <span className="text-xs text-red-700">{err.message}</span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </details>
          </li>
        ))}
      </ul>
      {scriptGroupBlock}
    </aside>
  );
}
