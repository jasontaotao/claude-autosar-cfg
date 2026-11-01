import { useMemo, useState } from 'react';
import type { JSX } from 'react';

import { t } from '../../shared/i18n/index.js';
import type { DiagnosticEntry } from '../store/slices/diagnosticsTypes';
import { useArxmlStore } from '../store/useArxmlStore';
import {
  diagnosticItemToneByLevel,
  diagnosticsControl,
  diagnosticsControlActive,
} from '../styles/classes.js';

type DiagnosticFilter = 'all' | 'error' | 'warn';

function formatTimestamp(ts: number): string {
  return new Date(ts).toLocaleTimeString();
}

function diagnosticText(entry: DiagnosticEntry): string {
  const lines = [`${formatTimestamp(entry.ts)} [${entry.level}] ${entry.source}: ${entry.message}`];
  if (entry.detail !== undefined) lines.push(entry.detail);
  if (entry.stack !== undefined) lines.push(entry.stack);
  return lines.join('\n');
}

export function DiagnosticsPanel(): JSX.Element {
  const locale = useArxmlStore((s) => s.locale);
  const entries = useArxmlStore((s) => s.diagnostics);
  const appendDiagnostic = useArxmlStore((s) => s.appendDiagnostic);
  const clearDiagnostics = useArxmlStore((s) => s.clearDiagnostics);
  const [filter, setFilter] = useState<DiagnosticFilter>('all');
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const visible = useMemo(() => {
    const filtered = entries.filter((entry) => {
      if (filter === 'error') return entry.level === 'error';
      if (filter === 'warn') return entry.level === 'warn';
      return true;
    });
    return [...filtered].reverse();
  }, [entries, filter]);

  const onCopy = (): void => {
    const text = visible.map(diagnosticText).join('\n\n');
    try {
      void navigator.clipboard.writeText(text);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1200);
    } catch {
      appendDiagnostic({
        level: 'warn',
        source: 'diagnostics',
        message: 'Clipboard unavailable',
      });
    }
  };

  return (
    <section
      className="flex min-h-0 flex-auto flex-col bg-slate-100 font-mono text-xs text-slate-900"
      data-testid="diagnostics-panel"
    >
      <header className="flex flex-none items-center justify-between gap-2 border-b border-slate-200 px-2 py-1.5">
        <div
          className="flex items-center gap-1.5"
          role="group"
          aria-label={t(locale, 'panels.diagnostics')}
        >
          <button
            type="button"
            className={`${diagnosticsControl} ${filter === 'all' ? diagnosticsControlActive : ''}`}
            onClick={() => setFilter('all')}
            data-testid="diagnostics-filter-all"
          >
            {t(locale, 'diagnostics.filter.all')}
          </button>
          <button
            type="button"
            className={`${diagnosticsControl} ${filter === 'error' ? diagnosticsControlActive : ''}`}
            onClick={() => setFilter('error')}
            data-testid="diagnostics-filter-error"
          >
            {t(locale, 'diagnostics.filter.error')}
          </button>
          <button
            type="button"
            className={`${diagnosticsControl} ${filter === 'warn' ? diagnosticsControlActive : ''}`}
            onClick={() => setFilter('warn')}
            data-testid="diagnostics-filter-warning"
          >
            {t(locale, 'diagnostics.filter.warning')}
          </button>
        </div>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            className={diagnosticsControl}
            onClick={onCopy}
            disabled={visible.length === 0}
            data-testid="diagnostics-copy"
          >
            {copied ? t(locale, 'diagnostics.copied') : t(locale, 'diagnostics.copy')}
          </button>
          <button
            type="button"
            className={`${diagnosticsControl} border-red-700`}
            onClick={clearDiagnostics}
            disabled={entries.length === 0}
            data-testid="diagnostics-clear"
          >
            {t(locale, 'diagnostics.clear')}
          </button>
        </div>
      </header>

      {visible.length === 0 ? (
        <p className="p-[18px] text-slate-500" data-testid="diagnostics-empty">
          {t(locale, 'diagnostics.empty')}
        </p>
      ) : (
        <ul className="m-0 min-h-0 flex-auto list-none overflow-auto p-1.5">
          {visible.map((entry) => {
            const expanded = expandedId === entry.id;
            const hasDetail =
              entry.detail !== undefined ||
              entry.stack !== undefined ||
              entry.correlationId !== undefined;
            return (
              <li
                key={entry.id}
                className={`mb-[5px] rounded-[3px] border-l-[3px] bg-slate-100 px-[7px] py-[5px] ${diagnosticItemToneByLevel[entry.level]}`}
                data-testid="diagnostics-item"
              >
                <div className="flex min-w-0 items-center gap-1.5">
                  <span className="flex-none text-slate-500">{formatTimestamp(entry.ts)}</span>
                  <span className="flex-none uppercase text-slate-500">{entry.level}</span>
                  <span className="flex-none text-slate-500">{entry.source}</span>
                  <span className="min-w-0 flex-auto whitespace-pre-wrap break-words">
                    {entry.message}
                  </span>
                  {hasDetail && (
                    <button
                      type="button"
                      className={`ml-1 ${diagnosticsControl}`}
                      onClick={() => setExpandedId(expanded ? null : entry.id)}
                      aria-expanded={expanded}
                      data-testid={`diagnostics-toggle-${entry.id}`}
                    >
                      {expanded
                        ? t(locale, 'diagnostics.collapse')
                        : t(locale, 'diagnostics.expand')}
                    </button>
                  )}
                </div>
                {expanded && (
                  <pre
                    className="mt-1.5 max-h-[180px] overflow-auto whitespace-pre-wrap rounded-[3px] bg-slate-100 p-[7px] text-slate-600"
                    data-testid={`diagnostics-detail-${entry.id}`}
                  >
                    {diagnosticText(entry)}
                  </pre>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
