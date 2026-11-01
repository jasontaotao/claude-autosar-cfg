// StencilWizard > ModeToggle (Task 6).
//
// Native radio group — 2 options (free / with-bswmd). The parent owns
// the state. Mirrors the inline `<input type="radio">` pattern used in
// `DiffTable.tsx` so we don't pull in a radio-group library.
//
// UI v3 补漏 —— 原先 `stencil-mode` / `stencil-mode-option` 两个裸类名
// 全仓从未定义，两个 radio 挤在一起、没有分组间距。现用 `field` 作为
// 垂直壳 + `stencilOption` 作为单行选项。

import type { Locale } from '@shared/i18n/index.js';
import { t } from '@shared/i18n/index.js';

import type { StencilMode } from '../../../main/stencil/types.js';
import { checkbox, field, stencilOption } from '../../styles/classes.js';

interface ModeToggleProps {
  readonly value: StencilMode;
  readonly onChange: (value: StencilMode) => void;
  readonly locale: Locale;
}

export function ModeToggle({ value, onChange, locale }: ModeToggleProps): JSX.Element {
  return (
    <div className={field} role="radiogroup" aria-label={t(locale, 'stencil.mode.free')}>
      <label className={stencilOption}>
        <input
          type="radio"
          name="stencil-mode"
          value="free"
          className={checkbox}
          data-testid="stencil-mode-free"
          checked={value === 'free'}
          onChange={() => onChange('free')}
        />
        <span>{t(locale, 'stencil.mode.free')}</span>
      </label>
      <label className={stencilOption}>
        <input
          type="radio"
          name="stencil-mode"
          value="with-bswmd"
          className={checkbox}
          data-testid="stencil-mode-withBswmd"
          checked={value === 'with-bswmd'}
          onChange={() => onChange('with-bswmd')}
        />
        <span>{t(locale, 'stencil.mode.withBswmd')}</span>
      </label>
    </div>
  );
}
