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

  it('4 个按钮常量在禁用时使用 not-allowed 光标（旧 CSS :disabled 行为）', () => {
    expect(C.btn).toContain('disabled:cursor-not-allowed');
    expect(C.btnPrimary).toContain('disabled:cursor-not-allowed');
    expect(C.btnGhost).toContain('disabled:cursor-not-allowed');
    expect(C.btnDanger).toContain('disabled:cursor-not-allowed');
  });

  it('treeRowFocusRing / treeSelfFocusRing 存在且聚焦形态正确', () => {
    // dark: 由本文件第 1 条通用断言自动覆盖，这里只校验两种聚焦形态。
    expect(typeof C.treeRowFocusRing).toBe('string');
    expect(typeof C.treeSelfFocusRing).toBe('string');
    // group 形态：焦点在外层 treeitem，环画在内层 row 上。
    expect(C.treeRowFocusRing).toContain('group-focus-visible/treeitem:ring-1');
    expect(C.treeRowFocusRing).toContain('group-focus-visible/treeitem:ring-inset');
    expect(C.treeRowFocusRing).toContain('group-focus-visible/treeitem:ring-blue-500');
    // 自身聚焦形态：CollectionHeader 根即行，不能再套 group 前缀。
    expect(C.treeSelfFocusRing).toContain('focus-visible:ring-1');
    expect(C.treeSelfFocusRing).toContain('focus-visible:ring-inset');
    expect(C.treeSelfFocusRing).not.toContain('group-focus-visible');
  });

  it('modalOverlay 的裸 z-[9999] 与 zIndex.newProject 保持一致', () => {
    // `modalOverlay` 定义在 `zIndex` 之前，`const` 有 TDZ，无法直接引用 ——
    // 所以值只能手抄一份。这条断言是防「改了一处忘了另一处」的锁。
    const overlayZ = C.modalOverlay.match(/z-\[(\d+)\]/)?.[1];
    const newProjectZ = C.zIndex.newProject.match(/z-\[(\d+)\]/)?.[1];
    expect(overlayZ).toBeDefined();
    expect(newProjectZ).toBeDefined();
    expect(overlayZ).toBe(newProjectZ);
  });

  it('五个按钮常量都带焦点环', () => {
    // 最终审查发现这五个原先都没有 focusRing，退回浏览器 UA 默认焦点框。
    for (const [name, value] of [
      ['btn', C.btn],
      ['btnPrimary', C.btnPrimary],
      ['btnGhost', C.btnGhost],
      ['btnDanger', C.btnDanger],
      ['btnIcon', C.btnIcon],
      ['input', C.input],
      ['menuItem', C.menuItem],
    ] as const) {
      expect(value, `${name} 缺 focusRing`).toContain('focus-visible:ring-2');
    }
  });
});
