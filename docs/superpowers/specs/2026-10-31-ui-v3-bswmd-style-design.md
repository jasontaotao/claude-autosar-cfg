# UI v3 — 对齐 bswmd-tool 视觉与外壳范式

> **Status**: DESIGN rev 2 — 经 4 份独立审核（architect / react-reviewer / a11y-architect / pr-test-analyzer）核实修正
> **Target**: v2.0.0（大版本；默认布局由 dock 改固定三栏 + 废 token 层 = breaking）
> **Baseline**: v1.56.0（HEAD `4891a95`）
> **Spec author**: brainstorming flow (2026-10-31) → rev 2 (2026-11-01)
> **Related**:
>
> - [UI v2 Workbench](2026-08-30-ui-v2-workbench-design.md) — 本期保留其 light 单主题决策，推翻其「Tailwind 双轨共存」与「dock 唯一布局」
> - 参考实现：`D:\claude_proj2\bswmd-tool\packages\app\src\renderer\`

## 0. rev 1 → rev 2 修正摘要

rev 1 的若干核心假设经实测推翻。本版全部按核实结果重写，**不保留被推翻的表述**。

| #   | rev 1 的错误                                                           | 核实结果                                                                                                    | 影响                               |
| --- | ---------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------- | ---------------------------------- |
| E1  | 「200 个 tsx 组件」                                                    | 200 个 `.tsx` 中 **106 个是测试**，非测试组件 **94 个**                                                     | 工作量估算减半                     |
| E2  | 「删 39 个 CSS / 6919 行」                                             | 6919 含 `styles.css`(906)、`keyboard.css`(197)、`tokens.css`(86)。真正要删的组件 CSS 是 **36 个 / 5730 行** | 删除口径修正                       |
| E3  | 「415 个单测文件」                                                     | `pnpm test` 收集 **433 个**（`src/` 415 + `tests/**/__tests__/` 18）                                        | 门禁漏了 `tests/codemod`           |
| E4  | 「13 个 e2e」                                                          | **12 个**                                                                                                   | —                                  |
| E5  | 「视觉基线 `tests/e2e/visual/baseline/`」                              | 实际 `tests/visual/baseline/visual-regression.spec.ts/`                                                     | —                                  |
| E6  | 「`toHaveClass` 0 处 → 视觉重构不会大面积红」                          | **1 处 `toHaveClass`**，但另有 **51 行 BEM className 断言 + 6 处 class 查询 + 3 个读 CSS 源的测试**         | **最严重**：验收门原表述完全站不住 |
| E7  | 「55 token 几乎全是色板同值别名，逐像素等价」                          | 色值 32 个中 27 个精确命中，但 **12 个 metrics token 全部不等价**（字号/间距/圆角/阴影）                    | 视觉不再是「等价迁移」             |
| E8  | `bg-blue-500/12`                                                       | Tailwind v3 opacity 刻度无 12/6，**实测不生成任何 CSS**                                                     | 静默变透明，绕过视觉护栏           |
| E9  | 「`--accent-cyan` → `cyan-*`」等 5 处按名映射                          | 实为 `sky-400` / `red-50` / `red-100` / `red-700` / `green-100`                                             | 按名映射会变色                     |
| E10 | 「T1 删 tokens.css 引用后界面颜色不变」                                | 1039 处 `var()` 唯一值来源，删了界面全灭                                                                    | **出口物理不可达**                 |
| E11 | 「12 个常量表覆盖 94 个组件」                                          | 734 个规则块，12 常量覆盖约 20-25%；参考实现还有 9 个 UI 原语                                               | classes.ts 需五层结构              |
| E12 | 「L1→L2→L3→L4 顺序成立」                                               | `styles.css` 里 Tree 287 行 / AppHeader 440 行的样式，T1 迁移必然先改这些组件                               | L1 与 L2/L3 同批                   |
| E13 | 「e2e 只需重写 dock-workbench」                                        | **e2e 在 HEAD 上 20 pass / 22 fail**，6 个 spec 用错 vite 路径                                              | 需前置 T-1                         |
| E14 | 「`data-tour-id` 4 处」                                                | **5 个 target**；运行时只有 2 个存在                                                                        | 契约口径修正                       |
| E15 | §5.3 引用 `applyChange` / `renameNodeFlow` / `HistoryEntry.beforePath` | 本仓**全部不存在**                                                                                          | 换成真实符号                       |
| E16 | 「L3 补齐键盘导航」（暗示从零）                                        | `TreeNode.tsx:101-167` 已有 ↑↓←→ + Enter/Space                                                              | 实为补 5 项                        |
| E17 | 「双模式共用 wrapper」                                                 | `WorkspaceContext.Provider` 只在 dock 路径；dbc/odx wrapper 是模态；script-panel 双挂载                     | 需 4 处补丁                        |

## 1. 决策记录

| #   | 决策项                            | 结论                                                           | 依据                                                                        |
| --- | --------------------------------- | -------------------------------------------------------------- | --------------------------------------------------------------------------- |
| D1  | 学习范围                          | 视觉外观 + 样式工程结构 + 外壳交互范式                         | 用户选定                                                                    |
| D2  | Dark 主题                         | **只做 light**                                                 | 用户选定；且 `p1-single-theme.test.ts:23-25` 已把「全仓禁 `dark:`」作为门禁 |
| D3  | 布局范式                          | **双模式**：默认固定三栏，dockview 可选                        | 用户选定                                                                    |
| D4  | token 层                          | **完全废掉**                                                   | 用户选定                                                                    |
| D5  | 推进节奏                          | **一次性全量**，单分支单版本                                   | 用户选定                                                                    |
| D6  | AppHeader                         | **替换**（拆掉，建菜单栏 + 命令条）                            | 用户选定                                                                    |
| D7  | **字号档位**（rev 2 新增）        | **采用 Tailwind 标准档位，接受 +1~2px 位移**                   | 见 §3.2                                                                     |
| D8  | **classes.ts 结构**（rev 2 新增） | **五层**，而非照抄 12 常量                                     | 见 §3.3                                                                     |
| D9  | **fixed 模式左栏**（rev 2 新增）  | **复用现有 `LeftPanel`**，不重建                               | 见 §6.2                                                                     |
| D10 | **undo/redo**（rev 2 新增）       | **不在本期**（本仓 `edit.undo`/`edit.redo` 的 `run` 是空实现） | 见 §5.3                                                                     |

## 2. Goals & Non-Goals

### Goals

**L1 视觉常量层**

- 新建 `src/renderer/styles/classes.ts`（五层结构，见 §3.3）
- 删除 36 个组件 CSS（5730 行）+ `tokens.css`（86 行）
- `styles.css` 瘦身至「`@tailwind` 指令 + 全局重置」；`keyboard.css` 保留并迁移其 22 处 `var()`
- 密度向 bswmd-tool 看齐：控件 `h-7`、正文 `text-xs`(12px)、圆角 `rounded-md`(6px)

**L2 外壳**

- `AppMenuBar`（文件/编辑/视图/帮助，文案走 `t()`）
- `CommandBar`（分组命令条）
- `Breadcrumb`（当前文档 · 模块 · 选中节点）
- `StatusBar`（状态 / 校验计数 / 当前路径 / 未保存）
- 窄窗口两侧自动收起（**注意**：与 rev 1 的「Non-Goal: 响应式」冲突，本版明确这是**桌面窗口宽度策略**，不是响应式断点体系）

**L3 树交互**（在现有基础上补 5 项）

- 新增：Home/End、首字母跳转、F2 行内改名、Delete 删除、选中项祖先自动展开
- 保留：现有 ↑↓←→、Enter/Space（`TreeNode.tsx:101-167`）
- 行内 hover 按钮（**前置条件见 §5.2**）

**L4 布局双模式**

- `fixed`（默认）：左 `LeftPanel` | 中 `ParamEditor` | 底 `ScriptPanel`，可拖宽
- `dock`（可选）：沿用现有 `DockviewReact` + `PANEL_REGISTRY`
- 模式持久化 `autosarcfg.shell.mode`

### Non-Goals（全期）

- ❌ **Dark 主题**（D2；且 `p1-single-theme.test.ts` 门禁会拦）
- ❌ **undo/redo 系统**（D10）
- ❌ bswmd-tool 的 worker 架构 / AI Copilot / 插件系统
- ❌ 新增多语言（现有 zh-CN/en 保留）
- ❌ 删除命令面板 / 快捷键速查表（本仓独有能力）
- ❌ 业务逻辑重写

## 3. L1 详细设计

### 3.1 色值映射（核实过的精确表）

**精确命中（27 个，可机械替换）**

| token                                    | 值                            | Tailwind                                |
| ---------------------------------------- | ----------------------------- | --------------------------------------- |
| `--surface-app`                          | `#f8fafc`                     | `bg-slate-50`                           |
| `--surface-panel` / `--surface-elevated` | `#ffffff`                     | `bg-white`                              |
| `--surface-subtle`                       | `#f1f5f9`                     | `bg-slate-100`                          |
| `--brand-500/400/300`                    | `#3b82f6`/`#60a5fa`/`#93c5fd` | `blue-500/400/300`                      |
| `--text-primary`                         | `#0f172a`                     | `text-slate-900`                        |
| `--text-secondary`                       | `#475569`                     | `text-slate-600`                        |
| `--text-muted`                           | `#94a3b8`                     | `text-slate-400` ⚠️ 见 §3.5             |
| `--border-subtle` / `--border-strong`    | `#e2e8f0` / `#cbd5e1`         | `border-slate-200` / `border-slate-300` |
| `--chrome-bg`                            | `#1e293b`                     | `bg-slate-800`                          |
| `--chrome-border`                        | `#334155`                     | `border-slate-700`                      |

**跨色系错配（5 个，按名映射会变色，必须按值映射）**

| token                  | 值        | 实际对应        | 按名映射的错误结果        |
| ---------------------- | --------- | --------------- | ------------------------- |
| `--accent-cyan`        | `#38bdf8` | **`sky-400`**   | `cyan-400` = `#22d3ee`    |
| `--rose-tint`          | `#fef2f2` | **`red-50`**    | `rose-50` = `#fff1f2`     |
| `--rose-tint-strong`   | `#fee2e2` | **`red-100`**   | `rose-100` = `#ffe4e6`    |
| `--accent-rose-strong` | `#b91c1c` | **`red-700`**   | `rose-700` = `#be123c`    |
| `--emerald-tint`       | `#dcfce7` | **`green-100`** | `emerald-100` = `#d1fae5` |

**无 Tailwind 对应（2 个，记入 classes.ts）**

- `--chrome-bg-deep` `#1a1d23` → `chromeDeep`
- `--surface-menu` `#1c2128` → `surfaceMenu`

**alpha 系列（5 个，必须用任意值语法）**

| token                  | 值                      | 正确写法             | **错误写法（静默失效）** |
| ---------------------- | ----------------------- | -------------------- | ------------------------ |
| `--overlay-scrim`      | `rgba(0,0,0,0.5)`       | `bg-black/50`        | —                        |
| `--overlay-scrim-soft` | `rgba(0,0,0,0.2)`       | `bg-black/20`        | —                        |
| `--brand-alpha`        | `rgba(59,130,246,0.12)` | `bg-blue-500/[0.12]` | ❌ `bg-blue-500/12`      |
| `--brand-alpha-soft`   | `rgba(59,130,246,0.06)` | `bg-blue-500/[0.06]` | ❌ `bg-blue-500/6`       |
| `--chrome-hairline`    | `rgba(255,255,255,0.1)` | `border-white/10`    | —                        |

> **实测依据**：仓库自带 Tailwind CLI 对 `bg-blue-500/12` 与 `/6` 不生成任何规则；`/[0.12]`、`/[0.06]` 正常。opacity 刻度见 `node_modules/tailwindcss/stubs/config.full.js:703-725`（0/5/10/15/…，无 12、无 6）。

### 3.2 metrics 裁决（D7）

**核心判断：本仓 12 个 metrics token 与 Tailwind 全部不等价。这里不做等价迁移，而是向 bswmd-tool 的密度看齐。**

| 类别 | 本仓                                    | Tailwind                         | 裁决                                                                                      |
| ---- | --------------------------------------- | -------------------------------- | ----------------------------------------------------------------------------------------- |
| 字号 | 11/12/13/14/16px                        | 12/14/16/18/20px                 | **采用 Tailwind 标准档位**（`text-xs`=12, `text-sm`=14, `text-base`=16, `text-lg`=18）    |
| 间距 | 4/6/8/12/16px                           | 4/8/12/16/20px（`1.5`=6）        | **精确映射**：`--space-1→1`、`--space-2→1.5`、`--space-3→2`、`--space-4→3`、`--space-5→4` |
| 圆角 | 4/6/10px                                | 4/6/8px（`rounded`/`-md`/`-lg`） | `4→rounded`、`6→rounded-md`、**`10→rounded-lg`(8px，接受 -2px)**                          |
| 阴影 | 3 个 token（**消费者 0**）+ 12 种硬编码 | `shadow-sm/md/lg`                | 收敛到 3 档；12 种硬编码逐个映射，不追求等价                                              |

**字号为什么接受位移**：本仓实际字号分布为 11px(43 处)、12px(52)、13px(44)、10px(18)。采用标准档位后，11→12、13→14 合并收敛。这正是「字号从 15 种收敛到 5 档」的必然结果，且 **bswmd-tool 本身就用标准档位**——保 11px 反而更不像它。位移通过视觉基线逐张验收，不做像素级兜底。

**代价（必须记入风险）**：+1px 会让紧凑布局（对话框页脚、表格行、状态栏）可能溢出，视觉验收时逐张检查。

> **实施偏差裁决（2026-11-01，最终审查 #4）**：本分支**未落实**字号/圆角收敛。
> 实测（排除 `classes.ts`）组件里仍有 139 处任意字号（`text-[11px]` 61、
> `text-[13px]` 43、`text-[10px]` 19、`text-[14px]` 6、`text-[9px]` 5、
> `text-[15px]` 2、`text-[32px]`/`[22px]`/`[18px]` 各 1）与 23 处任意圆角。
> Task 17 的迁移是**按旧值 1:1 抄**（`text-[11px]` 而非 `text-xs`），
> 保住了逐像素等价，但放弃了「15 种 → 5 档」的设计目标。
>
> **裁决：接受该偏差**。理由：字号收敛会改变 139 处渲染结果，需要重拍全部
> 视觉基线并重新人工批准，而此时基线刚定稿；收益（以后改字号只改一处）
> 不足以推翻刚批准的视觉。`classes.ts` 的 `fontSize` / `radius` 常量因此
> 标注为**未强制**（存在但组件普遍不消费），不构成「单一来源」的反例 ——
> 它们是给**新代码**用的档位定义。
>
> **若错**：字号仍是 15 种，后续统一要逐处改；`fontSize` 常量的存在会让人
> 误以为已经收敛。下次做字号统一时应作为一个独立任务，连同基线重拍一起做。

### 3.3 classes.ts 结构（D8）

rev 1 的「12 个常量」实测只能覆盖 734 个规则块中的 20-25%。参考实现的一致性由「12 常量 + 9 个 UI 原语 + 47 处插值」共同撑起，而本仓是它的 2 倍代码量。

**五层结构**（单文件超 300 行即拆目录）：

1. **基础控件层**（对齐参考 12 个，**去掉全部 `dark:`**，补 `focusOutline`）
   `input` / `btn` / `btnPrimary` / `btnGhost` / `btnDanger` / `sectionTitle` / `menuPanel` / `menuItem` / `groupDivider` / `rowSelected` / `focusRing` / `focusOutline`
   - `rowSelected` 必须含「底 + 3px 左边条 + 字重 500」（现有选中态语义，见 `styles.css:638-643`）
   - `focusRing`（box-shadow 环）会被 `overflow:hidden` 裁剪；对话框内改用 `focusOutline`（保留现有 `outline: 2px solid` 语义）

2. **组件壳层**（参考实现靠 UI 原语解决、rev 1 漏掉的部分——这是 12 常量撑不住的主因）
   `modalOverlay`（16 个 fixed overlay 共用）/ `modalPanel`（12 个 dialog 共用）/ `modalHeader` / `modalFooter` / `modalBody` / `tableShell`（含 `[&_th]:sticky [&_th]:top-0`）/ `badge` / `tab` / `field` / `scrollContainer`

3. **语义色角色层**（让 812 处 `var()` 有按角色的落点，避免组件背色板名）
   `textPrimary` / `textSecondary` / `textMuted` / `borderSubtle` / `borderStrong` / `surfaceApp` / `surfacePanel` / `surfaceSubtle` / `chromeBg` / `chromeDeep` / `chromeBorder` / `brand` / `brandAlpha`

4. **变体 Record 层**（解决 purge；**禁止模板字符串拼类名**）
   `badgeByCategory` / `sourceByKind` / `diagnosticByLevel` / `diffRowBySide` / `toastByClassKey` / `typeBadgeByType`
   现有 37 处插值（如 `badge-${row.category}`、`error-banner--${kind}`）全部改查表。

5. **阶梯层**
   - `zIndex`：现有 15 个值中 14 个 ≥ 9994，Tailwind 默认只有 0-50 → 具名常量 `zModalPicker` / `zCascade` / `zConfirm` / `zNewProject`，值用 `z-[9998]`
   - `shadow` / `radius` / `fontSize`：收敛后的 3 档

**配套要求**：

- 禁止 `dark:`（`p1-single-theme.test.ts` 会拦；`tailwind.config.cjs` 未设 `darkMode`，默认 `media`——照抄参考实现会让 Windows 深色模式整个应用翻转）
- 常量拼接的覆盖语义：本仓未装 `clsx`/`tailwind-merge`。**规范：常量只追加不覆盖**（`${input} min-w-0 flex-1` 这类），若需覆盖则新建常量，禁止 `${btn} h-8`
- `classes.ts` 的 hex 需 ESLint 豁免（`chromeDeep` / `surfaceMenu`）

### 3.4 迁移纪律

1. **逐条对照表先行**：每个 CSS 家族迁移前，先枚举该家族**全部消费方**（含跨文件消费，见 §3.6），写进 task report
2. **无法 1:1 映射的单独裁决**，禁止静默近似
3. **CSS 删除与组件改写必须同一 commit**，且必须**按「家族」而非「文件」**提交——单个 CSS 文件的类常被别的组件消费
4. **`tokens.css` 必须最后删**（见 §7.2 T-2），因为它是 1039 处 `var()` 的唯一值来源
5. **ESLint 裸色值规则**承接 stylelint `color-no-hex`，作用域 `src/renderer/**/*.{ts,tsx}`，豁免 `styles/classes.ts` 与 `Logo.tsx`（现有 `fill="#89b4fa"`/`"#ffffff"`，且 `Logo.test.tsx:52,61` 钉死）

### 3.5 a11y 修正（审核发现，非 rev 1 计划内）

| 问题                                                                                                   | 位置                  | 裁决                                                                                  |
| ------------------------------------------------------------------------------------------------------ | --------------------- | ------------------------------------------------------------------------------------- |
| `--text-muted` `#94a3b8` 在白底对比度 **2.56:1**（低于 WCAG AA 4.5:1），用于树的 kind tag 等正文级信息 | `TreeNode.tsx:249` 等 | 改 `text-slate-500`（4.76:1），**不机械等价**                                         |
| `ErrorBanner.css:75,101,164,204` 四处 `outline: 0` 主动移除焦点环                                      | —                     | 标为**修复**：改用 `focusRing`/`focusOutline`，不做等价迁移                           |
| `styles.css:645-647` 树 `:focus-visible > .tree-item-row` 的 box-shadow 是树唯一焦点指示               | —                     | **必须显式保留**，迁移时单独验收                                                      |
| 行内 hover 按钮照抄后约 16-18px，低于 SC 2.5.8（24×24）                                                | —                     | 裁决：`h-6 w-6`（24px），或显式记录豁免                                               |
| `ConfirmDialog` / `CascadeConfirmDialog` / `ErrorViewerModal` 有 `aria-modal` 但**无焦点陷阱**         | —                     | 列为**已知债务**（§8 R9），本期不修，但重排 DialogHost 时不得丢失 `role`/`aria-modal` |

### 3.6 跨文件消费（删除前必须枚举）

实测 146 处「组件用了别的组件 CSS 里定义的类」（排除 `styles.css`）。代表案例：

| 消费方                                                                 | 类定义在                       | 消费方是否 import 该 CSS |
| ---------------------------------------------------------------------- | ------------------------------ | ------------------------ |
| `ErrorViewerModal.tsx:72-202`（9 个 `error-viewer-*`）                 | `ErrorBanner.css:114-202`      | ❌ 不 import             |
| `TemplatePreview.tsx` / `TemplateCardRow.tsx`（11 个 `npd-*`/`tpl-*`） | `NewProjectDialog.css:235-339` | ❌                       |
| `DbcImportWizard/steps/*.tsx`（全部 `dbc-wizard-*`）                   | `DbcImportWizard.css`          | ❌                       |
| `ScriptPanel/ScriptLibrary.tsx` 等 4 个（`script-*-*`）                | `ScriptPanel.css`              | ❌                       |

**因此删除单位是「CSS 家族 + 全部消费方」，不是「CSS 文件」。** T2 的每个 task 必须附消费方清单。

## 4. L2 详细设计

### 4.1 层级

```
AppMenuBar        文件 / 编辑 / 视图 / 帮助
CommandBar        分组：项目 | 定义编辑 | 配置值 | 生成
Breadcrumb        当前文档 · 模块 · 选中节点
StaleFilesBanner  保留
────────────────────────────────────
左栏（可折叠/可拖宽）│ 中栏 │ 底栏（可折叠）
────────────────────────────────────
StatusBar         状态 / 校验计数 / 当前路径 / 未保存
ToastHost / DialogHost
```

### 4.2 命令归位

| 位置     | 承载             | 判据                                                             |
| -------- | ---------------- | ---------------------------------------------------------------- |
| 菜单栏   | 低频、需发现性   | 新建/打开/关闭项目、导入导出、设置、关于、布局模式切换、重置布局 |
| 命令条   | 高频、有前置条件 | 新建模块/容器/参数/引用、撤销/重做、保存、生成                   |
| 顶栏右侧 | 状态展示         | 项目 chip、locale 切换、版本号                                   |

### 4.3 契约保全（最高优先级）

**A. testid / tour-id（rev 1 的 15 项清单不完整，补全如下）**

| 契约                                                                                            | 消费方                               | 备注                                                                                                                |
| ----------------------------------------------------------------------------------------------- | ------------------------------------ | ------------------------------------------------------------------------------------------------------------------- |
| `data-testid="app-header"`                                                                      | 10 个 e2e（12 处）+ 2 个单测（3 处） | 新容器沿用此 id                                                                                                     |
| `data-tour-id`：`app-header` / `left-panel` / `arxml-panel` / `right-pane-content` / `app-save` | tour 5 步                            | **运行时仅 2 个存在**（见 C）                                                                                       |
| AppHeader 子目录 15 个 testid                                                                   | e2e + ViewMenu 单测                  | `btn-save`/`btn-generate`/`btn-view-menu`/`app-project-chip`/`btn-menu-toggle`/`btn-reset-layout`…                  |
| **`components/AppHeader.tsx` 的 13 个菜单项 testid**                                            | **e2e 高频**                         | **rev 1 漏列**：`btn-project-new`(8 处)、`btn-ecuc-from-bswmd`(4)、`btn-stencil-new`(2)、`btn-scripts-toggle`(2) 等 |
| `menu-item-<panelId>` ×9                                                                        | `dock-workbench.spec.ts`             | rev 1 漏列                                                                                                          |
| `data-testid="diagnostics-panel"` / `file-list-tab-*` / `left-tab-files`                        | dock + visual e2e                    | —                                                                                                                   |
| `.dv-dockview` / `.dv-shell` / `dockview-theme-light`                                           | dock e2e（`toHaveClass`）            | 新建的 `dock-overrides.css` 必须以此类为选择器                                                                      |

**B. 结构契约（比 testid 存在性更易被打破）**

- `menu-project-trigger` 必须是**容器**，内部**恰好一个** `button`（4 处 e2e 用 `.locator('button')`）
- `btn-menu-toggle` 是下拉触发器，且 `untilSettled` 用其文本 `'Project'` 作为英文规范态判据（`visual-regression.spec.ts:381-394`）

**C. `data-tour-id` 现状（rev 1 写「4 处」，实为 5 个 target）**

源码 5 处：`AppHeader.tsx:123` / `AppHeaderActionBar.tsx:97` / `LeftPanel.tsx:108` / `ArxmlPanel.tsx:56` / `App.tsx:580`

**运行时只有 2 个存在**（Playwright 实测冷启动）：`app-header` / `app-save`。原因：

- `LeftPanel` 当前**未挂载**（dock 默认布局只渲染 `DockviewReact`）
- `arxml-panel` 在无文档时 `ArxmlPanel` 返回 null
- `right-pane-content` 只在 import-merged 分支

**且 tour 在生产中不可达**：全仓无 `{type:'start'}` 调用者，`TourProvider` 仅 `kind==='running'` 才渲染。

**裁决**：L4 的 fixed 模式挂 `LeftPanel` 后 `left-panel` 会恢复。本期做契约保全（5 个源位置不平移丢），**不做 tour 启动链路**；断言改为「fixed 模式挂载后 `resolveTourTarget() !== null`」，且明确哪些 target 在何种状态下应存在。

## 5. L3 详细设计

### 5.1 键盘导航（现有 + 新增）

| 键            | 现状                                        | 本期                                                                                          |
| ------------- | ------------------------------------------- | --------------------------------------------------------------------------------------------- |
| ↑ / ↓         | ✅ `TreeNode.tsx:130-143`（移动 DOM focus） | 保留；**裁决：不改为「移动选中」**（本仓模型是 roving focus，`treeitem` 各自 `tabIndex={0}`） |
| → / ←         | ✅ `TreeNode.tsx:108-129`                   | 保留                                                                                          |
| Enter / Space | ✅ `TreeNode.tsx:155-161`                   | 保留                                                                                          |
| Home / End    | ❌                                          | **新增**                                                                                      |
| 首字母跳转    | ❌                                          | **新增**（须与 `help.showCheatSheet` 的 `?` 消歧：`?` 不在字母跳转集合内）                    |
| F2            | ❌                                          | **新增**                                                                                      |
| Delete        | ❌                                          | **新增**（走应用内确认）                                                                      |
| 祖先自动展开  | ❌                                          | **新增**（`Tree.tsx:143` 的 `expanded` 是组件内 Set，无祖先补全）                             |

### 5.2 行内按钮（含前置条件）

**rev 1 直接抄了参考实现的 `aria-hidden="true"` + `tabIndex={-1}`。审核指出该做法在参考实现里也有缺口**：它的右键菜单同样只有 `onContextMenu`（鼠标），无 Shift+F10。照抄会把缺陷一起搬进来。

**前置条件（不满足则不得 `aria-hidden`）**：

1. 树支持 `Shift+F10` / `ContextMenu` 键打开同一菜单
2. 菜单打开后焦点进入菜单（本仓 `ContextMenu.tsx:587-591` 已具备）
3. 或：行内按钮保持键盘可达

本期采用 **1 + 2**，满足后再 `aria-hidden`。

### 5.3 选中一致性（换成仓内真实符号）

rev 1 引用的 `applyChange` / `renameNodeFlow` / `HistoryEntry.beforePath` **全仓不存在**。真实符号：

| 行为       | 本仓实现                                                                         |
| ---------- | -------------------------------------------------------------------------------- |
| 改名       | `store/slices/mutationSlice.ts:752` `renameContainer`（只写 `selectedPath`）     |
| 展开键迁移 | `Tree.tsx:133-137` 的 `lastContainerRename` 重映射                               |
| 撤销       | `store/slices/bswmdSlice.ts:384` `undoLastRemoveBswmd`（**单级**，仅移除 BSWMD） |

**裁决（D10）**：通用 undo/redo **不在本期**（`keyboard/shortcuts/edit.ts:17,24` 的 `run` 是空实现）。本期只保证：删模块/改名后 `selectedPath` 与 `expanded` 不悬空。

## 6. L4 详细设计

### 6.1 双模式

| 模式    | 容器                                               | 持久化                              | 默认 |
| ------- | -------------------------------------------------- | ----------------------------------- | ---- |
| `fixed` | `shell/Layout.tsx` 三栏 + `react-resizable-panels` | `autosarcfg.shell.mode` = `'fixed'` | ✅   |
| `dock`  | `DockviewReact` + `PANEL_REGISTRY`                 | `autosarcfg.layout.v1`（沿用）      | —    |

**切换的已知陷阱**：`useDockLayout.ts:34-38` 的 `validatePanelIds` 发现任一未知面板 id 即整份回退默认。若本期从 registry 移除 viewer 组，回 dock 时旧 layout 会静默丢失 → 必须在切换前提示并 `clearLayout`。

### 6.2 fixed 模式组成（D9）

| 区域 | 组件                                 | 理由                                                                                                                             |
| ---- | ------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------- |
| 左栏 | **复用 `LeftPanel`**（3 tab + Tree） | 它已是现成结构；重建四个独立面板会与 `LeftPanel.tsx:224-229` 自带的 Tree 重复，且 `left-tab-files` / `left-panel` tour-id 依赖它 |
| 中栏 | `ParamEditor`                        | 本仓核心编辑面，内容多需中栏宽度                                                                                                 |
| 底栏 | `ScriptPanel`                        | 现状位置                                                                                                                         |
| 右栏 | 无                                   | 本仓无「属性面板」概念（`ParamEditor` 承担）；与 bswmd-tool 的映射差异在此                                                       |

> **与 bswmd-tool 的布局差异是有意的**：它的 Tree 在中栏、PropertyPanel 在右栏；本仓 Tree 与 ParamEditor 强关联（选中树节点即编辑参数），分开会别扭。本期学的是**视觉与外壳**，不是照搬它的栏位分工。

### 6.3 双模式的 4 处隐藏耦合（必须补）

1. **`WorkspaceContext.Provider` 只在 dock 路径**（`App.tsx:587`）。fixed 模式若不包 Provider，9 个 wrapper 全部拿到 null：`ProjectPanelWrapper.tsx:34-35` 的 `onAddEcuc`、`ParamEditorWrapper.tsx:10` 的 `onOpenProject`、`ArxmlTreePanelWrapper.tsx:17-25` 的 `onContextMenu` 全变 undefined → **按钮在、点了没反应，不报错不红测**。
2. **`dbc-viewer` / `odx-viewer` wrapper 渲染的是全窗模态**（`DbcViewerInner.tsx:100` `if (!open) return null`；`DbcViewer.css:18-26` `position: fixed; inset: 0`），且 `ViewMenu.tsx:101` 已过滤掉 `defaultGroup === 'viewer'`——它们在 dock 里本就不可达。**裁决：从 registry 移除 viewer 组，统一走 `App.tsx:615,632` 的根级模态**。
3. **`script-panel` 双挂载**：`App.tsx:598-608` 在 dock 外按 `scriptPanelOpen` 渲染一份，registry 里又有一份。**裁决：fixed 模式只用 `App.tsx` 那份**（`app-script-panel-host` testid 被 `App.panelErrorBoundary.test.tsx:54` 依赖）。
4. **`fixed` 左栏宽度**：`App.workspace-resize.test.tsx` 的 `describe.skip` 断言 `.workspace-resize-h` / `[data-panel][id="workspace-left"]`——unskip 时必须保留这些类名/id。

### 6.4 dock 主题覆盖

`dockview-theme-light` 的约 40 个 `--dv-*` 定义在 `.dv-shell` 的**子元素**上（`dockview.css:1563-1633`），用户 `className` 只落到根元素，继承值会被更近的主题类覆盖 → **薄 CSS 覆盖文件是唯一解**。

**注意**：现有代码**零覆盖**，`shell/dock-overrides.css` 是**新建**（rev 1 误写「保留」）。且该文件写 `rgba(` 会撞 stylelint `declaration-property-value-disallowed-list`（`stylelint.config.mjs:8-10`），需豁免。

## 7. 测试与验收

### 7.1 测试现状（核实过的数字）

| 项                        | 数量                                                                                                                    | 备注                              |
| ------------------------- | ----------------------------------------------------------------------------------------------------------------------- | --------------------------------- |
| `pnpm test` 收集          | **433 文件**（`src/` 415 + `tests/**/__tests__/` 18）                                                                   | rev 1 的 415 漏了 `tests/codemod` |
| e2e spec                  | **12**                                                                                                                  | —                                 |
| 视觉基线                  | 6 张，`tests/visual/baseline/visual-regression.spec.ts/`                                                                | `maxDiffPixelRatio 0.02`          |
| `toHaveClass`             | **1 处**（`dock-workbench.spec.ts:117`）                                                                                | —                                 |
| `className` 内容断言      | **51 行 BEM + 12 行 Tailwind**，15 个文件                                                                               | rev 1 完全漏掉                    |
| `querySelector('.class')` | 6 处                                                                                                                    | —                                 |
| 读 CSS 源文件的测试       | **3 个**：`tokens.test.ts`(51 例)、`DbcImportWizard.test.tsx:620`、`hex-to-tokens.test.ts:230`（`findCssFiles()===38`） | —                                 |
| 全仓 CSS 扫描测试         | `p1-single-theme.test.ts`（遍历全部 `.css` + 禁 `dark:`）                                                               | —                                 |
| skip                      | **8 处**（2 `describe.skip` + 1 `describe.skipIf` + 4 `it.skipIf` + 1 `it.skip`）                                       | rev 1 写 9                        |

### 7.2 T-1：e2e 基线修复（**新增前置阶段，阻塞一切验收**）

**实测 HEAD 上 e2e 为 20 pass / 22 fail / 2 skip。** 不先修，「e2e 全绿」是无法达成的目标。

| 问题                                                                                | 文件                                                                                                                  | 修法                                                                   |
| ----------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------- |
| `/src/renderer/store/...` 是 404（`vite.renderer.config.ts:7` root=`src/renderer`） | `delete-ecuc-module` / `ecuc-from-bswmd` / `import-flow` / `remove-bswmd-from-disk` / `remove-bswmd` / `script-panel` | 改 `/store/...`（参照已修好的 `stencil-wizard` / `visual-regression`） |
| 断言已无对应代码（Sprint 0 遗留）                                                   | `hello-window.spec.ts:5-10`                                                                                           | 删除或重写                                                             |
| 断言 View menu 含 `dbc-viewer`/`odx-viewer`，但 `ViewMenu.tsx:101` 已过滤           | `dock-workbench.spec.ts:22-33`                                                                                        | 改断言（并在 §6.3 移除 viewer 组后彻底重写）                           |
| `waitForAppReady` 等 `left-tab-files`，但 `LeftPanel` 未挂载                        | `visual-regression.spec.ts:65`                                                                                        | 依赖 L4 fixed 模式挂 LeftPanel；T-1 阶段先临时改为等 `app-header`      |

**同时明确**：`scripts/verify.mjs:11` 明写 E2E 默认跳过，`.github/workflows/ci.yml` 6 个 stage **无 e2e job**。因此 **e2e 是人工门，不是 CI 门**。

### 7.3 验收门

1. **单测**：`pnpm test` 收集的 **433 文件全绿**。必须单独处置：
   - `tokens.test.ts`（51 例读 `tokens.css`）→ **删除**（token 层已废）
   - `p1-single-theme.test.ts` → **保留**（它禁 `dark:`，正是 D2 的护栏；但需处理「遍历全部 `.css`」在 CSS 删光后的空转）
   - `hex-to-tokens.test.ts`（`findCssFiles()===38`）→ **删除**（codemod 已成死代码）
   - `DbcImportWizard.test.tsx:620`（读 CSS 断言 `flex-shrink:0`）→ **改写**为 jsdom 可替代的断言，或标记为已知缺口
   - 4 个依赖 `D:/claude_proj2/ClaudeAutosarWorkSpace/` 未入库目录的测试 → 加 `existsSync`/`skipIf` 门控（CI 是 ubuntu，必红）
2. **51 行 BEM className 断言** → 逐条标注「改写成 aria/state 断言」或「随类名删除」；**不允许用「保留原类名」来逃避**
3. **e2e**：T-1 修完后基线为绿；T6 后 `dock-workbench.spec.ts` 重写
4. **视觉基线**：6 张**全量重拍**（surface-01 拍的就是 dock 默认布局，默认改 fixed 后必变）+ 逐张人工批准
5. **门禁**：ESLint 裸色值规则生效，且验证「故意写 `#fff` 会报错」
6. **回滚**：单分支单大版本，整体 revert 到 `4891a95`

### 7.4 「任何红都是真回归」这条判断作废

rev 1 写「测试不查 class，任何红都是真回归」。实测有 51 行 BEM 断言 + 6 处 class 查询 + 3 个读 CSS 的测试——**大部分红是断言过时，不是行为回归**。

新判断标准：**每条红先分类**：

- **A 类（断言过时）**：断言了被删除的 BEM 类名 / CSS 文件内容 / CSS 文件计数 → 改写或删除断言
- **B 类（真回归）**：断言了行为（disabled、aria、回调触发、渲染内容）→ 必须修代码

## 8. 风险

| #   | 风险                                                                                                             | 缓解                                                                |
| --- | ---------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------- |
| R1  | 不可发版期极长；main 的 bugfix 需 cherry-pick                                                                    | 每周 rebase 到 main                                                 |
| R2  | 37807 行无法 code review                                                                                         | 按 task 分 commit，每 commit 可独立 review                          |
| R3  | 视觉验收只能靠人眼（除 6 张基线）                                                                                | 逐层重建基线并逐张批准；新增菜单栏/命令条/面包屑 2-3 张             |
| R4  | **字号 +1~2px 位移导致紧凑布局溢出**                                                                             | 视觉验收逐张检查对话框页脚/表格行/状态栏                            |
| R5  | dock 模式主题无法内联覆盖                                                                                        | `dock-overrides.css`（新建，需 stylelint 豁免）                     |
| R6  | `data-tour-id` 丢失静默失效（退化为居中气泡，显示错配文案）                                                      | §4.3 C 的契约保全 + fixed 模式恢复 LeftPanel                        |
| R7  | ESLint 门禁退役后裸色值回潮                                                                                      | ESLint 规则承接 + 验证「故意违规会报错」                            |
| R8  | `classes.ts` 成为上帝文件                                                                                        | 五层结构，超 300 行拆目录                                           |
| R9  | **`ConfirmDialog` 等有 `aria-modal` 但无焦点陷阱**（已知债务）                                                   | 本期不修，但重排时不得丢失 `role`/`aria-modal`                      |
| R10 | **命令面板/快捷键体系未挂载**（`CommandPalette` 只被 barrel 导出，无渲染；`ShortcutRegistry` 无 keydown 分发器） | 本期不挂载；§5.2 的键盘替代路径改为「Shift+F10 开菜单」，不依赖面板 |
| R11 | **`focusRing`（box-shadow）被 `overflow:hidden` 裁剪**                                                           | 对话框内用 `focusOutline`                                           |

## 9. 实施顺序

| 阶段    | 内容                                                                                                                                                                  | 出口条件                                                                   |
| ------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------- |
| **T-1** | e2e 基线修复（路径/hello-window/dock 断言/left-tab-files）                                                                                                            | 12 个 e2e 基线转绿（人工跑）                                               |
| T0      | 建 `styles/classes.ts`（五层骨架）；ESLint 裸色值规则；skip 8 处归类；测试断言清单（51 行 BEM + 6 处查询 + 3 个读 CSS）                                               | 规则生效且故意违规报错；清单逐条标注处置                                   |
| T1      | 迁移 `styles.css` 的 **AppHeader / Tree / StatusBar / workspace 段**（与 T3/T4/T5 同批）                                                                              | 对应组件已改用 classes.ts                                                  |
| T2      | 36 个组件 CSS 按**家族**迁移（先重灾区：ScriptPanel 601、DbcImportWizard 486、ModuleFromBswmdPicker 344、NewProjectDialog 339、ProjectPanel 312），每家族附消费方清单 | 36 文件删除；断言按 §7.3 处置                                              |
| T3      | `shell/AppMenuBar` + `CommandBar` + `Breadcrumb` + `StatusBar`                                                                                                        | 13 个菜单 testid + 结构契约（§4.3 B）平移；e2e 绿                          |
| T4      | 拆 AppHeader；`app-header` testid 平移                                                                                                                                | 8 个兄弟测试文件（`AppHeader*.test.tsx` 共 10 文件 / 68 it / 1944 行）适配 |
| T5      | L3 补 5 项（Home/End、首字母、F2、Delete、祖先展开）+ 行内按钮（先满足 Shift+F10）                                                                                    | 新增单测；现有 `Tree.test.tsx` 4 条方向键测试保持绿                        |
| T6      | L4 双模式（`shell/Layout.tsx` + Provider 补齐 + 移除 viewer 组 + script-panel 去重 + `dock-overrides.css`）                                                           | `dock-workbench.spec.ts` 重写后绿；`App.workspace-resize.test.tsx` unskip  |
| T7      | 删除 `tokens.css`（**最后一步**）+ `keyboard.css` 的 22 处 `var()` 迁移                                                                                               | `tokens.test.ts` 删除；全仓无 `var(--`                                     |
| T8      | 视觉基线全量重拍 + 逐张人工批准                                                                                                                                       | 6 张 + 新增 2-3 张全部批准                                                 |
| T9      | 版本 bump v2.0.0 + release notes + 合入 main                                                                                                                          | 全门绿                                                                     |

## 10. 与 UI v2 spec 的关系

| UI v2 决策                                            | 本期处置                                                                                                     |
| ----------------------------------------------------- | ------------------------------------------------------------------------------------------------------------ |
| 「light 单主题」Non-Goal                              | **保留**（D2），并由 `p1-single-theme.test.ts` 作为门禁                                                      |
| 「Tailwind 双轨共存」Non-Goal（统一到 tokens 变量层） | **推翻**（D4）                                                                                               |
| 「dock 唯一布局」P3/P4 成果                           | **降级**为可选模式（D3）                                                                                     |
| 「914 处裸色值收敛为 var()」P1 成果                   | **二次收敛**为 Tailwind class（ESLint 承接门禁）                                                             |
| 「Catppuccin 暗色弹窗反转为亮色」P1 成果              | 保留                                                                                                         |
| 「react-resizable-panels 移除」P4 目标                | **重新启用**（fixed 模式需要）。注：该依赖从未从 `package.json` 卸载（`:49` `^4.11.2`），P4 只是不再用它渲染 |
