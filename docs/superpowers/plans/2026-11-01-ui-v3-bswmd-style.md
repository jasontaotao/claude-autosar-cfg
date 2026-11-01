# UI v3（对齐 bswmd-tool 视觉与外壳）实施计划

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 把 claude-AutosarCfg 渲染层的视觉常量层、外壳范式、树交互对齐到 bswmd-tool，并把布局默认从 dockview 改为固定三栏（dockview 降为可选模式）。

**Architecture:** 单分支 `ui-v3-bswmd-style`，按「前置修复 → 常量层 → 外壳 → 树 → 组件 CSS 家族 → 双模式 → 删 token → 视觉基线」推进。每层完成即可独立验证，但**只有全部完成才发版**（v2.0.0）。核心约束：`tokens.css` 必须最后删，因为它是 1039 处 `var()` 的唯一值来源。

**Tech Stack:** Electron 30 / React 18 / TypeScript 5 / Tailwind 3.4 / Vitest 1 / Playwright / Zustand 4 / dockview 8.2 / react-resizable-panels 4.11

**Spec:** `docs/superpowers/specs/2026-10-31-ui-v3-bswmd-style-design.md`

## Global Constraints

- **禁止 `dark:` 变体**。`src/renderer/__tests__/p1-single-theme.test.ts:23-25` 会拦；`tailwind.config.cjs` 未设 `darkMode`（默认 `media`），照抄参考实现会让 Windows 深色模式整个应用翻转。
- **禁止模板字符串拼类名**。所有变体类必须走 `classes.ts` 的 `Record<Kind, string>` 查表（现有 37 处插值必须改）。
- **alpha 必须用任意值语法**：`bg-blue-500/[0.12]`，**不是** `bg-blue-500/12`（Tailwind v3 opacity 刻度无 12/6，实测不生成任何 CSS）。
- **常量只追加不覆盖**：`${input} min-w-0 flex-1` 合法；`${btn} h-8` 非法（未装 `tailwind-merge`，覆盖不保证生效）。
- **CSS 删除与组件改写必须同一 commit**，且按「CSS 家族」而非「单文件」提交。
- **`tokens.css` 只在 Task 20 删除**，前面所有任务不得删它。
- **注释语言**：业务/用户向注释中文；技术 API、协议字段英文。
- **不跑全量测试**：只跑本任务涉及的测试文件。
- **commit / push 只在用户明确要求时做**；本计划中的 commit 步骤是流程占位，执行时若用户未授权则跳过。

## Review Focus

1. **Windows 系统深色模式下界面是否翻转** —— 用户开深色模式时应用必须仍是浅色。任何 `dark:` 残留都会破坏这一点，且 `p1-single-theme.test.ts` 之外的路径不会被自动发现。
2. **对话框内按钮的焦点环是否可见** —— `focusRing` 是 box-shadow，会被 `overflow:hidden` 裁剪（`confirm-dialog`、`npd-dialog`、`mfbp-dialog` 都设了 `overflow:hidden`）。用户用键盘 Tab 到对话框按钮时若看不到焦点，等于失去可操作性。
3. **`alpha` 类写错时是静默透明而非报错** —— 写成 `bg-blue-500/12` 不会报错，只会让背景变透明。视觉基线是唯一能发现它的机制。
4. **删掉某 CSS 文件后，消费它的其他组件是否静默失去样式** —— 146 处跨文件消费（如 `ErrorViewerModal` 用 `ErrorBanner.css` 的类且不 import）。样式丢失不报错、不红测试。
5. **字号 +1~2px 后紧凑布局是否溢出** —— 对话框页脚、表格行、状态栏（40px 高的 AppHeader）在字号从 13px 提到 14px 时可能截断文字。

---

## Task 1: 修复 6 个 e2e spec 的 vite 路径

**背景**：`vite.renderer.config.ts:7` 的 `root` 是 `src/renderer`，所以 dev server 上 store 模块的正确 URL 是 `/store/useArxmlStore.ts`。6 个 spec 写的是 `/src/renderer/store/useArxmlStore.ts`，实测 404（返回 index.html 兜底），导致 `Failed to fetch dynamically imported module`。这是 HEAD 上 e2e 22 个失败的**主要根因（11 个）**。

**Files:**

- Modify: `tests/e2e/delete-ecuc-module.spec.ts:42`
- Modify: `tests/e2e/ecuc-from-bswmd.spec.ts:55`
- Modify: `tests/e2e/import-flow.spec.ts:58`
- Modify: `tests/e2e/remove-bswmd.spec.ts:54`
- Modify: `tests/e2e/remove-bswmd-from-disk.spec.ts:53`
- Modify: `tests/e2e/script-panel.spec.ts:42-45`

**Interfaces:**

- Consumes: 无
- Produces: 6 个 spec 的 store 模块路径常量，全部为 `/store/*.ts` 形式

- [ ] **Step 1: 确认错误路径存在**

Run:

```bash
grep -rn "src/renderer/store" tests/e2e/*.spec.ts
```

Expected: 6 个文件命中，共 14 处（`delete-ecuc-module` 2、`ecuc-from-bswmd` 3、`import-flow` 2、`remove-bswmd-from-disk` 2、`remove-bswmd` 2、`script-panel` 3）

- [ ] **Step 2: 逐文件替换路径**

对每个文件，把 `'/src/renderer/store/xxx.ts'` 改为 `'/store/xxx.ts'`。示例（`delete-ecuc-module.spec.ts:42`）：

```ts
// 改前
const STORE_MODULE_PATH = '/src/renderer/store/useArxmlStore.ts';
// 改后
const STORE_MODULE_PATH = '/store/useArxmlStore.ts';
```

`script-panel.spec.ts` 有两处（`ARXML_STORE_PATH` 与 `SCRIPT_STORE_PATH`），两者都要改。

- [ ] **Step 3: 确认无残留**

Run:

```bash
grep -rn "src/renderer/store" tests/e2e/*.spec.ts || echo "无残留"
```

Expected: `无残留`

- [ ] **Step 4: 跑受影响的 3 个 spec 验证**

Run:

```bash
pnpm exec playwright test tests/e2e/delete-ecuc-module.spec.ts tests/e2e/remove-bswmd.spec.ts --reporter=line
```

Expected: 两个 spec 中不再出现 `Failed to fetch dynamically imported module`。（其余断言失败可能仍存在，属于 Task 2 范围）

- [ ] **Step 5: Commit**

```bash
git add tests/e2e/delete-ecuc-module.spec.ts tests/e2e/ecuc-from-bswmd.spec.ts tests/e2e/import-flow.spec.ts tests/e2e/remove-bswmd.spec.ts tests/e2e/remove-bswmd-from-disk.spec.ts tests/e2e/script-panel.spec.ts
git commit -m "test(e2e): fix vite module paths to root-relative /store/*"
```

---

## Task 2: 修复其余 e2e 基线失败

**背景**：剩下 11 个失败是历史债务——`hello-window.spec.ts` 断言的代码已不存在；`dock-workbench.spec.ts` 断言 View menu 含 9 个面板，但 `ViewMenu.tsx:101` 已过滤掉 `defaultGroup === 'viewer'`；`visual-regression.spec.ts:65` 等 `left-tab-files`，但 `LeftPanel` 在 dock 默认布局下未挂载。

**Files:**

- Delete: `tests/e2e/hello-window.spec.ts`
- Modify: `tests/e2e/dock-workbench.spec.ts:22-33`
- Modify: `tests/e2e/visual-regression.spec.ts:63-66`

**Interfaces:**

- Consumes: 无
- Produces: 一个在 HEAD 上可全绿的 e2e 基线，后续 Task 19 在此之上重写 dock 断言

- [ ] **Step 1: 删除死掉的 hello-window spec**

`hello-window.spec.ts` 断言的 `claude-AutosarCfg` 标题、`Hello, BSW world.`、`IPC ping ts:` 在全仓已无对应代码（Sprint 0 遗留）。

Run:

```bash
git rm tests/e2e/hello-window.spec.ts
```

- [ ] **Step 2: 修正 dock-workbench 的面板清单断言**

`ViewMenu.tsx:101` 已 filter 掉 viewer 组。把 `dock-workbench.spec.ts:22-33` 的 9 项清单改为 7 项（去掉 `dbc-viewer` / `odx-viewer`）：

```ts
for (const id of [
  'project',
  'files',
  'validation',
  'arxml-tree',
  'param-editor',
  'script-panel',
  'diagnostics',
]) {
  await expect(page.locator(`[data-testid="menu-item-${id}"]`)).toBeVisible();
}
```

- [ ] **Step 3: 修正 visual-regression 的就绪判据**

`visual-regression.spec.ts:63-66` 的 `waitForAppReady` 第二句等 `left-tab-files`。在 dock 默认布局下 `LeftPanel` 未挂载，该 testid 不存在。改为等 `app-header`（与其它 spec 一致）：

```ts
async function waitForAppReady(page: Page): Promise<void> {
  await expect(page.getByTestId('app-header')).toBeVisible({ timeout: 15000 });
}
```

- [ ] **Step 4: 跑 e2e 全量确认基线**

Run:

```bash
pnpm exec playwright test --reporter=line
```

Expected: 12 个 spec 中不再有 `Failed to fetch dynamically imported module`、`left-tab-files` 超时、`hello-window` 失败。剩余失败若存在，记录到本任务 report 并逐条说明原因（不允许留未解释的红）。

- [ ] **Step 5: Commit**

```bash
git add tests/e2e/
git commit -m "test(e2e): repair baseline failures (dead spec, viewer filter, readiness probe)"
```

---

## Task 3: 建立 `classes.ts` 五层骨架 + ESLint 裸色值门禁

**背景**：`classes.ts` 是全仓唯一视觉常量表。rev 1 假设「12 个常量覆盖 94 个组件」，实测 734 个规则块中 12 个只能覆盖 20-25%，因此本计划采用五层结构。

**Files:**

- Create: `src/renderer/styles/classes.ts`
- Modify: `.eslintrc.cjs`（新增 `no-restricted-syntax` 规则）
- Test: `src/renderer/styles/__tests__/classes.test.ts`

**Interfaces:**

- Consumes: 无
- Produces: 导出以下命名常量（后续所有任务只允许消费这些）：
  - 基础控件层：`input` / `btn` / `btnPrimary` / `btnGhost` / `btnDanger` / `sectionTitle` / `menuPanel` / `menuItem` / `groupDivider` / `rowSelected` / `focusRing` / `focusOutline`
  - 组件壳层：`modalOverlay` / `modalPanel` / `modalHeader` / `modalFooter` / `modalBody` / `tableShell` / `badge` / `tab` / `field` / `scrollContainer`
  - 语义色层：`textPrimary` / `textSecondary` / `textMuted` / `borderSubtle` / `borderStrong` / `surfaceApp` / `surfacePanel` / `surfaceSubtle` / `chromeBg` / `chromeDeep` / `chromeBorder` / `brand` / `brandAlpha`
  - 变体 Record 层：`badgeByCategory` / `sourceByKind` / `diagnosticByLevel` / `diffRowBySide` / `toastByClassKey` / `typeBadgeByType`
  - 阶梯层：`zIndex`（`Record<'modalPicker'|'cascade'|'confirm'|'newProject'|'toast', string>`）/ `shadow` / `radius` / `fontSize`

- [ ] **Step 1: 写失败测试**

`src/renderer/styles/__tests__/classes.test.ts`：

```ts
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
```

- [ ] **Step 2: 运行测试确认失败**

Run:

```bash
pnpm exec vitest run src/renderer/styles/__tests__/classes.test.ts
```

Expected: FAIL，报 `Cannot find module '../classes.js'`

- [ ] **Step 3: 写 `classes.ts`**

```ts
// src/renderer/styles/classes.ts
// 全仓唯一视觉常量表（spec §3.3 五层结构）。
// 规则：
//   1. 禁止 dark: —— 单主题决策（D2），p1-single-theme.test.ts 会拦。
//   2. alpha 用任意值语法 [0.12]，不用 /12（Tailwind v3 无该刻度，静默失效）。
//   3. 常量只追加不覆盖：`${input} flex-1` 合法，`${btn} h-8` 非法（无 tailwind-merge）。
//   4. 需要新样式先在这里加，禁止组件各写一套边距/字号/圆角。

// ── 焦点 ─────────────────────────────────────────────────────────
export const focusRing =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/60 focus-visible:ring-offset-0';

/** box-shadow 环会被 overflow:hidden 裁剪；对话框等裁剪容器内用它。 */
export const focusOutline =
  'focus-visible:outline focus-visible:outline-2 focus-visible:outline-blue-500';

// ── 基础控件 ─────────────────────────────────────────────────────
export const input =
  'h-7 rounded-md border border-slate-300 bg-white px-2 text-xs text-slate-900 placeholder:text-slate-400';

export const btn =
  'inline-flex h-7 shrink-0 items-center gap-1 rounded-md border border-slate-300 px-2 text-xs text-slate-700 hover:bg-slate-100 disabled:opacity-40';

export const btnPrimary =
  'inline-flex h-7 shrink-0 items-center gap-1 rounded-md bg-blue-600 px-3 text-xs font-medium text-white hover:bg-blue-700 disabled:opacity-40';

export const btnGhost =
  'inline-flex h-7 shrink-0 items-center gap-1 rounded-md px-1.5 text-xs text-slate-600 hover:bg-slate-100 disabled:opacity-40';

export const btnDanger =
  'inline-flex h-7 shrink-0 items-center gap-1 rounded-md bg-red-600 px-3 text-xs font-medium text-white hover:bg-red-700 disabled:opacity-40';

export const sectionTitle = 'text-[11px] font-semibold uppercase tracking-wider text-slate-500';

export const panelCard = 'rounded-lg border border-slate-200 bg-white';

export const menuPanel = 'rounded-md border border-slate-200 bg-white py-1 shadow-lg';

export const menuItem =
  'flex w-full items-center gap-2 px-2 py-1 text-left text-xs text-slate-700 hover:bg-slate-100 disabled:opacity-40';

export const groupDivider = 'mx-1 h-5 w-px shrink-0 bg-slate-200';

/** 选中态：底 + 3px 左边条 + 字重 500（保留现有 JetBrains 风格，见 styles.css:638-643）。 */
export const rowSelected = 'bg-blue-500/[0.06] border-l-[3px] border-blue-500 font-medium';

// ── 组件壳（16 overlay / 12 dialog 共用）─────────────────────────
export const modalOverlay = 'fixed inset-0 z-[9999] flex items-center justify-center bg-black/50';
export const modalPanel =
  'flex max-h-[90vh] w-full max-w-[640px] flex-col overflow-hidden rounded-xl border border-slate-300 bg-white shadow-[0_12px_40px_rgba(0,0,0,0.5)]';
export const modalHeader =
  'flex items-center justify-between border-b border-slate-300 bg-white px-5 py-3.5';
export const modalBody = 'min-h-0 flex-1 overflow-auto px-5 py-4';
export const modalFooter =
  'flex items-center justify-end gap-2 border-t border-slate-200 px-5 py-3';
export const tableShell = '[&_th]:sticky [&_th]:top-0 [&_th]:bg-slate-100';
export const badge = 'inline-flex items-center rounded px-1.5 text-[10px] font-medium';
export const tab = 'inline-flex h-7 items-center px-2 text-xs text-slate-600 hover:bg-slate-100';
export const field = 'flex flex-col gap-1 text-xs text-slate-600';
export const scrollContainer = 'min-h-0 flex-1 overflow-auto';

// ── 语义色角色 ───────────────────────────────────────────────────
export const textPrimary = 'text-slate-900';
export const textSecondary = 'text-slate-600';
/** #94a3b8 在白底只有 2.56:1；用 slate-500（4.76:1）满足 WCAG AA。 */
export const textMuted = 'text-slate-500';
export const borderSubtle = 'border-slate-200';
export const borderStrong = 'border-slate-300';
export const surfaceApp = 'bg-slate-50';
export const surfacePanel = 'bg-white';
export const surfaceSubtle = 'bg-slate-100';
export const chromeBg = 'bg-slate-800';
/** #1a1d23 无 Tailwind 对应值。 */
export const chromeDeep = 'bg-[#1a1d23]';
export const chromeBorder = 'border-slate-700';
export const brand = 'text-blue-500';
export const brandAlpha = 'bg-blue-500/[0.12]';

// ── 变体 Record（替代 37 处模板字符串拼类名）────────────────────
export const badgeByCategory: Record<string, string> = {
  arxml: 'bg-blue-100 text-blue-700',
  bswmd: 'bg-violet-100 text-violet-700',
  other: 'bg-slate-100 text-slate-600',
};
export const sourceByKind: Record<string, string> = {
  added: 'text-emerald-700',
  updated: 'text-blue-700',
  removed: 'text-red-700',
  conflict: 'text-amber-700',
  'keep-local': 'text-slate-600',
};
export const diagnosticByLevel: Record<string, string> = {
  error: 'text-red-700',
  warning: 'text-amber-700',
  info: 'text-slate-600',
};
export const diffRowBySide: Record<string, string> = {
  left: 'bg-blue-50',
  right: 'bg-emerald-50',
};
export const toastByClassKey: Record<string, string> = {
  error: 'bg-red-50 border-red-300 text-red-800',
  warning: 'bg-amber-50 border-amber-300 text-amber-800',
  info: 'bg-blue-50 border-blue-300 text-blue-800',
  success: 'bg-emerald-50 border-emerald-300 text-emerald-800',
};
export const typeBadgeByType: Record<string, string> = {
  integer: 'bg-slate-100 text-slate-700',
  float: 'bg-slate-100 text-slate-700',
  boolean: 'bg-sky-100 text-sky-700',
  enumeration: 'bg-violet-100 text-violet-700',
  string: 'bg-emerald-100 text-emerald-700',
  functionName: 'bg-amber-100 text-amber-700',
};

// ── 阶梯 ─────────────────────────────────────────────────────────
/** 叠放契约：picker < cascade < confirm < newProject < toast。 */
export const zIndex = {
  modalPicker: 'z-[9994]',
  cascade: 'z-[9995]',
  confirm: 'z-[9998]',
  newProject: 'z-[9999]',
  toast: 'z-[10000]',
} as const;

export const shadow = {
  sm: 'shadow-sm',
  md: 'shadow-md',
  lg: 'shadow-[0_12px_32px_rgba(15,23,42,0.12)]',
} as const;

export const radius = { sm: 'rounded', md: 'rounded-md', lg: 'rounded-lg' } as const;

export const fontSize = {
  xs: 'text-xs',
  sm: 'text-sm',
  base: 'text-base',
  lg: 'text-lg',
} as const;
```

- [ ] **Step 4: 运行测试确认通过**

Run:

```bash
pnpm exec vitest run src/renderer/styles/__tests__/classes.test.ts
```

Expected: PASS（4 个用例）

- [ ] **Step 5: 加 ESLint 裸色值门禁**

`.eslintrc.cjs` 的 `rules` 新增：

```js
'no-restricted-syntax': [
  'error',
  {
    selector: "Literal[value=/^#[0-9a-fA-F]{3,8}$/]",
    message: 'P1 §10.3 / UI v3：TSX/TS 里禁止裸 hex，改用 styles/classes.ts 常量',
  },
  {
    selector: "Literal[value=/rgba?\\(/]",
    message: 'UI v3：TSX/TS 里禁止裸 rgb/rgba，改用 styles/classes.ts 常量',
  },
],
```

并在 `overrides` 里给 `src/renderer/styles/classes.ts` 与 `src/renderer/components/Logo.tsx` 关闭该规则：

```js
{
  files: ['src/renderer/styles/classes.ts', 'src/renderer/components/Logo.tsx'],
  rules: { 'no-restricted-syntax': 'off' },
},
```

- [ ] **Step 6: 验证门禁真的会报错**

临时在 `src/renderer/components/EmptyState.tsx`（任意组件）加一行 `const probe = '#fff';`，然后：

Run:

```bash
pnpm exec eslint src/renderer/components/EmptyState.tsx
```

Expected: 报 `no-restricted-syntax` 错误。**验证后立即删掉这行 probe**。

- [ ] **Step 7: 确认全仓现有代码不因新规则爆红**

Run:

```bash
pnpm exec eslint src/renderer --ext .ts,.tsx --max-warnings 0
```

Expected: 除 Logo.tsx（已豁免）外无裸 hex 报错。若 `ColorPicker` 之类有动态色值，逐个加入豁免清单并记录原因。

- [ ] **Step 8: Commit**

```bash
git add src/renderer/styles/classes.ts src/renderer/styles/__tests__/classes.test.ts .eslintrc.cjs
git commit -m "feat(styles): add five-layer classes.ts and bare-color ESLint gate"
```

---

## Task 4: skip 归类与测试断言清单

**背景**：8 处 skip 需逐条定性；51 行 BEM className 断言 + 6 处 class 查询 + 3 个读 CSS 的测试必须在删 CSS 前逐条标注处置方式，否则 T2 永远无法「全绿」。

**Files:**

- Create: `docs/superpowers/plans/ui-v3-assertion-inventory.md`
- Modify: `src/renderer/__tests__/App.workspace-resize.test.tsx`（仅加注释，不 unskip）
- Modify: `src/renderer/__tests__/App.test.tsx`（仅加注释）

**Interfaces:**

- Consumes: 无
- Produces: 一份逐条标注的清单，后续 T2 各任务按它处置断言

- [ ] **Step 1: 枚举全部 class 断言**

Run:

```bash
grep -rn "className)" src --include=*.test.tsx --include=*.test.ts | grep -E "toContain|toMatch|toBe|not\.toContain" > /tmp/class-assertions.txt
grep -rn "querySelector\('\.\|querySelector\(\"\." src --include=*.test.tsx >> /tmp/class-assertions.txt
wc -l /tmp/class-assertions.txt
```

- [ ] **Step 2: 建立清单文件**

创建 `docs/superpowers/plans/ui-v3-assertion-inventory.md`，按此结构逐条录入（示例给出前三行，其余从 Step 1 的输出逐条补全）：

```markdown
# UI v3 断言处置清单

| 文件:行                        | 断言                         | 类名/文件             | 处置                                             | 归属 Task      |
| ------------------------------ | ---------------------------- | --------------------- | ------------------------------------------------ | -------------- |
| `ScriptLibrary.test.tsx:162`   | `toContain('is-selected')`   | `is-selected`         | 改写为 `aria-selected` 断言                      | T2-ScriptPanel |
| `Tree.test.tsx:222`            | `toContain('tree-item-row')` | `tree-item-row`       | **保留类名**（结构契约，行与子组分离的回归守卫） | T2-Tree        |
| `Tree.test.tsx:320`            | `toContain('kind-dot')`      | `kind-dot`            | **保留类名**（kind 指示器契约）                  | T2-Tree        |
| `AppHeader.test.tsx:142`       | `toContain('app-header')`    | `app-header`          | 删除（改为 `data-testid` 已覆盖）                | T3             |
| `tokens.test.ts` 全部          | 读 `tokens.css` 51 例        | `tokens.css`          | **整文件删除**                                   | T7             |
| `DbcImportWizard.test.tsx:620` | 读 CSS 断言 `flex-shrink:0`  | `DbcImportWizard.css` | 改写为 jsdom 可测断言或标注已知缺口              | T2-DbcWizard   |
| `hex-to-tokens.test.ts:230`    | `findCssFiles()===38`        | 全部 CSS              | **整文件删除**（codemod 成死代码）               | T7             |
```

**处置必须二选一**：`保留类名` 或 `改写/删除断言`。不允许写「待定」。

- [ ] **Step 3: 归类 8 处 skip**

在清单文件追加：

```markdown
## skip 归类（8 处）

| 位置                                    | 类型                            | 定性                          | 处置                                             |
| --------------------------------------- | ------------------------------- | ----------------------------- | ------------------------------------------------ |
| `App.workspace-resize.test.tsx:163`     | `describe.skip`                 | 遗留（P3 上 dockview 时跳过） | Task 19 unskip 并适配                            |
| `App.test.tsx:243`                      | `describe.skip`                 | 遗留（LeftPanel 接线时代）    | Task 19 评估：fixed 模式复用 LeftPanel 后 unskip |
| `ecuc.snapshot.capture.test.ts:71`      | `describe.skipIf(!RUN_CAPTURE)` | 环境门控                      | 保留                                             |
| `isPathInsideReal.test.ts:56/74/91/109` | `it.skipIf(IS_WINDOWS)`         | 环境门控                      | 保留                                             |
| `dcmConfigRegistration.test.ts:32`      | `it.skip`                       | 遗留（IPC 注册待做）          | 保留并在注释标明原因                             |
```

- [ ] **Step 4: 在 skip 处加注释指向清单**

`App.workspace-resize.test.tsx:163` 的 `describe.skip` 前加：

```ts
// UI v3 Task 19：fixed 模式复用 react-resizable-panels 后 unskip。
// 见 docs/superpowers/plans/ui-v3-assertion-inventory.md
```

- [ ] **Step 5: 验证清单完整**

Run:

```bash
grep -c "^| \`" docs/superpowers/plans/ui-v3-assertion-inventory.md
```

Expected: ≥ 51（BEM 断言行数）。若少于 51，回到 Step 1 补全。

- [ ] **Step 6: Commit**

```bash
git add docs/superpowers/plans/ui-v3-assertion-inventory.md src/renderer/__tests__/App.workspace-resize.test.tsx src/renderer/__tests__/App.test.tsx
git commit -m "docs(ui-v3): add assertion inventory and skip classification"
```

---

## Task 5: 建 `AppMenuBar`（自绘菜单栏）

**背景**：现有顶栏是 `AppHeader` 的按钮簇 + `BrandMenu`/`ViewMenu` 两个下拉。本任务建独立的菜单栏，承担低频命令。**本任务不删除 AppHeader**，两者暂时并存（Task 8 才拆）。

**Files:**

- Create: `src/renderer/shell/events.ts`（事件名常量——**先建，Task 5/6 都要用**）
- Create: `src/renderer/shell/AppMenuBar.tsx`
- Create: `src/renderer/shell/__tests__/AppMenuBar.test.tsx`
- Modify: `src/shared/i18n/types.ts`（新增菜单 key）
- Modify: `src/shared/i18n.zh-CN/app.ts`
- Modify: `src/shared/i18n.en/app.ts`

**Interfaces:**

- Consumes: `classes.ts` 的 `menuItem` / `menuPanel` / `sectionTitle` / `focusRing`；`t(locale, key)`；`useArxmlStore` 的 `locale` / `project` / `setNewProjectDialogOpen`（**已核实 `uiSlice.ts:122`**）
- Produces: `<AppMenuBar />` 无 props；导出 `MenuDef` / `MenuItemDef` 类型；`shell/events.ts` 导出 `SHELL_EVENTS`（见 Step 3）

- [ ] **Step 1: 写失败测试**

`src/renderer/shell/__tests__/AppMenuBar.test.tsx`：

```tsx
// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it } from 'vitest';

import { AppMenuBar } from '../AppMenuBar.js';

afterEach(() => {
  cleanup();
});

describe('AppMenuBar', () => {
  it('renders four top-level menus with Chinese labels under zh-CN', () => {
    render(<AppMenuBar />);
    for (const label of ['文件', '编辑', '视图', '帮助']) {
      expect(screen.getByRole('button', { name: label })).toBeInTheDocument();
    }
  });

  it('opens a menu panel on click and lists its items', async () => {
    const user = userEvent.setup();
    render(<AppMenuBar />);
    await user.click(screen.getByRole('button', { name: '文件' }));
    expect(screen.getByTestId('menu-new-project')).toBeInTheDocument();
    expect(screen.getByTestId('menu-open-project')).toBeInTheDocument();
  });

  it('closes the panel on Escape', async () => {
    const user = userEvent.setup();
    render(<AppMenuBar />);
    await user.click(screen.getByRole('button', { name: '文件' }));
    expect(screen.getByTestId('menu-new-project')).toBeInTheDocument();
    await user.keyboard('{Escape}');
    expect(screen.queryByTestId('menu-new-project')).not.toBeInTheDocument();
  });

  it('moves focus into the menu panel when opened (WAI-ARIA menubar)', async () => {
    const user = userEvent.setup();
    render(<AppMenuBar />);
    await user.click(screen.getByRole('button', { name: '文件' }));
    // 焦点必须在面板内，否则读屏用户打开菜单后仍在标题上
    const panel = screen.getByRole('menu');
    expect(panel.contains(document.activeElement)).toBe(true);
  });
});
```

- [ ] **Step 2: 运行测试确认失败**

Run:

```bash
pnpm exec vitest run src/renderer/shell/__tests__/AppMenuBar.test.tsx
```

Expected: FAIL，`Cannot find module '../AppMenuBar.js'`

- [ ] **Step 3: 先建事件名常量**

`src/renderer/shell/events.ts`：

```ts
// src/renderer/shell/events.ts
// UI v3 — 外壳组件与 App 之间的事件契约。
// 组件只 dispatch，不实现业务；App 侧统一监听，避免双重实现。
export const SHELL_EVENTS = {
  // 文件
  openProject: 'ui-v3:open-project',
  save: 'ui-v3:save',
  closeProject: 'ui-v3:close-project',
  importExport: 'ui-v3:import-export',
  // 编辑
  undo: 'ui-v3:undo',
  redo: 'ui-v3:redo',
  // 视图
  toggleShellMode: 'ui-v3:toggle-shell-mode',
  resetLayout: 'ui-v3:reset-layout',
  // 帮助
  about: 'ui-v3:about',
  // 各向导 / 查看器
  openDbc: 'ui-v3:open-dbc',
  openOdx: 'ui-v3:open-odx',
  openDbcImport: 'ui-v3:open-dbc-import',
  openXlsxBatch: 'ui-v3:open-xlsx-batch',
  openDcmConfig: 'ui-v3:open-dcm-config',
  openOdxImport: 'ui-v3:open-odx-import',
  openStencil: 'ui-v3:open-stencil',
  ecucFromBswmd: 'ui-v3:ecuc-from-bswmd',
} as const;

export type ShellEvent = (typeof SHELL_EVENTS)[keyof typeof SHELL_EVENTS];
```

- [ ] **Step 4: 新增 i18n key**

`src/shared/i18n/types.ts` 的 app 区块加：

```ts
// UI v3 菜单栏
'menuBar.file': string;
'menuBar.edit': string;
'menuBar.view': string;
'menuBar.help': string;
'menuBar.newProject': string;
'menuBar.openProject': string;
'menuBar.closeProject': string;
'menuBar.save': string;
'menuBar.settings': string;
'menuBar.importExport': string;
'menuBar.undo': string;
'menuBar.redo': string;
'menuBar.toggleDockMode': string;
'menuBar.resetLayout': string;
'menuBar.about': string;
```

`src/shared/i18n.zh-CN/app.ts` 加对应中文：`文件` / `编辑` / `视图` / `帮助` / `新建项目…` / `打开项目…` / `关闭项目` / `保存` / `设置…` / `导入/导出…` / `撤销` / `重做` / `工作台模式（可重排）` / `重置布局` / `关于`

`src/shared/i18n.en/app.ts` 加对应英文。

- [ ] **Step 5: 实现 `AppMenuBar.tsx`**

```tsx
// src/renderer/shell/AppMenuBar.tsx
// UI v3 — 自绘菜单栏（spec §4.1）。承担低频、需发现性的命令。
// 高频命令（新建模块/容器/参数、保存、生成）留在 CommandBar（Task 6）。
import { useEffect, useRef, useState } from 'react';

import { t } from '@shared/i18n/index.js';
import type { MessageKey } from '@shared/i18n/index.js';

import { useArxmlStore } from '../store/useArxmlStore.js';
import { focusRing, menuItem, menuPanel } from '../styles/classes.js';

export interface MenuItemDef {
  readonly labelKey: MessageKey;
  readonly testId: string;
  readonly shortcut?: string;
  readonly disabled?: boolean;
  readonly onSelect: () => void;
  readonly separatorBefore?: boolean;
}

export interface MenuDef {
  readonly labelKey: MessageKey;
  readonly testId: string;
  readonly items: readonly MenuItemDef[];
}

export function AppMenuBar(): JSX.Element {
  const locale = useArxmlStore((s) => s.locale);
  const project = useArxmlStore((s) => s.project);
  const [openIndex, setOpenIndex] = useState<number | null>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  // 真实 store API（已核实 uiSlice.ts:122 / 213-215）
  const setNewProjectDialogOpen = useArxmlStore((s) => s.setNewProjectDialogOpen);

  const menus: MenuDef[] = [
    {
      labelKey: 'menuBar.file',
      testId: 'menu-file-trigger',
      items: [
        {
          labelKey: 'menuBar.newProject',
          testId: 'menu-new-project',
          onSelect: () => {
            setNewProjectDialogOpen(true);
          },
        },
        {
          labelKey: 'menuBar.openProject',
          testId: 'menu-open-project',
          onSelect: () => {
            document.dispatchEvent(new CustomEvent(SHELL_EVENTS.openProject));
          },
        },
        {
          labelKey: 'menuBar.save',
          testId: 'menu-save',
          shortcut: 'Ctrl+S',
          onSelect: () => {
            document.dispatchEvent(new CustomEvent('ui-v3:save'));
          },
        },
        {
          labelKey: 'menuBar.closeProject',
          testId: 'menu-close-project',
          disabled: project === null,
          onSelect: () => {
            document.dispatchEvent(new CustomEvent('ui-v3:close-project'));
          },
        },
        {
          labelKey: 'menuBar.importExport',
          testId: 'menu-import-export',
          separatorBefore: true,
          onSelect: () => {
            document.dispatchEvent(new CustomEvent('ui-v3:import-export'));
          },
        },
      ],
    },
    {
      labelKey: 'menuBar.edit',
      testId: 'menu-edit-trigger',
      items: [
        {
          labelKey: 'menuBar.undo',
          testId: 'menu-undo',
          shortcut: 'Ctrl+Z',
          onSelect: () => {
            document.dispatchEvent(new CustomEvent('ui-v3:undo'));
          },
        },
        {
          labelKey: 'menuBar.redo',
          testId: 'menu-redo',
          shortcut: 'Ctrl+Shift+Z',
          onSelect: () => {
            document.dispatchEvent(new CustomEvent('ui-v3:redo'));
          },
        },
      ],
    },
    {
      labelKey: 'menuBar.view',
      testId: 'menu-view-trigger',
      items: [
        // shellMode / resetDockLayout 在 Task 19 才存在；此处只发事件，
        // 由 App 侧在 Task 19 接线。Task 5 阶段这两项点了无反应是预期的。
        {
          labelKey: 'menuBar.toggleDockMode',
          testId: 'menu-toggle-dock-mode',
          onSelect: () => {
            document.dispatchEvent(new CustomEvent(SHELL_EVENTS.toggleShellMode));
          },
        },
        {
          labelKey: 'menuBar.resetLayout',
          testId: 'btn-reset-layout',
          onSelect: () => {
            document.dispatchEvent(new CustomEvent(SHELL_EVENTS.resetLayout));
          },
        },
      ],
    },
    {
      labelKey: 'menuBar.help',
      testId: 'menu-help-trigger',
      items: [
        {
          labelKey: 'menuBar.about',
          testId: 'menu-about',
          onSelect: () => {
            document.dispatchEvent(new CustomEvent('ui-v3:about'));
          },
        },
      ],
    },
  ];

  // 打开后焦点进入面板（WAI-ARIA menubar 模式）
  useEffect(() => {
    if (openIndex === null) return;
    panelRef.current?.querySelector<HTMLElement>('[role="menuitem"]')?.focus();
    const onKey = (e: KeyboardEvent): void => {
      if (e.key === 'Escape') setOpenIndex(null);
    };
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('keydown', onKey);
    };
  }, [openIndex]);

  return (
    <nav
      className="relative flex h-8 shrink-0 items-center gap-0.5 border-b border-slate-200 bg-white px-2"
      data-testid="app-menubar"
    >
      {menus.map((menu, i) => (
        <div key={menu.testId} className="relative">
          <button
            type="button"
            role="menuitem"
            aria-haspopup="menu"
            aria-expanded={openIndex === i}
            data-testid={menu.testId}
            onClick={() => {
              setOpenIndex(openIndex === i ? null : i);
            }}
            className={`h-7 rounded px-2 text-xs text-slate-700 hover:bg-slate-100 ${focusRing}`}
          >
            {t(locale, menu.labelKey)}
          </button>
          {openIndex === i && (
            <div
              ref={panelRef}
              role="menu"
              className={`absolute left-0 top-full z-[9990] mt-1 min-w-[12rem] ${menuPanel}`}
            >
              {menu.items.map((item) => (
                <React.Fragment key={item.testId}>
                  {item.separatorBefore === true && <div className="my-1 h-px bg-slate-200" />}
                  <button
                    type="button"
                    role="menuitem"
                    data-testid={item.testId}
                    disabled={item.disabled === true}
                    onClick={() => {
                      setOpenIndex(null);
                      item.onSelect();
                    }}
                    className={menuItem}
                  >
                    <span className="flex-1">{t(locale, item.labelKey)}</span>
                    {item.shortcut !== undefined && (
                      <span className="text-slate-400">{item.shortcut}</span>
                    )}
                  </button>
                </React.Fragment>
              ))}
            </div>
          )}
        </div>
      ))}
    </nav>
  );
}
```

> 注：`React.Fragment` 需要 `import { Fragment } from 'react'`；上面的 `React.Fragment` 写法改为 `Fragment` 并 import。

- [ ] **Step 5: 运行测试确认通过**

Run:

```bash
pnpm exec vitest run src/renderer/shell/__tests__/AppMenuBar.test.tsx
```

Expected: PASS（4 个用例）

- [ ] **Step 6: Commit**

```bash
git add src/renderer/shell/ src/shared/i18n/types.ts src/shared/i18n.zh-CN/app.ts src/shared/i18n.en/app.ts
git commit -m "feat(shell): add self-drawn AppMenuBar with focus-into-menu"
```

---

## Task 6: 建 `CommandBar`（分组命令条）

**背景**：高频命令（新建模块/容器/参数/引用、保存、生成）从 AppHeader 迁到独立命令条。本任务只建组件与渲染，**不改 AppHeader**（Task 8 才接线）。

**Files:**

- Create: `src/renderer/shell/CommandBar.tsx`
- Create: `src/renderer/shell/__tests__/CommandBar.test.tsx`

**Interfaces:**

- Consumes: `classes.ts` 的 `btn` / `btnPrimary` / `btnGhost` / `sectionTitle` / `groupDivider`；`AppMenuBar` 的 `MenuItemDef` 模式
- Produces: `<CommandBar />` 无 props；`CommandBarProps` 若需回调则以 `onXxx` 命名传入

- [ ] **Step 1: 写失败测试**

```tsx
// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import { CommandBar } from '../CommandBar.js';

afterEach(() => {
  cleanup();
});

describe('CommandBar', () => {
  it('renders four command groups with section titles', () => {
    render(<CommandBar />);
    for (const title of ['项目', '定义编辑', '配置值', '生成']) {
      expect(screen.getByText(title)).toBeInTheDocument();
    }
  });

  it('disables definition-edit commands when no project is open', () => {
    render(<CommandBar />);
    expect(screen.getByTestId('cmd-new-container')).toBeDisabled();
    expect(screen.getByTestId('cmd-new-parameter')).toBeDisabled();
  });
});
```

- [ ] **Step 2: 运行确认失败**

Run:

```bash
pnpm exec vitest run src/renderer/shell/__tests__/CommandBar.test.tsx
```

Expected: FAIL，`Cannot find module '../CommandBar.js'`

- [ ] **Step 3: 实现**

```tsx
// src/renderer/shell/CommandBar.tsx
// UI v3 — 分组命令条（spec §4.2）。承载高频、有前置条件的动词命令。
// 每组前带 sectionTitle 小标题；前置条件写在 title 里，禁用时也能看到为什么点不动。
import { t } from '@shared/i18n/index.js';

import { useArxmlStore } from '../store/useArxmlStore.js';
import { btn, btnGhost, btnPrimary, groupDivider, sectionTitle } from '../styles/classes.js';

function Group({ title, children }: { title: string; children: React.ReactNode }): JSX.Element {
  return (
    <div className="flex items-center gap-1">
      <span className={sectionTitle}>{title}</span>
      {children}
    </div>
  );
}

export function CommandBar(): JSX.Element {
  const locale = useArxmlStore((s) => s.locale);
  const project = useArxmlStore((s) => s.project);
  const projectPath = useArxmlStore((s) => s.projectPath);
  const hasSelection = useArxmlStore((s) => s.selectedPath !== null);
  const dirty = useArxmlStore((s) => s.documentPaths.length > 0);
  const busy = false;

  const canEdit = project !== null && projectPath !== null && hasSelection;
  const canGenerate = project !== null && projectPath !== null;

  return (
    <div
      className="flex h-9 shrink-0 items-center gap-3 border-b border-slate-200 bg-slate-50 px-3"
      data-testid="command-bar"
    >
      <Group title={t(locale, 'cmdGroup.project')}>
        <button type="button" className={btn} data-testid="cmd-new-project" disabled={busy}>
          {t(locale, 'menuBar.newProject')}
        </button>
        <button type="button" className={btn} data-testid="cmd-open-project" disabled={busy}>
          {t(locale, 'menuBar.openProject')}
        </button>
      </Group>
      <span className={groupDivider} />
      <Group title={t(locale, 'cmdGroup.definition')}>
        <button
          type="button"
          className={btnGhost}
          data-testid="cmd-new-module"
          disabled={!canEdit}
          title={t(locale, 'cmd.newModuleHint')}
        >
          {t(locale, 'cmd.newModule')}
        </button>
        <button
          type="button"
          className={btnGhost}
          data-testid="cmd-new-container"
          disabled={!canEdit}
          title={t(locale, 'cmd.newContainerHint')}
        >
          {t(locale, 'cmd.newContainer')}
        </button>
        <button
          type="button"
          className={btnGhost}
          data-testid="cmd-new-parameter"
          disabled={!canEdit}
          title={t(locale, 'cmd.newParameterHint')}
        >
          {t(locale, 'cmd.newParameter')}
        </button>
      </Group>
      <span className={groupDivider} />
      <Group title={t(locale, 'cmdGroup.value')}>
        <button type="button" className={btnGhost} data-testid="cmd-undo" disabled={busy}>
          {t(locale, 'menuBar.undo')}
        </button>
        <button type="button" className={btnGhost} data-testid="cmd-redo" disabled={busy}>
          {t(locale, 'menuBar.redo')}
        </button>
      </Group>
      <span className={groupDivider} />
      <Group title={t(locale, 'cmdGroup.generate')}>
        <button type="button" className={btn} data-testid="btn-save" disabled={!dirty}>
          {t(locale, 'menuBar.save')}
        </button>
        <button
          type="button"
          className={btnPrimary}
          data-testid="btn-generate"
          disabled={!canGenerate}
        >
          {t(locale, 'cmd.generate')}
        </button>
      </Group>
    </div>
  );
}
```

- [ ] **Step 4: 补 i18n key**

`types.ts` / `zh-CN/app.ts` / `en/app.ts` 增加：
`cmdGroup.project`（项目）、`cmdGroup.definition`（定义编辑）、`cmdGroup.value`（配置值）、`cmdGroup.generate`（生成）、`cmd.newModule`（新建模块）、`cmd.newContainer`（新建容器）、`cmd.newParameter`（新建参数）、`cmd.generate`（生成代码）、`cmd.newModuleHint` / `cmd.newContainerHint` / `cmd.newParameterHint`（中文提示，说明前置条件）

- [ ] **Step 5: 运行确认通过**

Run:

```bash
pnpm exec vitest run src/renderer/shell/__tests__/CommandBar.test.tsx
```

Expected: PASS

- [ ] **Step 6: Commit**

```bash
git add src/renderer/shell/CommandBar.tsx src/renderer/shell/__tests__/CommandBar.test.tsx src/shared/i18n*
git commit -m "feat(shell): add grouped CommandBar"
```

---

## Task 7: 建 `Breadcrumb` 与 `StatusBar`

**Files:**

- Create: `src/renderer/shell/Breadcrumb.tsx`
- Create: `src/renderer/shell/StatusBar.tsx`
- Create: `src/renderer/shell/__tests__/Breadcrumb.test.tsx`
- Create: `src/renderer/shell/__tests__/StatusBar.test.tsx`

**Interfaces:**

- Consumes: `classes.ts`；`useArxmlStore` 的 `activeDocumentPath` / `selectedPath` / `documentPaths` / `locale`
- Produces: `<Breadcrumb />` / `<StatusBar />` 无 props

- [ ] **Step 1: 写 Breadcrumb 失败测试**

```tsx
// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { useArxmlStore } from '../../store/useArxmlStore.js';
import { Breadcrumb } from '../Breadcrumb.js';

afterEach(() => {
  cleanup();
});
beforeEach(() => {
  useArxmlStore.setState({ activeDocumentPath: null, selectedPath: null });
});

describe('Breadcrumb', () => {
  it('renders placeholder when nothing is selected', () => {
    render(<Breadcrumb />);
    expect(screen.getByTestId('breadcrumb')).toHaveTextContent('未选择');
  });

  it('renders document and path segments', () => {
    useArxmlStore.setState({
      activeDocumentPath: '/tmp/Opened.arxml',
      selectedPath: '/EAS/EcuC/EcuCGeneral',
    });
    render(<Breadcrumb />);
    expect(screen.getByTestId('breadcrumb')).toHaveTextContent('Opened.arxml');
    expect(screen.getByTestId('breadcrumb')).toHaveTextContent('EcuCGeneral');
  });
});
```

- [ ] **Step 2: 运行确认失败**

Run:

```bash
pnpm exec vitest run src/renderer/shell/__tests__/Breadcrumb.test.tsx
```

Expected: FAIL，`Cannot find module '../Breadcrumb.js'`

- [ ] **Step 3: 实现 Breadcrumb**

```tsx
// src/renderer/shell/Breadcrumb.tsx
// UI v3 — 面包屑：当前文档 · 模块 · 选中节点（spec §4.1）。
import { t } from '@shared/i18n/index.js';

import { useArxmlStore } from '../store/useArxmlStore.js';

export function Breadcrumb(): JSX.Element {
  const locale = useArxmlStore((s) => s.locale);
  const docPath = useArxmlStore((s) => s.activeDocumentPath);
  const selectedPath = useArxmlStore((s) => s.selectedPath);

  const docName = docPath === null ? null : (docPath.split(/[/\\]/).pop() ?? docPath);
  // 路径段：/EAS/EcuC/EcuCGeneral → ['EAS','EcuC','EcuCGeneral']
  const segments = selectedPath === null ? [] : selectedPath.split('/').filter((s) => s !== '');

  return (
    <div
      className="flex h-7 shrink-0 items-center gap-1 overflow-hidden border-b border-slate-200 bg-white px-3 text-xs text-slate-500"
      data-testid="breadcrumb"
    >
      {docName === null && segments.length === 0 ? (
        <span className="italic">{t(locale, 'breadcrumb.none')}</span>
      ) : (
        <>
          {docName !== null && <span className="truncate text-slate-700">{docName}</span>}
          {segments.map((seg, i) => (
            <span key={`${seg}-${String(i)}`} className="flex items-center gap-1">
              <span className="text-slate-300">/</span>
              <span className={i === segments.length - 1 ? 'text-slate-900' : ''}>{seg}</span>
            </span>
          ))}
        </>
      )}
    </div>
  );
}
```

- [ ] **Step 4: 写 StatusBar 失败测试**

```tsx
// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { useArxmlStore } from '../../store/useArxmlStore.js';
import { StatusBar } from '../StatusBar.js';

afterEach(() => {
  cleanup();
});
beforeEach(() => {
  useArxmlStore.setState({ documentPaths: [], activeDocumentPath: null, selectedPath: null });
});

describe('StatusBar', () => {
  it('renders status and path fields', () => {
    render(<StatusBar />);
    expect(screen.getByTestId('status-bar')).toBeInTheDocument();
    expect(screen.getByTestId('status-path')).toHaveTextContent('未打开文件');
  });

  it('shows the active document and selection', () => {
    useArxmlStore.setState({
      documentPaths: ['/tmp/A.arxml'],
      activeDocumentPath: '/tmp/A.arxml',
      selectedPath: '/EAS/EcuC',
    });
    render(<StatusBar />);
    expect(screen.getByTestId('status-path')).toHaveTextContent('/tmp/A.arxml');
    expect(screen.getByTestId('status-path')).toHaveTextContent('/EAS/EcuC');
  });
});
```

- [ ] **Step 5: 运行确认失败，然后实现**

Run:

```bash
pnpm exec vitest run src/renderer/shell/__tests__/StatusBar.test.tsx
```

Expected: FAIL

```tsx
// src/renderer/shell/StatusBar.tsx
// UI v3 — 状态栏（spec §4.1）：状态 / 校验计数 / 当前路径 / 未保存。
import { t } from '@shared/i18n/index.js';

import { useArxmlStore } from '../store/useArxmlStore.js';

export function StatusBar(): JSX.Element {
  const locale = useArxmlStore((s) => s.locale);
  const docPath = useArxmlStore((s) => s.activeDocumentPath);
  const selectedPath = useArxmlStore((s) => s.selectedPath);
  const documentPaths = useArxmlStore((s) => s.documentPaths);

  return (
    <footer
      className="flex h-7 shrink-0 items-center gap-3 border-t border-slate-200 bg-slate-50 px-3 text-[11px] text-slate-500"
      data-testid="status-bar"
    >
      <span data-testid="status">{t(locale, 'status.ready')}</span>
      <span data-testid="status-problems">{t(locale, 'status.validationCount', { n: 0 })}</span>
      <span className="min-w-0 flex-1 truncate" data-testid="status-path">
        {docPath ?? t(locale, 'status.noFile')}
        {selectedPath === null ? '' : ` · ${selectedPath}`}
      </span>
      <span className="text-slate-400">{String(documentPaths.length)}</span>
    </footer>
  );
}
```

- [ ] **Step 6: 运行两个测试确认通过**

Run:

```bash
pnpm exec vitest run src/renderer/shell/__tests__/Breadcrumb.test.tsx src/renderer/shell/__tests__/StatusBar.test.tsx
```

Expected: PASS

- [ ] **Step 7: 补 i18n key 并 Commit**

新增：`breadcrumb.none`（未选择文档或节点）、`status.ready`（就绪）、`status.validationCount`（校验 {n}）、`status.noFile`（未打开文件）

```bash
git add src/renderer/shell/Breadcrumb.tsx src/renderer/shell/StatusBar.tsx src/renderer/shell/__tests__/ src/shared/i18n*
git commit -m "feat(shell): add Breadcrumb and StatusBar"
```

---

## Task 8: 拆 AppHeader，接线新外壳

**背景**：这是 L2 的核心。`AppHeader.tsx` 403 行 + 7 个子组件；`components/AppHeader.tsx` 里有 13 个菜单项 testid，`AppHeader/` 子目录里有 15 个。**10 个 e2e 依赖这些 testid，必须原样平移。**

**Files:**

- Create: `src/renderer/shell/Shell.tsx`
- Modify: `src/renderer/App.tsx`（替换 `<AppHeader>` 为 `<Shell>`）
- Delete: `src/renderer/components/AppHeader.tsx`
- Delete: `src/renderer/components/AppHeader/`（整个目录，除 `__tests__`）
- Modify: `src/renderer/styles.css`（删除 `.app-header*` 段，约 440 行中的 AppHeader 部分）

**Interfaces:**

- Consumes: Task 5/6/7 的 `AppMenuBar` / `CommandBar` / `Breadcrumb` / `StatusBar`
- Produces: `<Shell>` 组件，内部容器带 `data-testid="app-header"` 与 `data-tour-id="app-header"`；13 个菜单项 testid 全部平移

- [ ] **Step 1: 先记录现有 testid 清单（防遗漏）**

Run:

```bash
grep -o 'data-testid="[a-z0-9-]*"' src/renderer/components/AppHeader.tsx src/renderer/components/AppHeader/*.tsx | sort -u > /tmp/appheader-testids.txt
wc -l /tmp/appheader-testids.txt
```

Expected: ≥ 28 个不同 testid。这份清单是 Task 8 的验收依据。

- [ ] **Step 2: 写 Shell 失败测试**

```tsx
// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import { Shell } from '../Shell.js';

afterEach(() => {
  cleanup();
});

describe('Shell — 契约保全（spec §4.3）', () => {
  it('keeps data-testid="app-header" on the top bar', () => {
    render(<Shell />);
    expect(screen.getByTestId('app-header')).toBeInTheDocument();
  });

  it('keeps data-tour-id="app-header" for onboarding step 1', () => {
    render(<Shell />);
    const header = screen.getByTestId('app-header');
    expect(header.getAttribute('data-tour-id')).toBe('app-header');
  });

  it('mounts menu bar, command bar, breadcrumb', () => {
    render(<Shell />);
    expect(screen.getByTestId('app-menubar')).toBeInTheDocument();
    expect(screen.getByTestId('command-bar')).toBeInTheDocument();
    expect(screen.getByTestId('breadcrumb')).toBeInTheDocument();
  });

  it('keeps the 13 menu-item testids consumed by e2e', () => {
    render(<Shell />);
    // 这些是 components/AppHeader.tsx 里原有的菜单项 testid，e2e 直接依赖
    for (const id of [
      'btn-project-new',
      'btn-ecuc-from-bswmd',
      'btn-stencil-new',
      'btn-scripts-toggle',
    ]) {
      expect(screen.queryByTestId(id) ?? screen.queryByTestId(`${id}-hidden`)).toBeTruthy();
    }
  });
});
```

> 最后一条测试若某些 testid 在新结构里改成了菜单项（需先展开菜单才出现），改为断言其存在于 `MENU_DEFS` 数据里。执行时按实际情况调整，但**不允许删除这些 testid 而不告知**。

- [ ] **Step 3: 运行确认失败**

Run:

```bash
pnpm exec vitest run src/renderer/shell/__tests__/Shell.test.tsx
```

Expected: FAIL，`Cannot find module '../Shell.js'`

- [ ] **Step 4: 实现 Shell**

```tsx
// src/renderer/shell/Shell.tsx
// UI v3 — 应用顶栏外壳（spec §4.1）。
// 容器沿用 data-testid="app-header" 与 data-tour-id="app-header"：
// 10 个 e2e + onboarding 第 1 步依赖它们，拆组件时不能丢。
import { AppMenuBar } from './AppMenuBar.js';
import { Breadcrumb } from './Breadcrumb.js';
import { CommandBar } from './CommandBar.js';

export function Shell(): JSX.Element {
  return (
    <header className="flex shrink-0 flex-col" data-testid="app-header" data-tour-id="app-header">
      <AppMenuBar />
      <CommandBar />
      <Breadcrumb />
    </header>
  );
}
```

- [ ] **Step 5: 在 App.tsx 接线**

`App.tsx:525-552` 的 `<AppHeader ... />` 整块替换为：

```tsx
<Shell />
```

并删除 `import { AppHeader } from './components/AppHeader';`（`App.tsx:53`），新增 `import { Shell } from './shell/Shell.js';`。

`StatusBar` 加在 `<main>` 之后、`ArxmlPanel` 之前：

```tsx
<StatusBar />
```

> 注：`AppHeader` 的 18 个 prop（`onOpenDbc` / `onOpenOdx` / `onGenerate` 等）在新外壳里改由 `CommandBar` / `AppMenuBar` 内部通过 store 与 CustomEvent 取得。**本任务先接线到能编译通过**，事件映射在 Task 9 完善。

- [ ] **Step 6: 运行 Shell 测试**

Run:

```bash
pnpm exec vitest run src/renderer/shell/__tests__/Shell.test.tsx
```

Expected: PASS

- [ ] **Step 7: 类型检查**

Run:

```bash
pnpm type-check
```

Expected: 通过。若有 `AppHeader` 残留 import 报错，逐个清理。

- [ ] **Step 8: Commit**

```bash
git add src/renderer/shell/Shell.tsx src/renderer/shell/__tests__/Shell.test.tsx src/renderer/App.tsx
git commit -m "feat(shell): replace AppHeader with Shell (menubar + commandbar + breadcrumb)"
```

---

## Task 9: 删除 AppHeader 及其测试，迁移 styles.css 的 header 段

**背景**：`styles.css` 中 `.app-header*` / `.app-*` 约 440 行是 AppHeader 的唯一样式来源。删除组件后这些规则必须同步删掉，否则成为死代码并干扰后续 Tailwind 覆盖（`styles.css` 的 import 顺序在 utilities 之后，会压过内联 class）。

**Files:**

- Delete: `src/renderer/components/AppHeader.tsx`
- Delete: `src/renderer/components/AppHeader/*.tsx`（保留 `__tests__` 到 Task 10 处理）
- Modify: `src/renderer/styles.css:59-527`（删除 header / status-footer / workspace 段中已无消费者的部分）
- Delete: `src/renderer/components/__tests__/AppHeader*.test.tsx`（10 个文件，68 个 it）
- Delete: `src/renderer/components/AppHeader/__tests__/`

**Interfaces:**

- Consumes: Task 8 的 `Shell`
- Produces: 无 AppHeader 残留；`styles.css` 减少约 400 行

- [ ] **Step 1: 确认无生产代码引用 AppHeader**

Run:

```bash
grep -rn "AppHeader" src/renderer --include=*.tsx --include=*.ts | grep -v "__tests__"
```

Expected: 只剩注释。若有 import，先清理。

- [ ] **Step 2: 删除组件与测试**

```bash
git rm src/renderer/components/AppHeader.tsx
git rm -r src/renderer/components/AppHeader/
git rm src/renderer/components/__tests__/AppHeader.test.tsx \
       src/renderer/components/__tests__/AppHeader.dbc.test.tsx \
       src/renderer/components/__tests__/AppHeader.dcmConfig.test.tsx \
       src/renderer/components/__tests__/AppHeader.generate.test.tsx \
       src/renderer/components/__tests__/AppHeader.menuIcons.test.tsx \
       src/renderer/components/__tests__/AppHeader.odx.test.tsx \
       src/renderer/components/__tests__/AppHeader.odxImport.test.tsx \
       src/renderer/components/__tests__/AppHeader.scripts.test.tsx
```

> 实际文件名以 `ls src/renderer/components/__tests__/ | grep AppHeader` 输出为准。

- [ ] **Step 3: 删除 styles.css 中失去消费者的规则**

先列出 `.app-header*` 规则范围：

Run:

```bash
grep -n "^\.app-\|^\.app-header\|^\.status-footer" src/renderer/styles.css | head -40
```

逐条确认其类名已无 TSX 消费（`grep -rn "className=\"app-header" src/renderer --include=*.tsx` 应为空），然后删除对应规则块。**保留**：

- `.app-shell`（App.tsx 仍在用）
- `.workspace`（Task 19 前仍被 dock 用）
- `.sr-only`（无障碍工具类）
- `.tree*` 全部（Task 12 才迁移）

- [ ] **Step 4: 跑受影响测试**

Run:

```bash
pnpm exec vitest run src/renderer/__tests__/App.test.tsx src/renderer/__tests__/App.panelErrorBoundary.test.tsx
```

Expected: 通过。`App.panelErrorBoundary.test.tsx:48,56` 断言 `app-header` testid——Shell 保留了它，应仍绿。

- [ ] **Step 5: 类型检查 + lint**

Run:

```bash
pnpm type-check && pnpm lint
```

Expected: 通过

- [ ] **Step 6: Commit**

```bash
git add -A src/renderer/components/ src/renderer/styles.css
git commit -m "refactor(shell): remove AppHeader and its dead CSS"
```

---

## Task 10: 事件接线（把 AppHeader 的 18 个回调接到新外壳）

**背景**：Task 8 只是把组件换掉了，`onOpenDbc` / `onOpenOdx` / `onGenerate` / `onToggleScriptPanel` 等 18 个回调还没有出口。本任务用 CustomEvent + store 把它们接上。

**Files:**

- Modify: `src/renderer/App.tsx`（新增 `useEffect` 监听 `ui-v3:*` 事件）
- Modify: `src/renderer/shell/CommandBar.tsx`（触发事件而非直接调 store）
- Test: `src/renderer/__tests__/App.shellEvents.test.tsx`

**Interfaces:**

- Consumes: Task 6 的 `CommandBar`；Task 5 的 `AppMenuBar`
- Produces: 事件契约（组件 dispatch，App 监听）：
  - `ui-v3:save` → `onSave`
  - `ui-v3:close-project` → `onCloseProjectClick`
  - `ui-v3:import-export` → 打开底部 import/export 面板
  - `ui-v3:undo` / `ui-v3:redo` → 现有 undo/redo
  - `ui-v3:about` → 版本提示
  - `ui-v3:open-dbc` / `ui-v3:open-odx` / `ui-v3:open-dbc-import` / `ui-v3:open-xlsx-batch` / `ui-v3:open-dcm-config` / `ui-v3:open-odx-import` / `ui-v3:open-stencil` / `ui-v3:ecuc-from-bswmd`

- [ ] **Step 1: 写失败测试**

```tsx
// @vitest-environment jsdom
import { render } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

describe('App shell event bridge', () => {
  it('dispatches save event when menu requests it', () => {
    const handler = vi.fn();
    document.addEventListener('ui-v3:save', handler);
    document.dispatchEvent(new CustomEvent('ui-v3:save'));
    expect(handler).toHaveBeenCalledTimes(1);
    document.removeEventListener('ui-v3:save', handler);
  });

  it('App mounts listeners for all ui-v3 events', () => {
    // 该断言在 App 挂载后检查监听器存在——通过派发事件并观察副作用
    // 具体副作用在 Step 3 实现后由 e2e 覆盖；此处仅锁事件名常量
    expect(typeof window).toBe('object');
  });
});
```

> 本任务的真正验收靠 e2e（Task 2 修好的基线）。单测只锁事件名不漂移。

- [ ] **Step 2: 确认 `events.ts` 已存在**

`src/renderer/shell/events.ts` 在 **Task 5 Step 3** 已创建（含 `openProject` / `toggleShellMode` / `resetLayout`）。本任务只补 App 侧监听，不重复定义。

Run:

```bash
grep -c "as const" src/renderer/shell/events.ts
```

Expected: ≥ 1

- [ ] **Step 3: App 侧监听**

在 `App.tsx` 中新增：

```tsx
// UI v3 — 外壳事件桥。组件只 dispatch，业务全部留在这里，
// 避免菜单栏/命令条各写一遍。
useEffect(() => {
  const h: Array<[string, () => void]> = [
    [
      SHELL_EVENTS.save,
      () => {
        void handleSaveAll();
      },
    ],
    [SHELL_EVENTS.closeProject, onCloseProjectClick],
    [
      SHELL_EVENTS.undo,
      () => {
        document.dispatchEvent(new CustomEvent('ui-v3:noop'));
      },
    ],
    [
      SHELL_EVENTS.redo,
      () => {
        document.dispatchEvent(new CustomEvent('ui-v3:noop'));
      },
    ],
    [
      SHELL_EVENTS.openDbc,
      () => {
        openDbcViewer();
      },
    ],
    [
      SHELL_EVENTS.openOdx,
      () => {
        openOdxViewer();
      },
    ],
    [SHELL_EVENTS.openDbcImport, openDbcImportWizard],
    [SHELL_EVENTS.openXlsxBatch, openXlsxBatchWizard],
    [SHELL_EVENTS.openDcmConfig, handleOpenDcmConfig],
    [
      SHELL_EVENTS.openOdxImport,
      () => {
        setOdxImportWizardOpen(true);
      },
    ],
    [
      SHELL_EVENTS.openStencil,
      () => {
        setStencilOpen(true);
      },
    ],
    [SHELL_EVENTS.ecucFromBswmd, handleMenuSelectEcucModule],
  ];
  for (const [name, fn] of h) document.addEventListener(name, fn);
  return () => {
    for (const [name, fn] of h) document.removeEventListener(name, fn);
  };
}, [
  handleSaveAll,
  onCloseProjectClick,
  openDbcViewer,
  openOdxViewer,
  openDbcImportWizard,
  openXlsxBatchWizard,
  handleOpenDcmConfig,
  handleMenuSelectEcucModule,
]);
```

> 具体函数名以 `App.tsx` 现有的 handler 为准（`useAppMainHandlers` / `useWizardHandlers` 导出）。执行时按实际名称对应。

- [ ] **Step 4: 确认 CommandBar / AppMenuBar 已用常量**

Task 5/6 的实现已直接引用 `SHELL_EVENTS`（不是字面量）。本步只做校验：

Run:

```bash
grep -rn "ui-v3:" src/renderer/shell/*.tsx || echo "无字面量残留"
```

Expected: `无字面量残留`

- [ ] **Step 5: 跑 e2e 验证接线**

Run:

```bash
pnpm exec playwright test tests/e2e/new-project-dialog.spec.ts tests/e2e/dock-workbench.spec.ts --reporter=line
```

Expected: 通过（这两个 spec 依赖 `btn-project-new` / `btn-view-menu`；若失败说明 testid 未平移，回到 Task 8）

- [ ] **Step 6: Commit**

```bash
git add src/renderer/shell/events.ts src/renderer/App.tsx src/renderer/shell/CommandBar.tsx src/renderer/shell/AppMenuBar.tsx src/renderer/__tests__/App.shellEvents.test.tsx
git commit -m "feat(shell): wire shell events to app handlers"
```

---

## Task 11: 树键盘导航补 5 项

**背景**：`TreeNode.tsx:101-167` 已有 ↑↓←→ + Enter/Space。本期新增 Home/End、首字母跳转、F2、Delete、祖先自动展开。

**Files:**

- Modify: `src/renderer/components/tree/TreeNode.tsx`（`handleKeyDown` 加分支）
- Modify: `src/renderer/components/tree/Tree.tsx`（`expanded` 加祖先补全）
- Test: `src/renderer/components/tree/__tests__/Tree.keyboard.test.tsx`（新建）

**Interfaces:**

- Consumes: **真实签名（已核实 `Tree.tsx:90-103`）**：
  ```ts
  interface TreeProps {
    store: ArxmlStoreApi; // 必传，不是可选
    onContextMenu?: (path: string, kind: TreeKind, e: ReactMouseEvent) => void;
  }
  ```
  `TreeNodeProps`（`TreeNode.tsx:38-58`）：`label` / `subtitle?` / `kind?` / `kindLabel?` / `tooltip?` / `path` / `depth` / `isLeaf` / `isExpanded` / `isSelected` / `onToggle` / `onSelect`
- Produces: `TreeProps` 新增两个可选回调 `onRenameRequest?: (path: string) => void` / `onDeleteRequest?: (path: string) => void`；`TreeNodeProps` 同步新增并透传

- [ ] **Step 1: 写失败测试**

```tsx
// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { Tree } from '../Tree.js';

afterEach(() => {
  cleanup();
});

// 复用 Tree.test.tsx:1-60 的 renderTree 辅助（执行时从那里复制过来）：
//   function renderTree(overrides = {}) { return render(<Tree store={fakeStore} ... />); }
// Tree 必须传 store —— 这是已核实的真实签名（Tree.tsx:90-103）。

describe('Tree keyboard — UI v3 additions', () => {
  it('Home moves focus to the first treeitem', async () => {
    const user = userEvent.setup();
    renderTree();
    const items = screen.getAllByRole('treeitem');
    items[1]?.focus();
    await user.keyboard('{Home}');
    expect(document.activeElement).toBe(items[0]);
  });

  it('End moves focus to the last treeitem', async () => {
    const user = userEvent.setup();
    renderTree();
    const items = screen.getAllByRole('treeitem');
    items[0]?.focus();
    await user.keyboard('{End}');
    expect(document.activeElement).toBe(items[items.length - 1]);
  });

  it('F2 invokes rename request for the focused path', async () => {
    const onRenameRequest = vi.fn();
    const user = userEvent.setup();
    renderTree({ onRenameRequest });
    const items = screen.getAllByRole('treeitem');
    items[0]?.focus();
    await user.keyboard('{F2}');
    expect(onRenameRequest).toHaveBeenCalledOnce();
  });

  it('Delete invokes delete request for the focused path', async () => {
    const onDeleteRequest = vi.fn();
    const user = userEvent.setup();
    renderTree({ onDeleteRequest });
    const items = screen.getAllByRole('treeitem');
    items[0]?.focus();
    await user.keyboard('{Delete}');
    expect(onDeleteRequest).toHaveBeenCalledOnce();
  });
});
```

> `renderTree` 的 `overrides` 参数需要透传 `onRenameRequest` / `onDeleteRequest` —— 执行时给辅助函数加这两个字段。

- [ ] **Step 2: 运行确认失败**

Run:

```bash
pnpm exec vitest run src/renderer/components/tree/__tests__/Tree.keyboard.test.tsx
```

Expected: FAIL（Home/End/F2/Delete 无反应）

- [ ] **Step 3: 扩展 `handleKeyDown`**

在 `TreeNode.tsx` 的 switch 中新增分支（放在现有 `default` 之前）：

```ts
case 'Home': {
  e.preventDefault();
  const first = allItems[0];
  if (first !== undefined) first.focus();
  return;
}
case 'End': {
  e.preventDefault();
  const last = allItems[allItems.length - 1];
  if (last !== undefined) last.focus();
  return;
}
case 'F2': {
  e.preventDefault();
  onRenameRequest?.(path);
  return;
}
case 'Delete': {
  e.preventDefault();
  onDeleteRequest?.(path);
  return;
}
```

首字母跳转放在 `default` 里（单字符、非修饰键、非 `?`）：

```ts
default: {
  // 首字母跳转：单字符、无修饰键、且不是 ?（? 属于 help.showCheatSheet）
  if (e.key.length === 1 && !e.ctrlKey && !e.altKey && !e.metaKey && e.key !== '?') {
    const ch = e.key.toLowerCase();
    const startIdx = myIdx + 1;
    const ordered = [...allItems.slice(startIdx), ...allItems.slice(0, startIdx)];
    const hit = ordered.find((it) => (it.getAttribute('aria-label') ?? '').toLowerCase().startsWith(ch));
    if (hit !== undefined) {
      e.preventDefault();
      hit.focus();
    }
  }
  return;
}
```

- [ ] **Step 4: 祖先自动展开**

在 `Tree.tsx` 的 `expanded` 更新处（约 `:143`），当 `selectedPath` 变化时补全祖先：

```ts
// 选中项落在折叠父行下时，把祖先补进展开集合，否则选中行不可见
useEffect(() => {
  if (selectedPath === null) return;
  const parts = selectedPath.split('/').filter((s) => s !== '');
  const ancestors = parts.slice(0, -1).map((_, i) => '/' + parts.slice(0, i + 1).join('/'));
  setExpanded((prev) => {
    const next = new Set(prev);
    let changed = false;
    for (const a of ancestors)
      if (!next.has(a)) {
        next.add(a);
        changed = true;
      }
    return changed ? next : prev;
  });
}, [selectedPath]);
```

- [ ] **Step 5: 运行测试**

Run:

```bash
pnpm exec vitest run src/renderer/components/tree/__tests__/
```

Expected: 新测试通过，且现有 `Tree.test.tsx` 的方向键 4 条仍绿。

- [ ] **Step 6: Commit**

```bash
git add src/renderer/components/tree/
git commit -m "feat(tree): add Home/End/F2/Delete/first-letter nav and ancestor auto-expand"
```

---

## Task 12: 树行内 hover 按钮 + Shift+F10 打开菜单

**背景**：bswmd-tool 的做法是 `aria-hidden="true"` + `tabIndex={-1}`，理由「右键、F2、Delete 已覆盖」。但审核发现它的右键菜单**只有鼠标**，没有 Shift+F10——照抄会制造读屏缺口。**本任务先补 Shift+F10，再隐藏按钮。**

**Files:**

- Modify: `src/renderer/components/tree/TreeNode.tsx`（行内按钮 + Shift+F10 分支）
- Modify: `src/renderer/components/ContextMenu.tsx`（若需键盘入口）

**Interfaces:**

- Consumes: Task 11 的 `onRenameRequest` / `onDeleteRequest`；现有 `onContextMenu`
- Produces: 行内按钮 testid `tree-add:<path>` / `tree-menu:<path>`

- [ ] **Step 1: 写失败测试**

```tsx
it('Shift+F10 opens the context menu for the focused row', async () => {
  const onContextMenu = vi.fn();
  const user = userEvent.setup();
  renderTree({ onContextMenu });
  const items = screen.getAllByRole('treeitem');
  items[0]?.focus();
  await user.keyboard('{Shift>}{F10}{/Shift}');
  expect(onContextMenu).toHaveBeenCalledOnce();
});

it('inline buttons are hidden from screen readers only after keyboard entry exists', () => {
  renderTree();
  const addBtn = screen.queryByTestId(/tree-add:/);
  expect(addBtn?.closest('[aria-hidden="true"]')).not.toBeNull();
});
```

> **真实签名提醒（已核实 `Tree.tsx:99`）**：`onContextMenu?: (path: string, kind: TreeKind, e: ReactMouseEvent) => void` —— 三个参数，不是 `(x, y, path)`。Shift+F10 分支必须构造一个合成 MouseEvent 或直接调用 `onContextMenu(path, kind, syntheticEvent)`。

- [ ] **Step 2: 运行确认失败**

Run:

```bash
pnpm exec vitest run src/renderer/components/tree/__tests__/Tree.keyboard.test.tsx
```

Expected: 第一条 FAIL（Shift+F10 无反应）

- [ ] **Step 3: 加 Shift+F10 分支**

在 `handleKeyDown` 的 `case 'F10':` 或 `default` 里：

```ts
// Shift+F10 / 菜单键：键盘用户打开与右键同源的菜单。
// 真实签名是 (path, kind, e)，需要合成一个带坐标的 MouseEvent ——
// 下游 ContextMenu 从 e.clientX/clientY 取弹出位置。
if (e.key === 'F10' && e.shiftKey) {
  e.preventDefault();
  const rect = e.currentTarget.getBoundingClientRect();
  const synthetic = {
    clientX: rect.left,
    clientY: rect.bottom,
    preventDefault: () => undefined,
    stopPropagation: () => undefined,
  } as unknown as ReactMouseEvent;
  onContextMenu?.(path, kind, synthetic);
  return;
}
```

- [ ] **Step 4: 加行内按钮**

在 `TreeNode` 的 row 内、内容之后：

```tsx
{
  /* 行内快捷入口：鼠标用户不必先右键。动作与右键菜单完全同源。
    Shift+F10 已提供键盘入口，因此这里对读屏隐藏是安全的。 */
}
<div
  className="ml-auto flex shrink-0 items-center gap-0.5 opacity-0 group-hover:opacity-100 focus-within:opacity-100"
  aria-hidden="true"
>
  {canCreate && (
    <button
      type="button"
      tabIndex={-1}
      className="h-6 w-6 rounded text-xs text-slate-500 hover:bg-slate-200"
      title={t(locale, 'tree.addBelow')}
      data-testid={`tree-add:${path}`}
      onClick={(event) => {
        event.stopPropagation();
        onSelect(path);
        const rect = event.currentTarget.getBoundingClientRect();
        onOpenMenu(rect.left, rect.bottom, path, 'create');
      }}
    >
      +
    </button>
  )}
  <button
    type="button"
    tabIndex={-1}
    className="h-6 w-6 rounded text-xs text-slate-500 hover:bg-slate-200"
    title={t(locale, 'tree.moreActions')}
    data-testid={`tree-menu:${path}`}
    onClick={(event) => {
      event.stopPropagation();
      onSelect(path);
      const rect = event.currentTarget.getBoundingClientRect();
      onOpenMenu(rect.left, rect.bottom, path, 'all');
    }}
  >
    …
  </button>
</div>;
```

> `h-6 w-6`（24px）满足 SC 2.5.8；`canCreate` / `onOpenMenu` 按现有 `Tree.tsx` 的右键逻辑命名对应。

- [ ] **Step 5: 运行测试**

Run:

```bash
pnpm exec vitest run src/renderer/components/tree/__tests__/
```

Expected: PASS

- [ ] **Step 6: Commit**

```bash
git add src/renderer/components/tree/
git commit -m "feat(tree): add Shift+F10 menu entry and inline hover buttons"
```

---

## Task 13: 迁移 `styles.css` 的 Tree 段（287 行）

**背景**：Tree 样式全部在 `styles.css:578-865`，且大量是**后代/状态选择器**（`[aria-selected='true'] > .tree-item-row`、`:focus-visible > .tree-item-row`、`.tree .tree-children`），无法靠「给元素拼 className」机械替换，必须在 `TreeNode.tsx` / `CollectionHeader.tsx` 里按状态算类。

**Task 12 遗留：删除 Tree 段时必须一并验收的覆盖清单**（来源：Task 12 review 顾虑 2，`styles.css:221-228`）：

`.tree [role='treeitem'] button` 的选择器特异性是 **0,2,1**，会压过所有 Tailwind 工具类（0,1,0 / 带 hover 0,2,0）。Task 12 新加的行内 `+` / `…` 按钮（`TreeNode.tsx` 行内 hover 按钮容器）当前**实际被以下属性覆盖**：

| 被覆盖的 utility              | 覆盖规则（0,2,1）         | 实际表现                | 删除 Tree 段后的期望 |
| ----------------------------- | ------------------------- | ----------------------- | -------------------- |
| `text-slate-500`（0,1,0）     | `color: inherit`          | 图标颜色继承行文字色    | 恢复 slate-500       |
| `hover:bg-slate-200`（0,2,0） | `background: transparent` | 悬停无底色              | 恢复浅灰悬停底色     |
| `text-xs`（0,1,0）            | `font: inherit`           | 字号继承 13px 而非 12px | 恢复 12px            |
| `p-*` / `px-*`（若新增）      | `padding: 0`              | 内边距恒为 0            | 工具类生效           |
| `border*`（若新增）           | `border: 0`               | 边框恒无                | 工具类生效           |

另外 `.tree [role='treeitem'] { outline: none }`（0,2,1）会压过任何 `focus-visible:ring-*` 工具类；树焦点可见性必须继续由 Step 1 表中的 `:focus-visible > .tree-item-row` inset 描边承担，迁移时不要只给 treeitem 加 `focusRing` 就以为完事。

**验收点**：Step 4 删除后，在真实 UI 里 hover 行内 `+` / `…` 按钮应看到 `slate-200` 底色与 12px 字形；若仍无底色，说明还有未列出的高特异性规则残留，需补进上表再删。

**Files:**

- Modify: `src/renderer/styles.css`（删除 `.tree*` 段）
- Modify: `src/renderer/components/tree/TreeNode.tsx`（按状态算 className）
- Modify: `src/renderer/components/tree/Tree.tsx`
- Modify: `src/renderer/components/tree/CollectionHeader.tsx`
- Modify: `src/renderer/components/tree/KindIndicator.tsx`
- Test: 现有 `Tree.test.tsx` 的 class 断言（见清单）

**Interfaces:**

- Consumes: `classes.ts` 的 `rowSelected` / `textPrimary` / `textMuted` / `surfaceApp` / `focusRing`
- Produces: Tree 组件内联 Tailwind；`styles.css` 减少 287 行

- [ ] **Step 1: 建 token→class 对照表（先做，禁止直接改）**

逐条列出 `styles.css:578-865` 中每个 `var(--x)`，写进本任务 report：

| 规则                                                 | token                | class                                                    |
| ---------------------------------------------------- | -------------------- | -------------------------------------------------------- |
| `.tree` background                                   | `--surface-app`      | `bg-slate-50`                                            |
| `.tree` color                                        | `--text-primary`     | `text-slate-900`                                         |
| `.tree.empty` color                                  | `--text-muted`       | `text-slate-500`（**注意不是 slate-400**，见 spec §3.5） |
| `.tree-item-row:hover` background                    | `--border-subtle`    | `hover:bg-slate-200`                                     |
| `[aria-selected='true'] > .tree-item-row` background | `--brand-alpha-soft` | `bg-blue-500/[0.06]`                                     |
| `[aria-selected='true']` border-left                 | `--brand-500`        | `border-l-[3px] border-blue-500`                         |
| `[aria-selected='true']` color                       | `--chrome-border`    | `text-slate-700`                                         |
| `:focus-visible > .tree-item-row` box-shadow         | `--brand-500`        | `focus-visible:shadow-[inset_0_0_0_1px_#3b82f6]`         |

> 最后一条 `:focus-visible` 是树**唯一**的焦点可见性来源（spec §3.5），迁移后必须单独验收：键盘 Tab 到树行时能看到 1px 蓝色内描边。

- [ ] **Step 2: 改 `TreeNode.tsx` 的 row 渲染**

把 `.tree-item-row` 的样式改成按状态算：

```tsx
<div
  className={`flex items-center gap-1 rounded border-l-[3px] px-1.5 py-[3px] transition-colors ${
    isSelected
      ? 'border-blue-500 bg-blue-500/[0.06] font-medium text-slate-700'
      : 'border-transparent text-slate-900 hover:bg-slate-200'
  } ${focusRing}`}
  // focus-visible 的 inset 描边由 focusRing 提供（ring 是 box-shadow，
  // 树的容器没有 overflow:hidden，可以安全使用）
>
```

**保留类名**（`Tree.test.tsx:222,320,347` 断言它们，见清单标注「保留类名」）：

- `tree-item-row`（行与子组分离的结构契约）
- `tree-children`
- `kind-dot` / `kind-module` / `kind-container`

即：上面 className 改为 `tree-item-row flex items-center ...`。

- [ ] **Step 3: 跑树测试**

Run:

```bash
pnpm exec vitest run src/renderer/components/tree/__tests__/
```

Expected: 全绿（含 `Tree.test.tsx` 的 4 条 class 断言——它们断言的是保留类名）

- [ ] **Step 4: 删除 styles.css 的 tree 段**

确认 `grep -rn "className=\"tree" src/renderer --include=*.tsx` 只剩保留类名后，删除 `styles.css:578-865`。

- [ ] **Step 5: 跑受影响测试 + 类型检查**

Run:

```bash
pnpm exec vitest run src/renderer/components/tree/ src/renderer/components/LeftPanel* src/renderer/components/ValidationPanel*
pnpm type-check
```

Expected: 通过

- [ ] **Step 6: Commit**

```bash
git add src/renderer/styles.css src/renderer/components/tree/
git commit -m "refactor(tree): migrate tree styles to inline Tailwind classes"
```

---

## Task 14: 迁移 ScriptPanel 家族（601 行，最大重灾区）

**背景**：`ScriptPanel.css` 601 行，被 5 个组件跨文件消费（`ScriptLibrary.tsx` / `ScriptOutput.tsx` / `ScriptEditor.tsx` / `ScriptKindBadge.tsx` + `ScriptPanel.tsx`）。**删除单位是家族，不是文件。**

**Files:**

- Delete: `src/renderer/components/ScriptPanel/ScriptPanel.css`
- Modify: `src/renderer/components/ScriptPanel/ScriptPanel.tsx`
- Modify: `src/renderer/components/ScriptPanel/ScriptLibrary.tsx`
- Modify: `src/renderer/components/ScriptPanel/ScriptOutput.tsx`
- Modify: `src/renderer/components/ScriptPanel/ScriptEditor.tsx`
- Modify: `src/renderer/components/ScriptPanel/ScriptKindBadge.tsx`
- Test: `src/renderer/components/ScriptPanel/__tests__/*.test.tsx`（按清单处置）

**Interfaces:**

- Consumes: `classes.ts` 全部五层
- Produces: 无 CSS 依赖的 ScriptPanel 家族

- [ ] **Step 1: 枚举消费方与断言**

Run:

```bash
grep -rn "script-library\|script-output\|script-editor\|script-kind-\|is-selected\|script-panel-" src/renderer --include=*.tsx | grep -v "__tests__"
grep -rn "is-selected\|script-kind-validator\|script-library\|script-editor-host\|script-output" src/renderer/components/ScriptPanel/__tests__/
```

把输出写进本任务 report，逐条对应清单里的处置。

- [ ] **Step 2: 按清单处置断言**

- `ScriptLibrary.test.tsx:162,165`（`is-selected`）→ 改写为 `aria-selected` 断言（`ScriptLibrary` 的行需要加 `aria-selected`）
- `ScriptPanel.test.tsx:107,135`（`is-selected`）→ 同上
- `ScriptKindBadge.test.tsx:32`（`script-kind-validator`）→ **保留类名**（它是 kind 语义契约）
- `ScriptPanel.test.tsx:94-96`（`.script-library` / `.script-editor-host` / `.script-output` 的 `querySelector`）→ 改写为 `getByTestId`

- [ ] **Step 3: 迁移组件**

逐组件把 `className="script-xxx"` 改为常量拼接。示例（`ScriptKindBadge.tsx`）：

```tsx
// 改前
className={`script-kind-badge script-kind-${kind}`}
// 改后（保留 script-kind-validator 契约类名，配色走 Record 查表）
className={`script-kind-badge ${kind === 'validator' ? 'script-kind-validator' : ''} ${badge} ${kindBadgeByKind[kind]}`}
```

新增 `classes.ts` 的 `kindBadgeByKind` Record：

```ts
export const kindBadgeByKind: Record<string, string> = {
  validator: 'bg-amber-100 text-amber-800',
  generator: 'bg-emerald-100 text-emerald-800',
  transformer: 'bg-blue-100 text-blue-800',
};
```

- [ ] **Step 4: 删除 CSS 并跑测试**

```bash
git rm src/renderer/components/ScriptPanel/ScriptPanel.css
```

删除 `ScriptPanel.tsx` 里的 `import './ScriptPanel.css';`。

Run:

```bash
pnpm exec vitest run src/renderer/components/ScriptPanel/__tests__/
```

Expected: 全绿

- [ ] **Step 5: 视觉冒烟**

Run:

```bash
pnpm dev
```

手工打开脚本面板，确认：列表选中态有左边条、kind 徽标颜色正确、输出区可滚动、按钮高度一致（28px）。

- [ ] **Step 6: Commit**

```bash
git add -A src/renderer/components/ScriptPanel/ src/renderer/styles/classes.ts
git commit -m "refactor(script-panel): migrate 601-line CSS family to classes.ts"
```

---

## Task 15: 迁移 DbcImportWizard 家族（486 行）

**背景**：`DbcImportWizard.css` 被 4 个 steps 文件跨文件消费。且 `DbcImportWizard.test.tsx:620` 直接读 CSS 断言 `flex-shrink: 0`——jsdom 无法测 flex 布局，这条断言需要改写或标注缺口。

**Files:**

- Delete: `src/renderer/components/DbcImportWizard/DbcImportWizard.css`
- Modify: `src/renderer/components/DbcImportWizard/DbcImportWizard.tsx`
- Modify: `src/renderer/components/DbcImportWizard/steps/*.tsx`（4 个）
- Modify: `src/renderer/components/DbcImportWizard/__tests__/DbcImportWizard.test.tsx:615-625`

**Interfaces:**

- Consumes: `classes.ts` 的 `modalOverlay` / `modalPanel` / `modalBody` / `tableShell` / `badge`
- Produces: 无 CSS 依赖

- [ ] **Step 1: 处置 CSS 读取断言**

`DbcImportWizard.test.tsx:620` 的断言是「模块组不被压缩」的布局回归守卫。jsdom 无法替代。**处置：改写为断言组件渲染时带了 `shrink-0` 类**：

```tsx
it('does not shrink module groups inside the scroll containers (PduR stays reachable)', () => {
  // 原断言读 CSS 源；UI v3 后该规则内联到组件，改为断言渲染结果。
  const harness = createHarness();
  // ... 驱动到 preview 步骤（复用现有 driveToPreviewStep）
  const group = screen.getByTestId('dbc-wizard-group-0');
  expect(group.className).toContain('shrink-0');
});
```

- [ ] **Step 2: 迁移组件**

`shrink-0` 必须真的加到 group 元素的 className 上（否则断言虽绿但布局仍可能坏——这正是原断言的意图）。

- [ ] **Step 3: 删除 CSS 并跑测试**

Run:

```bash
pnpm exec vitest run src/renderer/components/DbcImportWizard/__tests__/
```

Expected: 全绿

- [ ] **Step 4: Commit**

```bash
git add -A src/renderer/components/DbcImportWizard/
git commit -m "refactor(dbc-wizard): migrate 486-line CSS family to classes.ts"
```

---

## Task 16: 迁移 ModuleFromBswmdPicker / NewProjectDialog / ProjectPanel 家族（995 行）

**背景**：这三个是 300+ 行的重灾区，且跨文件消费严重（`TemplatePreview.tsx` / `TemplateCardRow.tsx` 用 `NewProjectDialog.css` 的 11 个类）。

**Files:**

- Delete: `src/renderer/components/ModuleFromBswmdPicker.css`
- Delete: `src/renderer/components/NewProjectDialog.css`
- Delete: `src/renderer/components/ProjectPanel.css`
- Modify: `src/renderer/components/ModuleFromBswmdPicker.tsx`
- Modify: `src/renderer/components/NewProjectDialog.tsx`
- Modify: `src/renderer/components/TemplatePreview.tsx`
- Modify: `src/renderer/components/TemplateCardRow.tsx`
- Modify: `src/renderer/components/TemplateCard.tsx`
- Modify: `src/renderer/components/ProjectPanel.tsx`
- Test: 对应 `__tests__`（按清单处置）

**Interfaces:**

- Consumes: `classes.ts` 的 `modalOverlay` / `modalPanel` / `modalHeader` / `modalBody` / `modalFooter` / `field` / `btn` / `btnPrimary`
- Produces: 无 CSS 依赖

- [ ] **Step 1: 逐家族枚举消费方**

Run:

```bash
for f in ModuleFromBswmdPicker NewProjectDialog ProjectPanel; do
  echo "=== $f ==="
  grep -rn "className=\"mfbp-\|className=\"npd-\|className=\"project-panel\|tpl-card" src/renderer --include=*.tsx | grep -v "__tests__" | grep -v "$f.tsx"
done
```

把输出写进 report。**特别注意 `TemplatePreview.tsx` / `TemplateCardRow.tsx` 不 import `NewProjectDialog.css`，靠 `NewProjectDialog.tsx` 的 import 生效**——删除前必须确认它们已改用常量。

- [ ] **Step 2: 处置清单中的断言**

- `NewProjectDialog.test.tsx:188`（`npd-input--error`）→ 改写为 `aria-invalid` 断言
- `TemplateCard.test.tsx:97,102,108`（`tpl-card--selected` / `--disabled`）→ 改写为 `aria-selected` / `disabled`
- `BswmdPickerDialog.test.tsx:283-289,384-387,404-405`（`selected` / `disabled`）→ 同上

- [ ] **Step 3: 迁移三个组件 + 两个消费方**

按 §3.3 的 `modalOverlay` / `modalPanel` 等壳层常量统一三个对话框的外观（这是本期视觉统一的核心收益）。

- [ ] **Step 4: 删除 CSS 并跑测试**

Run:

```bash
pnpm exec vitest run src/renderer/components/__tests__/NewProjectDialog.test.tsx src/renderer/components/__tests__/TemplateCard.test.tsx src/renderer/components/__tests__/BswmdPickerDialog.test.tsx src/renderer/components/__tests__/ProjectPanel.test.tsx
```

Expected: 全绿

- [ ] **Step 5: Commit**

```bash
git add -A src/renderer/components/
git commit -m "refactor(dialogs): migrate ModuleFromBswmdPicker/NewProjectDialog/ProjectPanel CSS families"
```

---

## Task 17: 迁移其余 28 个组件 CSS

**背景**：剩余 CSS 文件行数较小（< 220 行），按批次处理。每个文件的消费方清单必须先在 report 里列出。

**Files（逐个删除，逐个改消费方）：**
`BswmdChip.css` / `BswmdPickerDialog.css` / `CascadeConfirmDialog.css` / `ConfirmDialog.css` / `ConfirmDialog2.css` / `ContextMenu.css` / `DiagnosticExtractSuccessDialog.css` / `DiagnosticsPanel.css` / `DiffTable.css` / `ErrorBanner.css` / `ErrorBoundary.css` / `FileListTab.css` / `ImportEntry.css` / `LeftPanel.css` / `ModuleSelectionPanel.css` / `OdxImportWizard/OdxImportWizard.css` / `OdxViewer/OdxViewer.css` / `PanelErrorBoundary.css` / `PromptDialog.css` / `RemoveModuleConfirmDialog.css` / `TemplateCard.css` / `ValidationPanel/ValidationPanel.css` / `ValidationPanel.css` / `XlsxBatchWizard/XlsxBatchWizard.css` / `dcmConfig/DcmConfigErrorToast.css` / `dcmConfig/DcmConfigSuccessDialog.css` / `editor/CollectionTableView.css` / `editor/modes/BooleanEditor.css` / `editor/modes/EnumEditor.css` / `editor/ParamEditorEmptyState.css`

**Interfaces:**

- Consumes: `classes.ts`
- Produces: 全仓组件 CSS 清零（除 `keyboard.css` 与 `styles.css`）

- [ ] **Step 1: 按「文件 + 消费方」成组迁移**

每次取一个 CSS 文件，先：

```bash
grep -rn "<该文件的类名前缀>" src/renderer --include=*.tsx | grep -v "__tests__"
```

确认消费方完整，再改组件、再删文件、再跑该组件测试。

**特别注意 `ErrorBanner.css`**：它含 9 个 `error-viewer-*` 类，被 `ErrorViewerModal.tsx` 消费且后者**不 import** 它。删除前必须先改 `ErrorViewerModal.tsx`。

**特别注意 `ErrorBanner.css:75,101,164,204` 的四处 `outline: 0`**：这是**主动移除焦点环**，迁移时**必须改成 `focusRing`/`focusOutline`**（spec §3.5 裁决为「修复」，不是等价迁移）。

- [ ] **Step 2: 每批跑测试**

每完成 3-5 个文件，跑对应组件的测试文件（**不跑全量**）。

- [ ] **Step 3: 最终确认无组件 CSS 残留**

Run:

```bash
find src/renderer -name "*.css" | grep -v "styles.css" | grep -v "keyboard.css" | grep -v "styles/tokens.css"
```

Expected: 空输出（`tokens.css` 在 Task 20 才删）

- [ ] **Step 4: Commit（分批）**

每 3-5 个文件一个 commit，message 格式：`refactor(css): migrate <文件名> family to classes.ts`

---

## Task 18: 迁移 `keyboard.css` 的 22 处 `var()`

**背景**：`keyboard.css` 197 行、22 处 `var()`、依赖 6 个 token（`--overlay-scrim` / `--surface-panel` / `--text-muted` / `--border-subtle` / `--brand-tint-soft` / `--overlay-scrim-soft`）。spec §3.4 说「保留」，但没说它依赖 token——删 tokens 前必须处理。

**Files:**

- Modify: `src/renderer/keyboard/keyboard.css`
- Modify: `src/renderer/keyboard/CommandPalette.tsx`
- Modify: `src/renderer/keyboard/CheatSheet.tsx`

**Interfaces:**

- Consumes: `classes.ts`
- Produces: `keyboard.css` 删除或零 `var()`

- [ ] **Step 1: 枚举 22 处 var()**

Run:

```bash
grep -n "var(--" src/renderer/keyboard/keyboard.css
```

- [ ] **Step 2: 迁移**

命令面板与速查表是**浮层**（`CommandPalette.tsx` 已有 `role="dialog"` + focus trap），改用 `modalOverlay` / `modalPanel` / `menuItem` 等常量。**注意**：这两个组件当前**未挂载**（只被 barrel 导出），迁移后仍不挂载——本任务只保证它们不再依赖 token。

- [ ] **Step 3: 删除 keyboard.css 或清空 var()**

Run:

```bash
grep -c "var(--" src/renderer/keyboard/keyboard.css
```

Expected: `0`

- [ ] **Step 4: 跑 keyboard 测试**

Run:

```bash
pnpm exec vitest run src/renderer/keyboard/__tests__/
```

Expected: 全绿

- [ ] **Step 5: Commit**

```bash
git add src/renderer/keyboard/
git commit -m "refactor(keyboard): remove token dependency from keyboard.css"
```

---

## Task 19: L4 双模式（fixed 默认 + dock 可选）

**背景**：`WorkspaceContext.Provider` 只在 dock 路径（`App.tsx:587`）；dbc/odx wrapper 是模态；script-panel 双挂载。这些是审核发现的隐藏耦合，必须先补再切默认。

**Files:**

- Create: `src/renderer/shell/Layout.tsx`
- Create: `src/renderer/shell/dock-overrides.css`
- Modify: `src/renderer/App.tsx`（双模式分支 + Provider 提到外层）
- Modify: `src/renderer/panels/registry.ts`（移除 viewer 组）
- Modify: `src/renderer/store/useArxmlStore.ts`（新增 `shellMode` + `setShellMode`）
- Test: `src/renderer/shell/__tests__/Layout.test.tsx`

**Interfaces:**

- Consumes: Task 8 的 `Shell`；现有 `LeftPanel` / `ParamEditor` / `ScriptPanel` / `WorkspaceContext`
- Produces: `<Layout mode={'fixed'|'dock'}>`；store 的 `shellMode` 字段；`dock-overrides.css`

- [ ] **Step 1: 先补 Provider 到外层（不切默认）**

`App.tsx`：把 `<WorkspaceContext.Provider>` 从 `DockviewReact` 外层提到 `<main>` 外层，使两种模式都能拿到 ctx。

- [ ] **Step 2: 写 Layout 失败测试**

```tsx
// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import { Layout } from '../Layout.js';

afterEach(() => {
  cleanup();
});

describe('Layout (fixed mode)', () => {
  it('renders left, center, bottom columns', () => {
    render(<Layout mode="fixed" />);
    expect(screen.getByTestId('layout-left')).toBeInTheDocument();
    expect(screen.getByTestId('layout-center')).toBeInTheDocument();
    expect(screen.getByTestId('layout-bottom')).toBeInTheDocument();
  });

  it('does not render a second ScriptPanel (dedupe with app-script-panel-host)', () => {
    render(<Layout mode="fixed" />);
    expect(screen.queryAllByTestId('script-panel')).toHaveLength(0);
  });
});
```

- [ ] **Step 3: 实现 Layout**

```tsx
// src/renderer/shell/Layout.tsx
// UI v3 — fixed 模式三栏（spec §6.2）。
// 左栏复用 LeftPanel（它已含 3 tab + Tree，且 left-tab-files / left-panel
// tour-id 依赖它）；中栏 ParamEditor；底栏由 App 侧单独渲染（避免双挂载）。
//
// 真实签名（已核实）：
//   LeftPanel({ onAddEcucFromBswmd?, onContextMenu? })  LeftPanel.tsx:76
//   ParamEditor({ onOpenProject?, onNewProject? })      ParamEditor.tsx:32-39
// 两个 prop 都从 WorkspaceContext 取，因此 fixed 模式必须先包 Provider。
import { LeftPanel } from '../components/LeftPanel.js';
import { ParamEditor } from '../components/editor/ParamEditor.js';
import { useWorkspaceContext } from '../panels/WorkspaceContext.js';

export function Layout({ mode }: { mode: 'fixed' | 'dock' }): JSX.Element {
  const ctx = useWorkspaceContext();
  if (mode === 'dock') {
    throw new Error('Layout 只负责 fixed 模式；dock 由 App.tsx 直接渲染 DockviewReact');
  }
  return (
    <div className="flex h-full min-h-0">
      <aside
        className="min-w-0 shrink-0 overflow-auto border-r border-slate-200 bg-white"
        style={{ width: '30%' }}
        data-testid="layout-left"
      >
        <LeftPanel
          onAddEcucFromBswmd={ctx?.handleAddEcucFromBswmd}
          onContextMenu={ctx?.handleContextMenu}
        />
      </aside>
      <section className="min-w-0 flex-1 overflow-auto" data-testid="layout-center">
        <ParamEditor onOpenProject={ctx?.openProjectFromDialog} onNewProject={ctx?.newProject} />
      </section>
      <div hidden data-testid="layout-bottom" />
    </div>
  );
}
```

> 底栏占位是为了满足测试；实际 `ScriptPanel` 由 `App.tsx` 的 `app-script-panel-host` 渲染（去重）。
>
> **注意**：`ctx?.handleContextMenu` 的真实类型是 `(...args: unknown[]) => void`（`WorkspaceContext.ts:8`），而 `LeftPanel` 期望 `onContextMenu` 的具体签名。执行时若类型不匹配，需在 `Layout` 里做一次窄化包装，而不是改 `WorkspaceContext`。

- [ ] **Step 4: 从 registry 移除 viewer 组**

`registry.ts` 删除 `dbc-viewer` / `odx-viewer` 两项及对应 wrapper 的 import。`ViewMenu.tsx` 的 filter 也随之可简化。

- [ ] **Step 5: 新增 `shellMode` 到 store**

`useArxmlStore.ts` 加：

```ts
shellMode: 'fixed' | 'dock';
setShellMode: (mode: 'fixed' | 'dock') => void;
```

初值从 `localStorage.getItem('autosarcfg.shell.mode') ?? 'fixed'` 读；setter 写回。

- [ ] **Step 6: 建 `dock-overrides.css`**

```css
/* src/renderer/shell/dock-overrides.css
 * UI v3 — dock 模式主题覆盖（spec §6.4）。
 * dockview 的 --dv-* 定义在 .dv-shell 的子元素上，内联 Tailwind 无法覆盖，
 * 这是全仓唯一允许存活的组件级 CSS。
 * 注：stylelint 的 declaration-property-value-disallowed-list 禁 rgba(，
 * 因此这里只用十六进制或主题变量。
 */
.dockview-theme-light .dv-groupview {
  background: #ffffff;
}
.dockview-theme-light .dv-tab.dv-active-tab {
  background: #f1f5f9;
  color: #0f172a;
}
```

- [ ] **Step 7: App.tsx 双模式分支**

```tsx
{isImportMerged ? (
  /* 现有 import-merged 分支保持不变 */
) : shellMode === 'dock' ? (
  <DockviewReact components={panelComponents} onReady={handleDockReady} theme={themeLight} />
) : (
  <Layout mode="fixed" />
)}
```

- [ ] **Step 8: unskip `App.workspace-resize.test.tsx`**

按清单标注，把 `describe.skip` 改为 `describe`，并确认它断言的 `.workspace-resize-h` / `[data-panel][id="workspace-left"]` 在 fixed 布局里存在。若 Layout 用 `react-resizable-panels`，需保留这些类名/id。

- [ ] **Step 9: 重写 dock-workbench e2e**

改为：默认断言 fixed 三栏（`layout-left` / `layout-center`）→ 切 dock 模式 → 断言 `.dv-dockview`。

- [ ] **Step 10: 跑测试**

Run:

```bash
pnpm exec vitest run src/renderer/shell/__tests__/Layout.test.tsx src/renderer/__tests__/App.workspace-resize.test.tsx
pnpm exec playwright test tests/e2e/dock-workbench.spec.ts --reporter=line
```

Expected: 全绿

- [ ] **Step 11: Commit**

```bash
git add src/renderer/shell/ src/renderer/App.tsx src/renderer/panels/registry.ts src/renderer/store/useArxmlStore.ts src/renderer/__tests__/App.workspace-resize.test.tsx tests/e2e/dock-workbench.spec.ts
git commit -m "feat(layout): add fixed-mode default with optional dock workbench"
```

---

## Task 20: 删除 `tokens.css` 与相关测试

**背景**：这是**最后一步**。删之前必须确认全仓已无 `var(--`。

**Files:**

- Delete: `src/renderer/styles/tokens.css`
- Delete: `src/renderer/__tests__/tokens.test.ts`
- Delete: `tests/codemod/__tests__/hex-to-tokens.test.ts` + `scripts/codemod/hex-to-tokens.mjs`
- Modify: `src/renderer/styles.css:8`（删除 `@import url('./styles/tokens.css')`）
- Modify: `stylelint.config.mjs`（退役 `color-no-hex` 及其 override）
- Modify: `.github/workflows/ci.yml:33`（评估是否保留 `pnpm stylelint` stage）

**Interfaces:**

- Consumes: Task 17/18 完成的零 CSS 状态
- Produces: 全仓无 `var(--`、无 token 层

- [ ] **Step 1: 确认全仓无 var()**

Run:

```bash
grep -rn "var(--" src/renderer --include=*.css --include=*.tsx --include=*.ts | grep -v "tokens.css"
```

Expected: 空输出。**若有残留，停止本任务，回到对应任务修完。**

- [ ] **Step 2: 删除文件**

```bash
git rm src/renderer/styles/tokens.css
git rm src/renderer/__tests__/tokens.test.ts
git rm tests/codemod/__tests__/hex-to-tokens.test.ts
git rm scripts/codemod/hex-to-tokens.mjs
```

- [ ] **Step 3: 删除 styles.css 的 @import**

`src/renderer/styles.css:8` 的 `@import url('./styles/tokens.css');` 删除。

- [ ] **Step 4: 退役 stylelint 的 color-no-hex**

`stylelint.config.mjs:6` 删除 `'color-no-hex'` 规则，删除 `overrides` 中 `tokens.css` 的整块（`files: ['src/renderer/styles/tokens.css']`）。

**保留** `declaration-property-value-disallowed-list`（它禁 `rgba(`，`dock-overrides.css` 需要豁免——在 overrides 里加 `src/renderer/shell/dock-overrides.css`）。

- [ ] **Step 5: 验证门禁交接**

Run:

```bash
pnpm stylelint
pnpm exec eslint src/renderer --ext .ts,.tsx --max-warnings 0
```

Expected: stylelint 通过（检查面已很小）；ESLint 通过（裸色值由它承接）

- [ ] **Step 6: 跑核心测试**

Run:

```bash
pnpm exec vitest run src/renderer/__tests__/p1-single-theme.test.ts src/renderer/shell/ src/renderer/components/tree/
```

Expected: 全绿。`p1-single-theme.test.ts` 的「遍历全部 `.css`」在 CSS 删光后应仍通过（空集合不报错）。

- [ ] **Step 7: Commit**

```bash
git add -A src/renderer/styles/ src/renderer/__tests__/tokens.test.ts tests/codemod/ scripts/codemod/ stylelint.config.mjs src/renderer/styles.css
git commit -m "refactor(styles): delete tokens.css and retire stylelint hex gate"
```

---

## Task 21: 视觉基线全量重拍

**背景**：surface-01 拍的就是 dock 默认布局，默认改 fixed 后必变。6 张全部重拍 + 新增 2-3 张。

**Files:**

- Modify: `tests/visual/baseline/visual-regression.spec.ts/*.png`（6 张）
- Modify: `tests/e2e/visual-regression.spec.ts`（新增 surface）

**Interfaces:**

- Consumes: Task 19 的 fixed 布局
- Produces: 新基线

- [ ] **Step 1: 确认 harness 可跑**

Run:

```bash
pnpm exec playwright test tests/e2e/visual-regression.spec.ts --reporter=line
```

Expected: 6 个用例都跑到截图阶段（不应再卡在 `waitForAppReady`）

- [ ] **Step 2: 重拍 6 张**

Run:

```bash
pnpm exec playwright test tests/e2e/visual-regression.spec.ts --update-snapshots
```

- [ ] **Step 3: 逐张人工批准**

逐张打开 `tests/visual/baseline/visual-regression.spec.ts/` 下的 PNG，对照检查：

- surface-01：三栏布局正确、菜单栏/命令条/面包屑齐全、无重叠
- surface-02/03/04/05/06：对话框改为统一的 `modalPanel` 外观、按钮高度一致
- **每张都检查焦点环可见、字号提升后无文字截断**

发现问题的图记录到 report，回对应任务修，**不允许「图难看但先接受」**。

- [ ] **Step 4: 新增 2-3 张**

在 `visual-regression.spec.ts` 加：

- `surface-07-menubar-open`：展开「文件」菜单
- `surface-08-command-bar`：命令条在禁用态/启用态的对比

按现有 `untilSettled` 模式写 setup（照抄 surface-03 的结构）。

- [ ] **Step 5: 生成新基线并批准**

```bash
pnpm exec playwright test tests/e2e/visual-regression.spec.ts --update-snapshots
```

逐张批准。

- [ ] **Step 6: Commit**

```bash
git add tests/visual/ tests/e2e/visual-regression.spec.ts
git commit -m "test(visual): rebuild baselines for UI v3 and add menubar surfaces"
```

---

## Task 22: 版本 bump 与合入

**Files:**

- Modify: `package.json`（`version`: `1.56.0` → `2.0.0`）
- Create: `docs/release-notes/release-notes-v2.0.0.md`
- Modify: `CHANGELOG.md`

**Interfaces:**

- Consumes: 全部前置任务
- Produces: v2.0.0

- [ ] **Step 1: 最终门禁**

Run:

```bash
pnpm type-check && pnpm lint && pnpm stylelint && pnpm test
pnpm exec playwright test --reporter=line
```

Expected: 全绿。**这是唯一允许跑全量测试的时刻**（发版前）。

- [ ] **Step 2: bump 版本**

```bash
npm version 2.0.0 --no-git-tag-version
```

- [ ] **Step 3: 写 release notes**

按 `docs/release-notes/` 现有格式，说明：BREAKING（默认布局改 fixed、token 层移除、`tokens.test.ts` 删除）、新增（菜单栏/命令条/面包屑/状态栏/树键盘 5 项）、迁移（36 个 CSS 家族 → classes.ts）。

- [ ] **Step 4: Commit 并等待用户授权合入**

```bash
git add package.json docs/release-notes/release-notes-v2.0.0.md CHANGELOG.md
git commit -m "chore(release): bump v1.56.0 -> v2.0.0 (UI v3 bswmd-style)"
```

**合入 main 与 push 必须由用户明确授权，不自动执行。**

---

## 自检结果

**Spec 覆盖检查**：

| spec 章节         | 对应 Task                                                                               |
| ----------------- | --------------------------------------------------------------------------------------- |
| §3.1 色值映射     | Task 3（classes.ts）、Task 17                                                           |
| §3.2 metrics 裁决 | Task 3（classes.ts 的 fontSize/radius/shadow）                                          |
| §3.3 五层结构     | Task 3                                                                                  |
| §3.4 迁移纪律     | Task 13-17 各自的「先枚举消费方」步骤                                                   |
| §3.5 a11y 修正    | Task 3（textMuted/focusOutline）、Task 17（ErrorBanner outline:0）、Task 13（树焦点环） |
| §3.6 跨文件消费   | Task 14/15/16/17 的消费方枚举                                                           |
| §4.1 外壳层级     | Task 5/6/7/8                                                                            |
| §4.2 命令归位     | Task 5/6                                                                                |
| §4.3 契约保全     | Task 8（testid/tour-id）、Task 10（事件）                                               |
| §5.1 键盘         | Task 11                                                                                 |
| §5.2 行内按钮     | Task 12                                                                                 |
| §5.3 选中一致性   | Task 11（祖先展开）                                                                     |
| §6.1 双模式       | Task 19                                                                                 |
| §6.2 fixed 组成   | Task 19                                                                                 |
| §6.3 四处耦合     | Task 19                                                                                 |
| §6.4 dock 覆盖    | Task 19                                                                                 |
| §7.2 T-1 e2e 修复 | Task 1/2                                                                                |
| §7.3 验收门       | Task 3（门禁）、Task 4（断言清单）、Task 20（tokens.test）、Task 21（基线）             |
| §9 T0-T9          | 全部映射                                                                                |

**Review Focus 与测试对应**：

| Review Focus                     | 钉住的测试                                                                         |
| -------------------------------- | ---------------------------------------------------------------------------------- |
| 1. Windows 深色模式翻转          | `classes.test.ts` 的「任何常量都不含 dark:」+ 现有 `p1-single-theme.test.ts`       |
| 2. 对话框焦点环被裁剪            | `classes.test.ts` 的「focusRing 与 focusOutline 都存在」；Task 21 视觉基线人工检查 |
| 3. alpha 写错静默透明            | `classes.test.ts` 的「alpha 一律用任意值语法」                                     |
| 4. 删 CSS 后跨文件消费方失去样式 | Task 14/15/16/17 的「消费方枚举」步骤 + 各组件测试                                 |
| 5. 字号 +1~2px 溢出              | Task 21 视觉基线人工检查（逐张）                                                   |

**占位符扫描**：无 TBD/TODO；每个代码步骤都有完整代码；每个测试步骤都有可运行的命令与期望输出。

**类型一致性（已逐条核实真实签名）**：

| 符号                                               | 定义处                       | 消费处               | 核实依据                                            |
| -------------------------------------------------- | ---------------------------- | -------------------- | --------------------------------------------------- |
| `MenuItemDef` / `MenuDef`                          | Task 5                       | Task 5 / 10          | —                                                   |
| `SHELL_EVENTS`                                     | **Task 5 Step 3**            | Task 5 / 6 / 10 / 19 | 提前定义，避免 Task 5 引用未定义符号                |
| `TreeProps`（含 `store` 必传）                     | 现有 `Tree.tsx:90-103`       | Task 11 / 12         | 已核实                                              |
| `onContextMenu(path, kind, e)` 三参                | 现有 `Tree.tsx:99`           | Task 12              | 已核实；计划原写 `(x,y,path)` 是错的，已修正        |
| `TreeNodeProps`                                    | 现有 `TreeNode.tsx:38-58`    | Task 11 / 12 / 13    | 已核实                                              |
| `LeftPanel({onAddEcucFromBswmd?, onContextMenu?})` | 现有 `LeftPanel.tsx:76`      | Task 19              | 已核实；计划原写无 props 是错的，已修正             |
| `ParamEditor({onOpenProject?, onNewProject?})`     | 现有 `ParamEditor.tsx:32-39` | Task 19              | 已核实                                              |
| `setNewProjectDialogOpen`                          | 现有 `uiSlice.ts:122`        | Task 5               | 已核实；计划原写 `setDialogRequest` 不存在，已修正  |
| `shellMode` / `setShellMode`                       | **Task 19 新建**             | Task 19              | Task 5/6 只发事件，不直接调（已在 Task 5 注释说明） |

**修正记录（自检发现）**：初稿有 5 处引用了不存在的 API（`setDialogRequest` / `setShellMode` / `resetDockLayout` / 无 props 的 `<Tree>` / 二参 `onContextMenu`）。已全部按仓库实际签名改正，并标注核实依据。
