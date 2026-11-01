// StencilWizard > FamilyPicker (Task 6).
//
// Plain <select> bound to `value` / `onChange` so the parent owns the
// state. The 4 options are the AUTOSAR module families the wizard
// can generate: com / comm / pdur / ecuc. Labels come from the i18n
// bundle (`stencil.family.*`); default option order matches the
// builder dispatcher in `src/main/stencil/builder.ts`.
//
// UI v3 补漏 —— 原先 `className="stencil-family"` 是全仓从未定义过的裸类名，
// 这个 select 落到浏览器 UA 默认外观（Windows 下是方角灰边）。
// 现改用 `classes.ts` 的 `field`（垂直字段壳）+ `input`（含 focusRing）。

import type { Locale } from '@shared/i18n/index.js';
import { t } from '@shared/i18n/index.js';

import type { StencilFamily } from '../../../main/stencil/types.js';
import { field, input } from '../../styles/classes.js';

interface FamilyPickerProps {
  readonly value: StencilFamily;
  readonly onChange: (value: StencilFamily) => void;
  readonly locale: Locale;
}

const FAMILIES: readonly StencilFamily[] = ['com', 'comm', 'pdur', 'ecuc'];

export function FamilyPicker({ value, onChange, locale }: FamilyPickerProps): JSX.Element {
  return (
    <div className={field}>
      {/* 这里不能复用 `stencil.title` —— 那是对话框标题，两处同句会让
          「模块族」字段看起来像第二个标题。 */}
      <span>{t(locale, 'stencil.family.label')}</span>
      <select
        className={input}
        data-testid="stencil-family"
        aria-label={t(locale, 'stencil.family.label')}
        value={value}
        onChange={(e) => onChange(e.target.value as StencilFamily)}
      >
        {FAMILIES.map((family) => (
          <option key={family} value={family}>
            {t(locale, `stencil.family.${family}` as const)}
          </option>
        ))}
      </select>
    </div>
  );
}
