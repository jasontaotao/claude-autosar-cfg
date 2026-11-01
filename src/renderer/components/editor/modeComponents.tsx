// renderer/components/editor/modeComponents.tsx
// Runtime ParamEditMode -> component map, extracted from ParamEditor.tsx so
// both the single-instance ParamEditor and the CollectionTableView can
// render per-param cells without a circular import (ParamEditor routes
// `collection:` paths to CollectionTableView; CollectionTableView reuses
// these editors).
//
// The framework-free *string* table lives in modes.ts; this module is the
// React-side counterpart and the only place the mode editors are wired to
// their components.

import type { ParamValue } from '@core/arxml/types';

import { BooleanEditor } from './modes/BooleanEditor';
import { EnumEditor } from './modes/EnumEditor';
import { FloatEditor } from './modes/FloatEditor';
import { IntegerEditor } from './modes/IntegerEditor';
import { MultilineEditor } from './modes/MultilineEditor';
import { ReferenceEditor } from './modes/ReferenceEditor';
import { StringEditor } from './modes/StringEditor';

export interface ModeProps {
  readonly paramKey: string;
  readonly value: ParamValue;
  readonly containerPath: string;
}

/**
 * Map ParamEditMode -> component. Consumers import each sub-editor
 * indirectly through this map to avoid runtime indirection (RSC / SSR
 * friendly) and to keep `modes.ts` framework-free.
 */
export const MODE_COMPONENT_MAP: Record<
  'string' | 'integer' | 'float' | 'boolean' | 'enum' | 'reference' | 'multiline',
  React.ComponentType<ModeProps>
> = {
  string: StringEditor,
  integer: IntegerEditor,
  float: FloatEditor,
  boolean: BooleanEditor,
  enum: EnumEditor,
  reference: ReferenceEditor,
  multiline: MultilineEditor,
};

// `typeBadgeClass` 不在这里定义，也不在这里 re-export —— 它住在 framework-free
// 的 `modes.ts`。原因：`ReferenceEditor` 要用它渲染 REF 徽标，定义在本模块会
// 形成 `modeComponents → ReferenceEditor → modeComponents` 的环。
// 消费者（ParamEditor / CollectionTableView / ReferenceEditor）一律直接从
// `./modes.js` 引入，别从这里转手。
