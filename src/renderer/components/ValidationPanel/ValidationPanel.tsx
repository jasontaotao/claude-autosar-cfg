// src/renderer/components/ValidationPanel/ValidationPanel.tsx
// Cluster G (v1.6.0) — Bottom-docked ValidationPanel.
//
// Per G spec §3 (UI integration): dedicated `ValidationPanel` component
// docked at the bottom of the window (parallel to existing Issues
// panel). Toggleable via toolbar. Click-to-navigate: clicking an
// error row fires `useArxmlStore.select(path)`.
//
// The pre-existing `src/renderer/components/ValidationPanel.tsx`
// continues to surface the legacy `validateProjectForRenderer`
// results; this new component surfaces the G-cluster SWS validator
// results. Both can render simultaneously (different sources).

import type { JSX } from 'react';

import type { Locale } from '@shared/i18n/index.js';
import { t } from '@shared/i18n/index.js';

import { useArxmlStore } from '../../store/useArxmlStore.js';
import { useSwsValidatorStore } from '../../store/useSwsValidatorStore.js';
import { shadow, swsSeverityToneByLevel } from '../../styles/classes.js';

interface Props {
  readonly locale: Locale;
}

export function SwsValidationPanel({ locale }: Props): JSX.Element {
  const enabled = useSwsValidatorStore((s) => s.enabled);
  const panelOpen = useSwsValidatorStore((s) => s.panelOpen);
  const togglePanel = useSwsValidatorStore((s) => s.togglePanel);
  const running = useSwsValidatorStore((s) => s.running);
  const results = useSwsValidatorStore((s) => s.results);
  const severityFilter = useSwsValidatorStore((s) => s.severityFilter);
  const setSeverityFilter = useSwsValidatorStore((s) => s.setSeverityFilter);
  const focusedErrorIndex = useSwsValidatorStore((s) => s.focusedErrorIndex);
  const select = useArxmlStore((s) => s.select);
  const tour = useArxmlStore((s) => s.tour);

  if (!enabled) {
    return (
      <div className="hidden" data-testid="sws-panel-disabled">
        <span className="hidden">{t(locale, 'swsValidator.panel.disabled')}</span>
      </div>
    );
  }

  if (!panelOpen) {
    return (
      <button
        type="button"
        className="fixed bottom-2 right-4 z-[100] cursor-pointer rounded border-0 bg-blue-500 px-3 py-1 text-xs text-white"
        onClick={togglePanel}
        data-testid="sws-panel-toggle-open"
        aria-label={t(locale, 'swsValidator.panel.toggleAria')}
      >
        {t(locale, 'swsValidator.panel.title')}
      </button>
    );
  }

  const errorCount = results.filter((r) => r.severity === 'error').length;
  const warningCount = results.filter((r) => r.severity === 'warning').length;
  const visible = results.filter((r) => {
    if (severityFilter === 'all') return true;
    return r.severity === severityFilter;
  });
  const focused = visible[focusedErrorIndex];

  return (
    <aside
      className={`fixed bottom-0 left-0 right-0 z-[100] flex max-h-[40vh] flex-col border-t border-slate-300 bg-white font-[inherit] ${shadow.up}`}
      data-testid="sws-panel"
      role="region"
      aria-label={t(locale, 'swsValidator.panel.title')}
    >
      <header className="flex items-center gap-3 border-b border-slate-200 px-4 py-2 [&_h3]:m-0 [&_h3]:text-[13px] [&_h3]:font-semibold">
        <h3>{t(locale, 'swsValidator.panel.title')}</h3>
        <div className="flex flex-1 gap-1.5">
          {errorCount > 0 && (
            <span
              className="inline-block rounded-[3px] bg-red-100 px-2 py-0.5 text-[11px] font-medium text-red-700"
              data-testid="sws-badge-error"
            >
              {t(locale, 'swsValidator.panel.errorBadge', { count: errorCount })}
            </span>
          )}
          {warningCount > 0 && (
            <span
              className="inline-block rounded-[3px] bg-amber-100 px-2 py-0.5 text-[11px] font-medium text-amber-700"
              data-testid="sws-badge-warning"
            >
              {t(locale, 'swsValidator.panel.warningBadge', { count: warningCount })}
            </span>
          )}
          {running && (
            <span className="text-[11px] text-slate-500">
              {t(locale, 'swsValidator.panel.running')}
            </span>
          )}
          {tour?.kind === 'running' && (
            <span className="text-[11px] italic text-slate-500" data-testid="sws-panel-paused">
              {t(locale, 'swsValidator.panel.paused')}
            </span>
          )}
        </div>
        <div className="flex gap-1">
          {(['all', 'error', 'warning'] as const).map((f) => (
            <button
              type="button"
              key={f}
              className={`cursor-pointer rounded-[3px] border px-2 py-0.5 text-[11px] ${
                severityFilter === f
                  ? 'border-blue-500 bg-blue-500 text-white'
                  : 'border-slate-300 bg-transparent'
              }`}
              onClick={() => setSeverityFilter(f)}
              data-testid={`sws-filter-${f}`}
            >
              {t(locale, `swsValidator.panel.filter.${f}`)}
            </button>
          ))}
        </div>
        <button
          type="button"
          className="cursor-pointer border-0 bg-transparent px-2 text-lg leading-none text-slate-500"
          onClick={togglePanel}
          data-testid="sws-panel-toggle-close"
          aria-label={t(locale, 'swsValidator.panel.toggleAria')}
        >
          ×
        </button>
      </header>
      <ul className="m-0 flex-1 list-none overflow-y-auto p-0" data-testid="sws-panel-list">
        {visible.length === 0 ? (
          <li className="p-4 text-center text-xs text-slate-500" data-testid="sws-panel-empty">
            {t(locale, 'swsValidator.panel.empty')}
          </li>
        ) : (
          visible.map((r, i) => (
            <li
              key={`${r.ruleId}-${r.path}-${i}`}
              className={`border-b border-slate-100 ${focused === r ? 'bg-blue-50' : ''}`}
              data-testid={`sws-panel-row-${i}`}
            >
              <button
                type="button"
                onClick={() => select(r.path)}
                className="flex w-full cursor-pointer items-center gap-3 border-0 bg-transparent px-4 py-1.5 text-left font-[inherit] text-[11px]"
              >
                <span
                  className={`min-w-[40px] rounded-[3px] px-1.5 py-0.5 text-center text-[10px] font-medium ${swsSeverityToneByLevel[r.severity]}`}
                >
                  {t(locale, `swsValidator.panel.severity.${r.severity}`)}
                </span>
                <code className="min-w-[180px] font-mono text-[10px] text-slate-500">
                  {r.ruleId}
                </code>
                <code className="max-w-[240px] flex-none overflow-hidden text-ellipsis whitespace-nowrap font-mono text-[10px] text-slate-600">
                  {r.path}
                </code>
                <span className="flex-1 text-[11px] text-slate-900">
                  {t(
                    locale,
                    r.messageKey as Parameters<typeof t>[1],
                    r.messageVars as
                      | Readonly<Record<string, string | number | boolean>>
                      | undefined,
                  )}
                </span>
              </button>
            </li>
          ))
        )}
      </ul>
    </aside>
  );
}
