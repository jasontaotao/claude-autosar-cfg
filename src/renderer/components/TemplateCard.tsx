// TemplateCard — Sprint 13+ Stage 3.3 Task 2.
//
// A single presentational card for the New Project dialog's template
// picker. The card is *stateless* — it only renders a row from the
// IPC `templates:list` response plus a `selected` flag and an
// `onSelect(id)` callback. State management (fetching, selection
// lifting) lives in `TemplateCardRow`.
//
// Visual states (driven by CSS classes):
//   - default (available + unselected): subtle border, hoverable
//   - selected: accent border + tinted background
//   - disabled (coming soon): dimmed + not-allowed cursor; click
//     and Enter/Space are swallowed at the handler level
//
// Accessibility: a `role="button"` element with `aria-disabled` and
// `aria-pressed` so screen readers announce the selection / disabled
// state. The card is focusable (it's a real `<button>`) so keyboard
// users can Tab into it after the name input.

import type { Locale } from '@shared/i18n/index.js';
import { t } from '@shared/i18n/index.js';

import { useArxmlStore } from '../store/useArxmlStore.js';
import {
  borderStrong,
  focusOutline,
  textMuted,
  textPrimary,
  textSecondary,
} from '../styles/classes.js';

import {
  getTemplateDescription,
  getTemplateDisplayName,
  isTemplateAvailable,
  type TemplateRow,
} from './templates.js';

interface TemplateCardProps {
  readonly template: TemplateRow;
  readonly selected: boolean;
  readonly onSelect: (templateId: string) => void;
}

export function TemplateCard({ template, selected, onSelect }: TemplateCardProps): JSX.Element {
  const locale: Locale = useArxmlStore((s) => s.locale);
  const available = isTemplateAvailable(template);
  const displayName = getTemplateDisplayName(locale, template);
  const description = getTemplateDescription(locale, template);

  const className = [
    'relative flex min-h-24 appearance-none flex-col gap-1.5 rounded-lg border p-3 text-left transition-colors',
    focusOutline,
    selected ? 'border-blue-500 bg-blue-500/[0.12]' : borderStrong,
    selected ? '' : 'bg-white',
    available && !selected ? 'hover:bg-slate-100' : '',
    available ? 'cursor-pointer' : 'cursor-not-allowed opacity-50',
  ].join(' ');

  const handleClick = (): void => {
    if (!available) return;
    onSelect(template.id);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>): void => {
    if (!available) return;
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      onSelect(template.id);
    }
  };

  return (
    <button
      type="button"
      className={className}
      data-testid={`tpl-card-${template.id}`}
      aria-disabled={!available}
      aria-pressed={selected}
      onClick={handleClick}
      onKeyDown={handleKeyDown}
    >
      {!available ? (
        <span
          className="pointer-events-none absolute right-2 top-2 rounded border border-amber-200 bg-amber-50 px-1.5 py-0.5 text-[9px] font-medium tracking-wide text-amber-800"
          data-testid={`tpl-card-${template.id}-soon`}
        >
          {t(locale, 'template.comingSoon')}
        </span>
      ) : null}
      {/* UI v3 Task 21（R-62c）— `pr-14` 只在有 Coming Soon 徽标时才加：
          原先无条件预留右侧空间，让没有徽标的 "Empty Project" 卡片标题
          被压成两行、描述挤在窄列里（surface-03 实测）。 */}
      <span
        className={`text-[13px] font-semibold ${available ? '' : 'pr-14'} ${textPrimary}`}
        data-testid={`tpl-card-${template.id}-name`}
      >
        {displayName}
      </span>
      <span
        className={`text-[11px] leading-snug ${textSecondary}`}
        data-testid={`tpl-card-${template.id}-desc`}
      >
        {description}
      </span>
      <span
        className={`mt-auto inline-flex items-center gap-1 text-[10px] ${textMuted}`}
        data-testid={`tpl-card-${template.id}-badge`}
      >
        📁 {template.fileCount} {template.fileCount === 1 ? 'file' : 'files'}
      </span>
    </button>
  );
}
