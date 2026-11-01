# v2.0.0 — UI v3: bswmd-tool 风格外壳、token 层退役、fixed 三栏默认

19 个提交（`e2d514b..14eeaa6`）重构整个渲染层视觉与外壳。这是一次 **BREAKING** 大版本。

## 为什么是 BREAKING

三件事改变了用户可见的行为，且没有兼容层：

1. **默认布局从 dockview 改成固定三栏**（spec §6.2）。左侧树、中间参数编辑器、右侧内容，
   用 `react-resizable-panels` 分隔可拖拽。dockview 保留为**可选**工作台，通过
   「视图 → 工作台模式」切换，布局仍持久化在 `autosarcfg.layout.v1`。
2. **token 层完全移除**。`tokens.css`（1040 处 `var()` 的唯一值来源）已删除，
   色值改由 `styles/classes.ts` 的常量表 + 内联 Tailwind 工具类承载。
3. **`tokens.test.ts` / `hex-to-tokens` codemod 删除**。stylelint 的 `color-no-hex`
   规则退役，裸色值改由 ESLint `no-restricted-syntax` 拦截。

## 外壳重写

`AppHeader` 整个拆掉（`48f7565` 该提交整体净减 2169 行：+1358 / −3527；其中 AppHeader 净删 2542、新增 `Shell` 净增 559），换成四段式 `Shell`：

| 区段 | 组件 | 承担 |
|---|---|---|
| 菜单栏 | `AppMenuBar` | 低频、需发现性的命令（文件 / 编辑 / 视图 / 帮助）。WAI-ARIA menubar 语义：`aria-haspopup` / `aria-expanded`、打开后焦点进第一个未禁用项、Escape 与点外部关闭并归还焦点 |
| 命令条 | `CommandBar` | 高频命令，四组：项目 / 定义编辑 / 配置值 / 生成 |
| 面包屑 | `Breadcrumb` | 当前文档 · 选中路径 |
| 状态栏 | `StatusBar` | 状态 / 校验计数 / 路径 / 语言切换 / 版本号（窗口最底部） |

顶栏右侧保留项目 chip（只读展示，关闭项目由文件菜单承担 —— 同一 testid 不能出现两份）。

## 样式工程

**五层常量表** `src/renderer/styles/classes.ts`（约 80 个导出）：

1. 焦点（`focusRing` / `focusOutline` / 树行两种焦点环）
2. 基础控件（`input` / `btn` / `btnPrimary` / `btnGhost` / `btnDanger` / `btnIcon`）
3. 表面与文字（`textPrimary` / `textStrong` / `textSecondary` / `textMuted` / `borderSubtle` …）
4. 语义映射表（`badgeByCategory` / `diagnosticByLevel` / `scriptLogToneByLevel` …）
5. 阶梯（`zIndex` / `shadow` / `radius` / `fontSize`）

**CSS 文件 39 → 2**：只剩 `styles.css`（45 行：`@tailwind` 指令 + 全局重置 +
`prefers-reduced-motion`）与 `shell/dock-overrides.css`（dockview 的 `--dv-*` 主题变量，
内联 Tailwind 覆盖不到，是 spec §6.4 唯一豁免）。组件 CSS 累计删除约 5730 行。

## 树交互补全（L3 键盘可达性）

- `Home` / `End` 跳到首尾行
- 首字母 typeahead 快速定位
- `F2` 重命名容器、`Delete` 删除容器（仅 container 行，模块行走 BSWMD 菜单）
- 祖先节点自动展开
- `Shift+F10` / `ContextMenu` 打开右键菜单
- 行内 hover 按钮（24×24，满足 SC 2.5.8）

## 迁移清单

| 家族 | 原行数 |
|---|---:|
| ScriptPanel | 601 |
| DbcImportWizard | 486 |
| ModuleFromBswmdPicker / NewProjectDialog / ProjectPanel | 995 |
| 树（`styles.css` 内） | 287 |
| 其余 30 个组件 | 3557 |
| tokens / keyboard / codemod | 842 |

## 视觉基线

6 张既有 surface 全部重拍 + 新增 3 张（`surface-07-menubar-open`、
`surface-08-command-bar-disabled` / `-enabled`）。逐张人工批准过程中发现并修复了
3 个产品缺陷：状态栏位置错乱、删除 BSWMD 对话框四选项文字折行、模板卡片标题被
`pr-14` 压折。

## Verification

- **单元测试：3707 passed / 11 skipped / 0 failed**（435 个文件，434 通过 / 1 跳过）—— `6077ee2` 时刻的全量实测值。此后 `e93b136` / `4566343` / `733553e` / `f10fb93` 又各加用例（受影响的 8 个测试文件现共 69 条全绿），全量未重跑，故不写推算值。
- **视觉回归：8/8 passed**，连续两次运行基线稳定（无 `writing actual`）
- `pnpm format:check` / `pnpm stylelint` / `pnpm type-check` / `pnpm build`：全部通过
- `pnpm lint`：**6 errors，均为既有债**，不在本分支引入 ——
  `tests/fixtures/scripts/pduid-uniqueness.js` 与 `wdgif-defaults.js`（v1.15.2 起就存在）
  的 `no-undef`：这两个是 validator 示例脚本，`ctx` 由运行时注入，ESLint 无从知晓。
  本分支 0 次改动这两个文件（`git log <merge-base>..HEAD -- tests/fixtures/scripts/` 为空）。
- e2e 全量未跑（需 display；本机无头环境）。`dock-workbench.spec.ts` 与
  `visual-regression.spec.ts` 已在开发过程中单独跑绿。

## Known Issues

全分支审查确认、本期**明确不修**的三项（都有记录，不是遗漏）：

1. **集合表头（`CollectionHeader`）是键盘死区** —— 它有 `role="treeitem"` 且可被
   ↑/↓ 聚焦，但自身没有 keydown 处理，焦点落上去后方向键被父级 guard 吃掉。
   修它需要设计取舍（补 keydown 转发 vs 从 `focusable` 排除），本期不做。
2. **fixed 模式没有「重置布局」入口** —— 「重置布局」只在 dock 模式可用
   （fixed 下 `dockApiRef` 为 null）。用户把左栏拖窄后无法一键回到 30/70。
   这属于新增功能，不是缺陷。
3. **`classes.ts` 有一批暂无消费者的常量**（6 个通用 Record、`radius`、
   `chromeBg` 系列等）。它们是给后续任务预留的档位定义，删除反而会让下个任务
   重新发明。`useAppHeaderHandlers` 的根级订阅也未精简。

另有 spec 层面的**显式偏差**：字号/圆角未按 §3.2 D7 收敛到标准档位（139 处
保留旧值），裁决与理由记在 spec 的「实施偏差裁决」段。
