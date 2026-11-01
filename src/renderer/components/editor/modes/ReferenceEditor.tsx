// renderer/components/editor/modes/ReferenceEditor.tsx
// Reference path input with a DEST badge.
// F2 keeps the editor as a plain text input — autocomplete against the
// package index is a later-sprint feature.

import type { ParamValue } from '@core/arxml/types';

import { useArxmlStore } from '../../../store/useArxmlStore';
import { editorInputMono } from '../../../styles/classes.js';
import { typeBadgeClass } from '../modes.js';

interface Props {
  readonly paramKey: string;
  readonly value: ParamValue;
  readonly containerPath: string;
}

export function ReferenceEditor({ paramKey, value, containerPath }: Props): JSX.Element {
  const updateParam = useArxmlStore((s) => s.updateParam);
  if (value.type !== 'reference') return <span className="text-red-500">type mismatch</span>;

  return (
    <div className="flex items-center gap-2">
      <input
        type="text"
        value={value.value}
        aria-label={`${paramKey} reference path`}
        placeholder="/AR-PACKAGE/Module/Container/Target"
        className={`${editorInputMono} flex-1`}
        onChange={(e) =>
          updateParam(containerPath, paramKey, {
            type: 'reference',
            value: e.target.value,
            // Sprint 10 #3 — preserve the ECUC DEST attribute
            // (CONTAINER-VALUE / REFERENCE-DEF / FOREIGN-REFERENCE-DEF)
            // across edits. Pre-fix, the spread was missing `dest`, so
            // the first user edit dropped the attribute, disabling
            // checkRefDests (Sprint 9 #2) for that site and corrupting
            // round-tripped ARXML.
            ...(value.dest !== undefined ? { dest: value.dest } : {}),
          })
        }
      />
      {/* 尺寸与配色复用类型徽标：`typeBadgeClass('reference')` 就是
          `bg-purple-600 text-white`，与类型列里的 reference 徽标逐色相同。
          原先这里内联写死同一组色值 —— 改一处漏一处的风险，直接引用。 */}
      <span className={`shrink-0 rounded px-1.5 py-0.5 text-xs ${typeBadgeClass('reference')}`}>
        REF
      </span>
    </div>
  );
}
