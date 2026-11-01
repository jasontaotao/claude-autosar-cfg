// StencilWizard > GateToggle (Task 6).
//
// Native checkbox bound to `checked` / `onChange`. The parent owns the
// state. The label comes from the i18n bundle
// (`stencil.gate.label`). The actual gate logic lives in the IPC
// handler — Task 8 wires `invokeSwsValidatorRun`; this component is
// purely presentational.
//
// UI v3 补漏 —— 原先 `stencil-gate` 是裸类名（全仓从未定义），
// checkbox 与文字没有间距。现用 `stencilOption` 复用 ModeToggle 的行布局。

import type { Locale } from '@shared/i18n/index.js';
import { t } from '@shared/i18n/index.js';

import { checkbox, stencilOption } from '../../styles/classes.js';

interface GateToggleProps {
  readonly checked: boolean;
  readonly onChange: (checked: boolean) => void;
  readonly locale: Locale;
}

export function GateToggle({ checked, onChange, locale }: GateToggleProps): JSX.Element {
  return (
    <label className={stencilOption}>
      <input
        type="checkbox"
        className={checkbox}
        data-testid="stencil-gate"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
      />
      <span>{t(locale, 'stencil.gate.label')}</span>
    </label>
  );
}
