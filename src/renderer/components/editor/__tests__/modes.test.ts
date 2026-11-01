import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

import { describe, it, expect } from 'vitest';

import { selectParamMode, typeBadgeClass } from '../modes.js';

describe('selectParamMode', () => {
  it('returns "string" for plain string param', () => {
    const v = { type: 'string', value: 'hello' } as const;
    expect(selectParamMode(v, 'Name')).toBe('string');
  });

  it('returns "multiline" for string param whose key contains "Comment"', () => {
    const v = { type: 'string', value: 'note' } as const;
    expect(selectParamMode(v, 'Comment')).toBe('multiline');
    expect(selectParamMode(v, 'PreComment')).toBe('multiline');
    expect(selectParamMode(v, 'UserComment')).toBe('multiline');
  });

  it('returns "multiline" for string param whose key starts with "Description"', () => {
    const v = { type: 'string', value: 'long text' } as const;
    expect(selectParamMode(v, 'Description')).toBe('multiline');
    expect(selectParamMode(v, 'Description_2')).toBe('multiline');
  });

  it('returns "integer" for integer param', () => {
    const v = { type: 'integer', value: 42 } as const;
    expect(selectParamMode(v, 'Count')).toBe('integer');
  });

  it('returns "float" for float param', () => {
    const v = { type: 'float', value: 3.14 } as const;
    expect(selectParamMode(v, 'Ratio')).toBe('float');
  });

  it('returns "boolean" for boolean param', () => {
    const v = { type: 'boolean', value: true } as const;
    expect(selectParamMode(v, 'Enabled')).toBe('boolean');
  });

  it('returns "enum" for enum param', () => {
    const v = { type: 'enum', value: 'STD_ON' } as const;
    expect(selectParamMode(v, 'Mode')).toBe('enum');
  });

  it('returns "reference" for reference param', () => {
    const v = { type: 'reference', value: '/EAS/Sig' } as const;
    expect(selectParamMode(v, 'SignalRef')).toBe('reference');
  });
});

describe('typeBadgeClass', () => {
  it('每种类型都有实心底配色（无 undefined）', () => {
    const types = ['integer', 'float', 'boolean', 'enum', 'reference', 'string'] as const;
    for (const t of types) {
      expect(typeBadgeClass(t), t).toMatch(/bg-\S+ text-white/);
    }
  });

  it('reference 与 REF 徽标同色（ReferenceEditor 复用的就是它）', () => {
    // ReferenceEditor 的 REF 徽标直接调 typeBadgeClass('reference')，
    // 两处必须逐色相同 —— 内联写死过一版，改一处漏一处。
    expect(typeBadgeClass('reference')).toBe('bg-purple-600 text-white');
  });

  it('modes.ts 保持 framework-free（无运行时 import），否则会与 ReferenceEditor 成环', () => {
    // 依赖链风险：modeComponents → ReferenceEditor → modeComponents。
    // 把 typeBadgeClass 放在 modes.ts 就是为了断环；如果以后有人给
    // modes.ts 加运行时 import（比如 import React 或 import 某个组件），
    // 环会重新出现。这条钉住「只有 type-only import」。
    const src = readFileSync(fileURLToPath(new URL('../modes.ts', import.meta.url)), 'utf8');
    const runtimeImports = src
      .split('\n')
      .filter((line) => /^import\s/.test(line.trim()) && !/^import\s+type\s/.test(line.trim()));
    expect(runtimeImports, 'modes.ts 出现了运行时 import').toEqual([]);
  });
});
