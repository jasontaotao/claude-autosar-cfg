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

  // UI v3 补漏 —— 这 3 个常量原先的消费组件各自裸写内联类名，其中 5 个 mode
  // editor 完全没有焦点环（同一张表里 enum 列蓝环、integer 列系统黑框）。
  // `stencilOption` 不在此列：它是选项**行**（label），焦点落在内层 input 上。
  it('补漏的 3 个控件常量都带焦点环', () => {
    for (const [name, value] of [
      ['editorInput', C.editorInput],
      ['editorInputMono', C.editorInputMono],
      ['checkbox', C.checkbox],
    ] as const) {
      // 必须钉住**画出环**（ring-2 / outline-2），不能只匹配 `outline` ——
      // `focus-visible:outline-none` 同样匹配 `/outline/`，那正是「去掉环」。
      expect(value, `${name} 缺焦点环`).toMatch(/focus-visible:(ring-2|outline-2)/);
    }
  });

  it('editorInput 与 editorInputMono 字号不冲突（拆开就是因为无 tailwind-merge）', () => {
    expect(C.editorInput).toContain('text-sm');
    expect(C.editorInput).not.toContain('text-xs');
    expect(C.editorInputMono).toContain('text-xs');
    expect(C.editorInputMono).not.toContain('text-sm');
  });

  it('补漏的常量表不再残留已删 CSS 的裸类名', () => {
    // 这些是「全仓历史从未定义过」的类名，留着等于样式裸奔。
    const banned = ['stencil-', 'tour-bubble', 'tour-overlay', 'tour-spotlight'];
    let topLevel = 0;
    let nested = 0;
    const flat: Array<[string, string]> = [];
    for (const [name, value] of Object.entries(C)) {
      if (typeof value === 'string') {
        topLevel += 1;
        flat.push([name, value]);
      } else if (value !== null && typeof value === 'object') {
        for (const [k, v] of Object.entries(value)) {
          if (typeof v === 'string') {
            nested += 1;
            flat.push([`${name}.${k}`, v]);
          }
        }
      }
    }
    // 空集守卫，**分两段**：只断言 total 会漏掉「嵌套分支被删」——
    // 那时顶层仍有 67 个、total 仍过阈值，而 Record 里的值（裸类名最可能
    // 的藏身处）全部不被检查。本仓在 p1-single-theme.test.ts 栽过空集假绿。
    expect(topLevel, '顶层字符串常量太少').toBeGreaterThanOrEqual(60);
    expect(nested, '变体 Record 的值太少（嵌套分支可能已退化）').toBeGreaterThanOrEqual(90);
    expect(flat.length, '摊平结果与两段之和不符').toBe(topLevel + nested);

    for (const [name, value] of flat) {
      for (const b of banned) expect(value, `${name} 含裸类名 ${b}`).not.toContain(b);
    }
  });
});
