// ScriptLibrary — Sprint 14 #1 Phase C (T13) — left column of the
// ScriptPanel.
//
// Renders the project's scripts as a sortable, kind-filterable list.
// Click a row to select; the parent (ScriptPanel) owns selection
// state through the store. The "+" / "×" buttons drive the parent's
// new-script + delete-script flows.

import { useMemo, useState } from 'react';

import { t } from '@shared/i18n/index.js';
import type { ScriptKind, ScriptSummary } from '@shared/script/types';

import {
  borderSubtle,
  btn,
  btnPrimary,
  rowSelected,
  sectionTitle,
  textMuted,
  textPrimary,
  textSecondary,
} from '../../styles/classes.js';

import { ScriptKindBadge } from './ScriptKindBadge';

export interface ScriptLibraryProps {
  readonly scripts: readonly ScriptSummary[];
  readonly selectedId: string | null;
  readonly locale: 'zh-CN' | 'en';
  readonly busy: boolean;
  /**
   * Bug #2 code-review MEDIUM — onboarding flicker. The store starts
   * with `scripts: []` and `initialized: false`. Before the first
   * `loadScripts()` IPC reply, an existing-script user would see
   * the onboarding banner for 1-2 frames. The parent (ScriptPanel)
   * passes `initialized` here so the library can distinguish
   * "loading" from "no scripts at all".
   */
  readonly initialized: boolean;
  readonly onSelect: (id: string) => void;
  readonly onNew: () => void;
  readonly onDelete: (id: string) => void;
}

type KindFilter = ScriptKind | 'all';

const KIND_FILTERS: readonly KindFilter[] = [
  'all',
  'validator',
  'transformer',
  'report',
  'free',
] as const;

export function ScriptLibrary({
  scripts,
  selectedId,
  locale,
  busy,
  initialized,
  onSelect,
  onNew,
  onDelete,
}: ScriptLibraryProps): JSX.Element {
  const [filter, setFilter] = useState<KindFilter>('all');

  const filtered = useMemo(() => {
    const list = filter === 'all' ? scripts.slice() : scripts.filter((s) => s.kind === filter);
    list.sort((a, b) => a.name.localeCompare(b.name, locale === 'zh-CN' ? 'zh-Hans' : 'en'));
    return list;
  }, [filter, scripts, locale]);

  return (
    <section
      className={`min-w-0 overflow-auto border-r ${borderSubtle}`}
      aria-label={t(locale, 'script.lib.title')}
      data-testid="script-library"
    >
      <header className={`flex items-center justify-between border-b px-3.5 py-3 ${borderSubtle}`}>
        <h3 className={sectionTitle}>{t(locale, 'script.lib.title')}</h3>
        <button
          type="button"
          className={`${btn} cursor-pointer`}
          onClick={onNew}
          disabled={busy}
          data-testid="script-btn-new"
          aria-label={t(locale, 'script.lib.new')}
        >
          {t(locale, 'script.lib.new')}
        </button>
      </header>
      <div
        className={`flex flex-wrap gap-1.5 border-b px-3.5 py-2.5 ${borderSubtle}`}
        role="tablist"
        aria-label="filter by kind"
      >
        {KIND_FILTERS.map((k) => (
          <button
            key={k}
            type="button"
            role="tab"
            aria-selected={filter === k}
            className={`inline-flex h-7 shrink-0 cursor-pointer items-center rounded-full border px-2.5 text-[11px] font-medium transition-colors ${
              filter === k
                ? 'border-transparent bg-blue-600 text-white'
                : `${borderSubtle} ${textSecondary} hover:bg-slate-100`
            }`}
            onClick={() => setFilter(k)}
            data-testid={`script-filter-${k}`}
          >
            {k === 'all' ? 'all' : k}
          </button>
        ))}
      </div>
      {filtered.length === 0 ? (
        // 3-state matrix (Bug #2 code-review MEDIUM fix):
        //   1. `!initialized` — first load still in flight. Show a
        //      neutral "—" placeholder so existing-script users do
        //      NOT see "Create your first script" for 1-2 frames.
        //   2. `initialized && scripts.length === 0` — first-run
        //      onboarding banner.
        //   3. `initialized && scripts.length > 0 && filtered empty`
        //      — the kind filter is hiding everything. Old hint.
        !initialized ? (
          <p className={`px-3.5 py-4 text-[13px] italic ${textMuted}`}>—</p>
        ) : scripts.length === 0 ? (
          <ScriptOnboarding locale={locale} onCta={onNew} disabled={busy} />
        ) : (
          <p className={`px-3.5 py-4 text-[13px] ${textMuted}`}>{t(locale, 'script.lib.empty')}</p>
        )
      ) : (
        <ul className="m-0 list-none py-1.5" role="listbox" data-testid="script-library-list">
          {filtered.map((s) => (
            <li
              key={s.id}
              className={`flex items-center border-l-[3px] transition-colors ${
                selectedId === s.id ? rowSelected : 'border-transparent hover:bg-slate-50'
              }`}
              data-testid={`script-row-${s.id}`}
            >
              <button
                type="button"
                className="flex min-w-0 flex-1 cursor-pointer items-center gap-2.5 px-3.5 py-2.5 text-left"
                onClick={() => onSelect(s.id)}
                data-testid={`script-select-${s.id}`}
                aria-pressed={selectedId === s.id}
              >
                <ScriptKindBadge kind={s.kind} locale={locale} />
                <span className={`min-w-0 flex-1 truncate text-[13px] font-medium ${textPrimary}`}>
                  {s.name}
                </span>
              </button>
              <button
                type="button"
                className="inline-flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-md text-base leading-none text-slate-500 transition-colors hover:bg-slate-100 hover:text-red-600 disabled:cursor-not-allowed disabled:opacity-40"
                onClick={() => onDelete(s.id)}
                disabled={busy}
                title={t(locale, 'script.lib.delete')}
                aria-label={`${t(locale, 'script.lib.delete')} ${s.name}`}
                data-testid={`script-delete-${s.id}`}
              >
                ×
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

// ScriptOnboarding — v1.21.0 Bug #2 first-run onboarding.
//
// Sub-component, NOT exported (internal-only). Shown by ScriptLibrary
// when scripts.length === 0 so a brand-new user sees what scripts
// are for, what the four kinds do, and how to start. Co-located in
// this file because:
//   1. The only caller is the empty-state branch two screens up.
//   2. The 4-kind cheat sheet reuses <ScriptKindBadge /> for visual
//      consistency with the regular row badges, so the colour cue
//      ("ah, the validator I want is the blue one") survives the
//      first-run → ongoing transition.
//
// Co-located, not a separate file, because it's a few dozen lines of
// presentational JSX with no logic worth isolating. Extracting it
// would add a directory hop without changing any boundary.

interface ScriptOnboardingProps {
  readonly locale: 'zh-CN' | 'en';
  readonly onCta: () => void;
  readonly disabled: boolean;
}

interface OnboardingKindRow {
  readonly kind: ScriptKind;
  readonly hintKey: `script.onboarding.kind${Capitalize<ScriptKind>}Hint`;
}

const ONBOARDING_KINDS: readonly OnboardingKindRow[] = [
  { kind: 'validator', hintKey: 'script.onboarding.kindValidatorHint' },
  { kind: 'transformer', hintKey: 'script.onboarding.kindTransformerHint' },
  { kind: 'report', hintKey: 'script.onboarding.kindReportHint' },
  { kind: 'free', hintKey: 'script.onboarding.kindFreeHint' },
];

function ScriptOnboarding({ locale, onCta, disabled }: ScriptOnboardingProps): JSX.Element {
  return (
    <div
      className={`flex flex-col gap-3.5 border-t px-4 py-5 ${borderSubtle}`}
      data-testid="script-onboarding"
    >
      <h4 className={`text-[15px] font-semibold tracking-[0.01em] ${textPrimary}`}>
        {t(locale, 'script.onboarding.title')}
      </h4>
      <p className={`text-xs leading-relaxed ${textSecondary}`}>
        {t(locale, 'script.onboarding.description')}
      </p>
      <ul className="m-0 flex list-none flex-col gap-2 p-0">
        {ONBOARDING_KINDS.map(({ kind, hintKey }) => (
          <li
            key={kind}
            className="flex items-center gap-2.5 rounded-md border-l-2 border-transparent bg-slate-50 px-2 py-1.5 transition-colors hover:border-slate-300"
            data-testid={`script-onboarding-kind-${kind}`}
          >
            <ScriptKindBadge kind={kind} locale={locale} />
            <span className={`min-w-0 flex-1 text-xs ${textSecondary}`}>{t(locale, hintKey)}</span>
          </li>
        ))}
      </ul>
      <button
        type="button"
        className={`${btnPrimary} cursor-pointer`}
        onClick={onCta}
        disabled={disabled}
        data-testid="script-onboarding-cta"
      >
        {t(locale, 'script.onboarding.cta')}
      </button>
    </div>
  );
}
