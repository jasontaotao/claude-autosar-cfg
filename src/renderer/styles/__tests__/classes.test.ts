import { describe, expect, it } from 'vitest';

import * as C from '../classes.js';

describe('classes.ts — 单主题与门禁约束', () => {
  it('任何常量都不含 dark: 变体（D2 单主题决策）', () => {
    for (const [name, value] of Object.entries(C)) {
      if (typeof value === 'string') {
        expect(value, name).not.toMatch(/\bdark:/);
      } else if (value !== null && typeof value === 'object') {
        for (const [k, v] of Object.entries(value)) {
          if (typeof v === 'string') expect(v, `${name}.${k}`).not.toMatch(/\bdark:/);
        }
      }
    }
  });

  it('alpha 一律用任意值语法，禁止 /12 /6 这类不存在的刻度', () => {
    const flat: Array<[string, string]> = [];
    for (const [name, value] of Object.entries(C)) {
      if (typeof value === 'string') flat.push([name, value]);
      else if (value !== null && typeof value === 'object') {
        for (const [k, v] of Object.entries(value)) {
          if (typeof v === 'string') flat.push([`${name}.${k}`, v]);
        }
      }
    }
    for (const [name, value] of flat) {
      // 只允许 /5 /10 /15 ... /100 这些真实刻度，其余 alpha 必须写成 /[0.xx]
      const badAlpha = value.match(/\/(\d+)/g)?.filter((m) => {
        const n = Number(m.slice(1));
        return n !== 0 && n % 5 !== 0;
      });
      expect(badAlpha ?? [], name).toEqual([]);
    }
  });

  it('rowSelected 保留现有选中态语义：底 + 左边条 + 字重', () => {
    expect(C.rowSelected).toContain('font-medium');
    expect(C.rowSelected).toContain('border-l-');
  });

  it('focusRing 与 focusOutline 都存在（overflow:hidden 裁剪的两种解法）', () => {
    expect(typeof C.focusRing).toBe('string');
    expect(typeof C.focusOutline).toBe('string');
    expect(C.focusOutline).toContain('outline');
  });
});
