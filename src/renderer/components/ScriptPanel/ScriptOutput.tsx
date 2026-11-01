// ScriptOutput — Sprint 14 #1 Phase C (T13) — right column of the
// ScriptPanel.
//
// Renders the latest run output as four collapsible sections:
//   - Logs (always visible when present)
//   - Violations (script:* kind, coloured by severity)
//   - Mutations (set-param / add-child / remove-child)
//   - Status / error message (runtime-error / timeout / etc.)
//
// The Commit / Discard buttons appear only when the run finished with
// mutations (status === 'ok' AND mutations.length > 0).

import { t } from '@shared/i18n/index.js';
import type { ScriptLog, ScriptRunResult } from '@shared/script/types';

import {
  borderSubtle,
  btn,
  btnPrimary,
  scriptLogToneByLevel,
  scriptStatusToneByStatus,
  scriptViolationToneBySeverity,
  sectionTitle,
  textMuted,
} from '../../styles/classes.js';

export interface ScriptOutputProps {
  readonly result: ScriptRunResult | null;
  readonly logs: ReadonlyArray<ScriptLog>;
  readonly locale: 'zh-CN' | 'en';
  readonly onCommit: () => void;
  readonly onDiscard: () => void;
  readonly onClear: () => void;
}

/** 三个折叠区的 <summary> 共用。`▸` 前缀随 `group-open` 旋转 90°，
 *  等价于原 CSS 的 `summary::before` + `…[open] summary::before`。 */
const SUMMARY_CLASS = `cursor-pointer list-none py-1 text-xs font-semibold tracking-[0.04em] uppercase text-slate-500 transition-colors before:mr-1.5 before:inline-block before:transition-transform before:content-['▸'] group-open:before:rotate-90 [&::-webkit-details-marker]:hidden`;

export function ScriptOutput({
  result,
  logs,
  locale,
  onCommit,
  onDiscard,
  onClear,
}: ScriptOutputProps): JSX.Element {
  const showCommit = result !== null && result.status === 'ok' && result.mutations.length > 0;
  // `logs` 是 progress 推送流（运行中逐条到达）。脚本跑完后 IPC 还会返回
  // 一份完整的 `result.logs` —— 推送流若丢事件（重连、面板中途挂载、
  // headless 环境），日志区就永远空白。这里把两份合并：
  //   - 推送流有内容时以它为准（实时、顺序正确）；
  //   - 推送流为空但 result 有 logs 时回落到 result.logs。
  // 不用「两者拼接」：同一次运行的日志会重复。
  const effectiveLogs = logs.length > 0 ? logs : (result?.logs ?? []);
  return (
    <section
      className="min-w-0 overflow-auto"
      aria-label={t(locale, 'script.output.title')}
      data-testid="script-output"
    >
      <header className={`flex items-center justify-between border-b px-3.5 py-3 ${borderSubtle}`}>
        <h3 className={sectionTitle}>{t(locale, 'script.output.title')}</h3>
        <button
          type="button"
          className={`${btn} cursor-pointer`}
          onClick={onClear}
          disabled={result === null && logs.length === 0}
          data-testid="script-output-clear"
        >
          {t(locale, 'script.output.clear')}
        </button>
      </header>
      {result !== null && (
        <div
          className={`flex items-center gap-2 border-b px-3.5 py-2.5 text-xs ${borderSubtle} ${scriptStatusToneByStatus[result.status]}`}
          data-testid={`script-output-status-${result.status}`}
        >
          {/*
            v1.21.0 Bug #2 — icon + localised label, not a coloured bar.
            Pre-v1.21.0 the banner was a single coloured stripe with a
            short "Runtime error:" / "OK · 12ms" prefix; users couldn't
            tell at a glance which status was which because the colours
            were similar in the cramped 11-12px typography. The new
            design renders a circular icon (`✓` for ok, `✗` for any
            error) + the localised label, so even a colour-blind user
            or a narrow panel width gives an unambiguous signal.
          */}
          <span
            className={`inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-xs font-bold text-white ${
              result.status === 'ok' ? 'bg-emerald-600' : 'bg-red-600'
            }`}
            data-testid="script-output-status-icon"
            aria-hidden="true"
          >
            {result.status === 'ok' ? '✓' : '✗'}
          </span>
          <span>
            {result.status === 'ok'
              ? t(locale, 'script.status.ok')
              : result.status === 'runtime-error'
                ? t(locale, 'script.error.runtime')
                : result.status === 'syntax-error'
                  ? t(locale, 'script.error.syntax')
                  : result.status === 'timeout'
                    ? t(locale, 'script.error.timeout')
                    : t(locale, 'script.error.import')}
            {' · '}
            {result.durationMs}ms
          </span>
          {result.errorMessage !== undefined && result.errorMessage.length > 0 && (
            <span
              className="min-w-0 flex-1 cursor-help truncate font-mono text-xs text-red-600"
              title={result.errorMessage}
            >
              {result.errorMessage}
            </span>
          )}
        </div>
      )}
      <details
        open
        className={`group border-b px-3.5 py-2 ${borderSubtle}`}
        data-testid="script-output-logs"
      >
        <summary className={SUMMARY_CLASS}>{`logs (${effectiveLogs.length})`}</summary>
        {effectiveLogs.length === 0 ? (
          <p className={`italic ${textMuted}`}>—</p>
        ) : (
          <ul className="m-0 mt-1.5 list-none p-0">
            {effectiveLogs.map((line, i) => (
              <li
                key={`${line.ts}-${i}`}
                className={`border-b px-2 py-1.5 font-mono text-xs leading-normal ${borderSubtle} ${scriptLogToneByLevel[line.level]}`}
                data-testid={`script-log-${i}`}
              >
                <span className="inline-block min-w-[50px] text-[10.5px] font-bold tracking-[0.04em] uppercase opacity-[0.85]">
                  {line.level}
                </span>
                <span>{line.message}</span>
              </li>
            ))}
          </ul>
        )}
      </details>
      <details
        open
        className={`group border-b px-3.5 py-2 ${borderSubtle}`}
        data-testid="script-output-violations"
      >
        <summary className={SUMMARY_CLASS}>
          {t(locale, 'script.output.summary.violations')} ({result?.violations.length ?? 0})
        </summary>
        {result === null || result.violations.length === 0 ? (
          <p className={`italic ${textMuted}`}>—</p>
        ) : (
          <ul className="m-0 mt-1.5 list-none p-0">
            {result.violations.map((v, i) => (
              <li
                key={`v-${i}`}
                className={`border-b px-2 py-1.5 font-mono text-xs leading-normal ${borderSubtle} ${scriptViolationToneBySeverity[v.severity]}`}
                data-testid={`script-violation-${i}`}
              >
                <span>{v.kind}</span>
                <span>{v.message}</span>
              </li>
            ))}
          </ul>
        )}
      </details>
      <details
        open
        className={`group border-b px-3.5 py-2 ${borderSubtle}`}
        data-testid="script-output-mutations"
      >
        <summary className={SUMMARY_CLASS}>
          {t(locale, 'script.output.summary.mutations')} ({result?.mutations.length ?? 0})
        </summary>
        {result === null || result.mutations.length === 0 ? (
          <p className={`italic ${textMuted}`}>—</p>
        ) : (
          <ul className="m-0 mt-1.5 list-none p-0">
            {result.mutations.map((m, i) => (
              <li
                key={`m-${i}`}
                className={`border-b px-2 py-1.5 font-mono text-xs leading-normal ${borderSubtle}`}
                data-testid={`script-mutation-${i}`}
              >
                <code>{m.kind}</code>{' '}
                <span className={`italic ${textMuted}`}>{describeMutation(m)}</span>
              </li>
            ))}
          </ul>
        )}
      </details>
      <footer className={`flex gap-2 border-t px-3.5 py-3 ${borderSubtle}`}>
        <button
          type="button"
          className={`${btnPrimary} cursor-pointer`}
          onClick={onCommit}
          disabled={!showCommit}
          data-testid="script-output-commit"
        >
          {t(locale, 'script.output.commit')}
        </button>
        <button
          type="button"
          className={`${btn} cursor-pointer`}
          onClick={onDiscard}
          disabled={!showCommit}
          data-testid="script-output-discard"
        >
          {t(locale, 'script.output.discard')}
        </button>
      </footer>
    </section>
  );
}

function describeMutation(m: ScriptRunResult['mutations'][number]): string {
  switch (m.kind) {
    case 'set-param':
      return `${m.containerPath} ${m.paramName} = ${String(m.newValue)}`;
    case 'add-child':
      return `${m.containerPath} + ${m.newShortName}`;
    case 'remove-child':
      return `${m.containerPath} - ${m.shortName}`;
  }
}
