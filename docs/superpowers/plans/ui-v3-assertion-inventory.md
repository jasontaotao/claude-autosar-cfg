# UI v3 断言处置清单

> 生成：2026-11-01 · 分支 `ui-v3-bswmd-style` · 对应计划 `docs/superpowers/plans/2026-11-01-ui-v3-bswmd-style.md`
> 来源：Task 4 brief Step 1-3 + 实测 grep（行号为当前分支工作区状态）。

**用途**：UI v3 要删除 36 个组件 CSS 文件。删之前，把每一条依赖这些 CSS/BEM 类名的测试断言逐条定性为「**保留类名**」或「**改写/删除断言**」，这样删 CSS 时测试红/绿可区分「断言过时」与「真回归」。

**统计**（实测口径）：

| 类别 | 数量 |
|---|---|
| `className` 断言（`toContain`/`toMatch`/`toBe`/`not.toContain`，含 2 条 `classList.contains` 同义断言） | **65** |
| 自有类名 `querySelector('.x')` 查询 | **6**（另有 8 处 CodeMirror `.cm-*`、4 处 skip 内 `.workspace*`，见 §3） |
| 直接读 CSS 源文件的测试 | **3**（`tokens.test.ts` / `DbcImportWizard.test.tsx` / `hex-to-tokens.test.ts`）+ 1 个保留的 `p1-single-theme.test.ts` |
| `skip` 处置点 | **8** |

复现命令（行号以此为准）：

```bash
grep -rn "className)" src --include=*.test.tsx --include=*.test.ts \
  | grep -E "toContain|toMatch|toBe|not\.toContain"        # 63 行（另 2 条走 classList.contains，见 §1 末两行，共 65）
grep -rn "querySelector('[.]\|querySelector(\"[.]" src --include=*.test.tsx --include=*.test.ts
grep -rnE "\.skip|skipIf" src tests --include=*.test.tsx --include=*.test.ts
```

## 判定标准

- **保留类名**：该断言测的是**结构契约 / 语义载体**（行与子组分离、kind 指示器、kind 徽章）。类名本身就是被测对象，删了测试就测不到同一件事 → 迁移时必须把该 class **显式留在 `className` 字符串里**（与 Tailwind 工具类并列）。
- **不在删除范围，无需处置**：断言测的是 Tailwind 工具类（`text-slate-900`）或单主题护栏（`dark:`），不来自 36 个组件 CSS，删 CSS 不影响它。
- **改写/删除断言**：该断言测的是**视觉状态或样式实现**（`is-selected` / `is-dirty` / `--selected` / `--error` / `--disabled` / 滚动容器类 / 错误态类 / 高亮态类），或元素已有等价的可访问性属性 / `data-testid`。改写目标是 `aria-selected` / `aria-pressed` / `aria-invalid` / `aria-disabled` / `data-dirty` / `aria-current` / `data-highlight` / `data-testid`——**让测试不再依赖样式实现**。

**轨迹文件短名 → 全路径**：

| 短名 | 全路径 |
|---|---|
| `DbcImportWizard.test.tsx` | `src/renderer/components/DbcImportWizard/__tests__/DbcImportWizard.test.tsx` |
| `ParamEditor.test.tsx` | `src/renderer/components/editor/__tests__/ParamEditor.test.tsx` |
| `ScriptKindBadge.test.tsx` / `ScriptLibrary.test.tsx` / `ScriptPanel.test.tsx` / `ScriptEditor.test.tsx` | `src/renderer/components/ScriptPanel/__tests__/` |
| `Tree.test.tsx` | `src/renderer/components/tree/__tests__/Tree.test.tsx` |
| `AppHeader*.test.tsx` / `Bswmd*.test.tsx` / `ErrorBanner.test.tsx` / `Logo.test.tsx` / `NewProjectDialog.test.tsx` / `TemplateCard*.test.tsx` / `LeftPanel.errorBoundary.test.tsx` / `ValidationPanel.test.tsx` | `src/renderer/components/__tests__/`（`ValidationPanel.test.tsx` 同一目录；`LeftPanel.errorBoundary.test.tsx` 同目录） |

**归属 Task 映射**（计划任务号为主，括号内为 brief 别名）：

| 计划 Task | 别名 | 范围 |
|---|---|---|
| Task 9 | T3-AppHeader | 删 AppHeader 组件及其测试 |
| Task 13 | T2-Tree | Tree 样式迁移（保留结构契约类名） |
| Task 14 | T2-ScriptPanel | ScriptPanel 家族（601 行） |
| Task 15 | T2-DbcWizard | DbcImportWizard 家族（486 行） |
| Task 16 | T2-Dialogs | ModuleFromBswmdPicker / NewProjectDialog / ProjectPanel 家族（995 行） |
| Task 17 | — | 其余 28 个组件 CSS（BswmdChip / ErrorBanner / EnumEditor / ValidationPanel / LeftPanel 等） |
| Task 19 | — | L4 双模式（fixed 默认 + dock 可选），处理遗留 skip |
| Task 20 | T7 | 删 `tokens.css` 与相关测试 |

---

## 1. 65 条 `className` 断言

| 文件:行 | 断言 | 类名 | 处置 | 归属 Task | 落点说明 |
|---|---|---|---|---|---|
| `DbcImportWizard.test.tsx:609` | `toContain('dbc-wizard-rows-scroll')` | `dbc-wizard-rows-scroll` | 改写/删除断言 | Task 15 | 元素已有同值 `data-testid="dbc-wizard-rows-scroll"`；删类断言，本 it 的契约（`rowsContainer.contains(commitButton)===false`）保留 |
| `DbcImportWizard.test.tsx:610` | `toContain('dbc-wizard-warnings-scroll')` | `dbc-wizard-warnings-scroll` | 改写/删除断言 | Task 15 | 同上，`data-testid="dbc-wizard-warnings-scroll"` 已覆盖 |
| `ParamEditor.test.tsx:343` | `toMatch(/text-slate-900/)` | `text-slate-900` | 不在删除范围，无需处置 | Task 17（复核） | Tailwind 工具类，不在 36 文件删除范围；明色/单主题契约，迁移后仍须保留该工具类 |
| `ParamEditor.test.tsx:344` | `not.toMatch(/dark:/)` | `dark:` | 不在删除范围，无需处置 | Task 17（复核） | 单主题护栏（spec §9.1），与 `p1-single-theme.test.ts` 同向 |
| `ParamEditor.test.tsx:361` | `toMatch(/text-slate-900/)` | `text-slate-900` | 不在删除范围，无需处置 | Task 17（复核） | integer 输入框明色契约 |
| `ParamEditor.test.tsx:362` | `not.toMatch(/dark:/)` | `dark:` | 不在删除范围，无需处置 | Task 17（复核） | 同上 |
| `ParamEditor.test.tsx:371` | `toMatch(/text-slate-900/)` | `text-slate-900` | 不在删除范围，无需处置 | Task 17（复核） | float 输入框明色契约 |
| `ParamEditor.test.tsx:372` | `not.toMatch(/dark:/)` | `dark:` | 不在删除范围，无需处置 | Task 17（复核） | 同上 |
| `ParamEditor.test.tsx:381` | `toMatch(/text-slate-900/)` | `text-slate-900` | 不在删除范围，无需处置 | Task 17（复核） | string 输入框明色契约 |
| `ParamEditor.test.tsx:382` | `not.toMatch(/dark:/)` | `dark:` | 不在删除范围，无需处置 | Task 17（复核） | 同上 |
| `ParamEditor.test.tsx:391` | `toMatch(/text-slate-900/)` | `text-slate-900` | 不在删除范围，无需处置 | Task 17（复核） | textarea 明色契约 |
| `ParamEditor.test.tsx:392` | `not.toMatch(/dark:/)` | `dark:` | 不在删除范围，无需处置 | Task 17（复核） | 同上 |
| `ParamEditor.test.tsx:408` | `toMatch(/enum-editor/)` | `enum-editor` | 改写/删除断言 | Task 17 | 元素已由 `data-testid="enum-editor-Mode"` 定位；删对 `EnumEditor.css` 样式类的依赖，保留 testid 查询 |
| `ParamEditor.test.tsx:466` | `toMatch(/text-slate-900/)` | `text-slate-900` | 不在删除范围，无需处置 | Task 17（复核） | 11 个 boolean 值 `<td>` 明色契约（循环内断言） |
| `ParamEditor.test.tsx:467` | `not.toMatch(/dark:/)` | `dark:` | 不在删除范围，无需处置 | Task 17（复核） | 同上 |
| `ScriptKindBadge.test.tsx:32` | `toContain('script-kind-validator')` | `script-kind-validator` | 保留类名 | Task 14 | 沿用 Task 14 的历史样式钩子；删 CSS 后为死钩子但无害，计划 Task 14 Step 3 明示保留 |
| `ScriptKindBadge.test.tsx:40` | `toContain('script-kind-transformer')` | `script-kind-transformer` | 保留类名 | Task 14 | 同上（kind 语义本身由 `data-testid` 与可见文本承载） |
| `ScriptKindBadge.test.tsx:48` | `toContain('script-kind-report')` | `script-kind-report` | 保留类名 | Task 14 | 同上 |
| `ScriptKindBadge.test.tsx:56` | `toContain('script-kind-free')` | `script-kind-free` | 保留类名 | Task 14 | 同上 |
| `ScriptLibrary.test.tsx:162` | `toContain('is-selected')` | `is-selected` | 改写/删除断言 | Task 14 | 改写为 `script-select-<id>` 的 `aria-pressed` 断言（`aria-pressed={selectedId === s.id}` 已在 `ScriptLibrary.tsx:122` 输出，**零组件改动**） |
| `ScriptLibrary.test.tsx:165` | `not.toContain('is-selected')` | `is-selected` | 改写/删除断言 | Task 14 | 改写为 `script-select-<id>` 的 `aria-pressed="false"` 断言 |
| `ScriptPanel.test.tsx:107` | `toContain('is-selected')` | `is-selected` | 改写/删除断言 | Task 14 | 改写为 `script-select-<id>` 的 `aria-pressed="true"` 断言（首个脚本自动选中） |
| `ScriptPanel.test.tsx:135` | `toContain('is-selected')` | `is-selected` | 改写/删除断言 | Task 14 | 改写为 `script-select-<id>` 的 `aria-pressed="true"` 断言（切换选中） |
| `Tree.test.tsx:222` | `toContain('tree-item-row')` | `tree-item-row` | 保留类名 | Task 13 | 结构契约：`role=treeitem` 的两个直接块子节点 = 行 + 子组（Sprint 9 #5 回归守卫），计划 Task 13 明示保留 |
| `Tree.test.tsx:223` | `toContain('tree-children')` | `tree-children` | 保留类名 | Task 13 | 结构契约：子组容器（与 `role="group"` 配对断言） |
| `Tree.test.tsx:320` | `toContain('kind-dot')` | `kind-dot` | 保留类名 | Task 13 | kind 指示器契约（形状图标基类） |
| `Tree.test.tsx:321` | `toContain('kind-module')` | `kind-module` | 保留类名 | Task 13 | kind 语义修饰（module 分支） |
| `Tree.test.tsx:347` | `toContain('kind-dot')` | `kind-dot` | 保留类名 | Task 13 | 同上（container 分支） |
| `Tree.test.tsx:348` | `toContain('kind-container')` | `kind-container` | 保留类名 | Task 13 | kind 语义修饰（container 分支） |
| `Tree.test.tsx:578` | `toMatch(/kind-module/)` | `kind-module` | 保留类名 | Task 13 | 提升模块（vendor-fold）走 module 徽标而非 package 的回归守卫 |
| `AppHeader.scripts.test.tsx:116` | `toContain('is-active')` | `is-active` | 改写/删除断言 | Task 9 | 文件随 Task 9 整删；同测试已断言 `aria-pressed="true"`，该契约由新外壳（Task 8/10）的 CommandBar 测试继承 |
| `AppHeader.scripts.test.tsx:144` | `not.toContain('is-active')` | `is-active` | 改写/删除断言 | Task 9 | 同上；`aria-pressed="false"` 已覆盖 |
| `AppHeader.test.tsx:142` | `toContain('app-header')` | `app-header` | 改写/删除断言 | Task 9 | 文件随 Task 9 整删；同行的 `getByTestId('app-header')` 已覆盖身份 |
| `AppHeader.test.tsx:151` | `toContain('app-version')` | `app-version` | 改写/删除断言 | Task 9 | 文件整删；版本号文本断言（`/^v0\.9\.5$/`）已覆盖语义，新版放在 StatusBar（Task 7） |
| `AppHeader.test.tsx:180` | `not.toContain('is-dirty')` | `is-dirty` | 改写/删除断言 | Task 9 | 同 it 已有 `toBeDisabled()` 覆盖禁用态，契约不丢；脏标记本身无独立后续义务，随文件删除即可 |
| `AppHeader.test.tsx:186` | `toContain('is-dirty')` | `is-dirty` | 改写/删除断言 | Task 9 | 同 it 已有 `not.toBeDisabled()` 覆盖启用态，契约不丢；同上，无独立后续义务 |
| `AppHeader.test.tsx:388` | `toContain('is-dirty')` | `is-dirty` | 改写/删除断言 | Task 9（义务改派 Task 6） | Save All 脏标记——**全清单唯一无等价断言**的条目。义务落在 **Task 6（建 CommandBar）**：Task 6 的 brief 需追加「保存按钮在 dirty 时带 `data-dirty="true"`」，并在 Task 6 测试中断言 |
| `AppHeader.test.tsx:399` | `not.toContain('is-dirty')` | `is-dirty` | 改写/删除断言 | Task 9（义务改派 Task 6） | 同上（无脏文档时保存按钮不得带 `data-dirty`），随上一条一起在 Task 6 落实 |
| `AppHeader.test.tsx:749` | `toContain('app-version')` | `app-version` | 改写/删除断言 | Task 9 | 文件整删；`vdev` 回退文本断言已覆盖缺陷意图，迁移到 StatusBar 测试 |
| `BswmdChipRow.test.tsx:44` | `toMatch(/bswmd-chip--selected/)` | `bswmd-chip--selected` | 改写/删除断言 | Task 17 | 改写为 `aria-pressed="true"`（同测试第 45 行已断言，类断言冗余） |
| `BswmdChipRow.test.tsx:47` | `not.toMatch(/bswmd-chip--selected/)` | `bswmd-chip--selected` | 改写/删除断言 | Task 17 | 改写为 `aria-pressed="false"`（第 48 行已断言） |
| `BswmdPickerDialog.test.tsx:283` | `not.toMatch(/selected/)` | `selected`（`bspd-row-selected`） | 改写/删除断言 | Task 16 | 改写为 `aria-selected="false"`（`BswmdPickerDialog.tsx:446` 已输出 `aria-selected`） |
| `BswmdPickerDialog.test.tsx:286` | `toMatch(/selected/)` | `selected`（`bspd-row-selected`） | 改写/删除断言 | Task 16 | 改写为 `aria-selected="true"` |
| `BswmdPickerDialog.test.tsx:289` | `not.toMatch(/selected/)` | `selected`（`bspd-row-selected`） | 改写/删除断言 | Task 16 | 改写为 `aria-selected="false"`（单选互斥） |
| `BswmdPickerDialog.test.tsx:384` | `toMatch(/disabled/)` | `disabled`（`bspd-row-disabled`） | 改写/删除断言 | Task 16 | 上一行已断言 `aria-disabled="true"`；删类断言 |
| `BswmdPickerDialog.test.tsx:387` | `not.toMatch(/selected/)` | `selected`（`bspd-row-selected`） | 改写/删除断言 | Task 16 | 改写为 `aria-selected="false"`（at-max 行点击不选中） |
| `BswmdPickerDialog.test.tsx:404` | `toMatch(/disabled/)` | `disabled`（`bspd-row-disabled`） | 改写/删除断言 | Task 16 | 改写为 `aria-disabled="true"`（空态全部 at-max） |
| `BswmdPickerDialog.test.tsx:405` | `toMatch(/disabled/)` | `disabled`（`bspd-row-disabled`） | 改写/删除断言 | Task 16 | 同上 |
| `ErrorBanner.test.tsx:189` | `toContain(modClass)`（`error-banner--info/success` 参数化） | `error-banner--{kind}` | 改写/删除断言 | Task 17 | kind 是视觉修饰；`ErrorBanner.tsx:124` 对非 error kind 输出 `aria-label`，改写为断言 `aria-label` 含 kind 文案；error kind 则用既有 `role="alert"`/`aria-live` |
| `ErrorBanner.test.tsx:190` | `toContain('error-banner')` | `error-banner` | 改写/删除断言 | Task 17 | 同 it 的 `getByTestId('error-banner')` 已覆盖身份；删类断言 |
| `Logo.test.tsx:39` | `toBe('app-logo')` | `app-logo` | 改写/删除断言 | Task 17 | 精确相等断言锁死默认宿主类名（迁移后会加 Tailwind 工具类）；改为 `expect(host).toHaveClass('app-logo')` 前置 `getByTestId('app-logo')`，或删除——宿主身份 testid 已覆盖 |
| `Logo.test.tsx:45` | `toBe('custom-logo-class')` | `custom-logo-class` | 改写/删除断言 | Task 17 | 测的是 `className` prop 透传（API 契约，须保留）；改成 `toContain('custom-logo-class')`，避免与样式工具类互斥 |
| `NewProjectDialog.test.tsx:188` | `toMatch(/error/)` | `npd-input--error` | 改写/删除断言 | Task 16 | 改写为 `aria-invalid="true"` + 保留既有 `getByTestId('npd-name-error')`；**该属性当前不存在**（`NewProjectDialog.tsx:413-427` 只有 className），改写前须先给输入框加 `aria-invalid` |
| `NewProjectDialog.test.tsx:387` | `toMatch(/tpl-card--selected/)` | `tpl-card--selected` | 改写/删除断言 | Task 16 | 改写为 `aria-pressed="true"`（`TemplateCard.tsx:73` 已输出 `aria-pressed`；注意不是 `aria-selected`） |
| `NewProjectDialog.test.tsx:401` | `toMatch(/tpl-card--selected/)` | `tpl-card--selected` | 改写/删除断言 | Task 16 | 上方：`aria-pressed="true"` |
| `NewProjectDialog.test.tsx:409` | `not.toMatch(/tpl-card--selected/)` | `tpl-card--selected` | 改写/删除断言 | Task 16 | 关闭重开后：`aria-pressed="false"` |
| `TemplateCard.test.tsx:97` | `toMatch(/tpl-card--selected/)` | `tpl-card--selected` | 改写/删除断言 | Task 16 | 改写为 `aria-pressed="true"` |
| `TemplateCard.test.tsx:102` | `not.toMatch(/tpl-card--selected/)` | `tpl-card--selected` | 改写/删除断言 | Task 16 | 改写为 `aria-pressed="false"` |
| `TemplateCard.test.tsx:108` | `toMatch(/tpl-card--disabled/)` | `tpl-card--disabled` | 改写/删除断言 | Task 16 | 下一行已断言 `aria-disabled="true"`；删类断言 |
| `TemplateCardRow.test.tsx:109` | `toMatch(/tpl-card--selected/)` | `tpl-card--selected` | 改写/删除断言 | Task 16 | 改写为 `aria-pressed="true"` |
| `TemplateCardRow.test.tsx:110` | `not.toMatch(/tpl-card--selected/)` | `tpl-card--selected` | 改写/删除断言 | Task 16 | 改写为 `aria-pressed="false"` |
| `TemplateCardRow.test.tsx:122` | `toMatch(/tpl-card--selected/)` | `tpl-card--selected` | 改写/删除断言 | Task 16 | 改写为 `aria-pressed="true"` |
| `TemplateCardRow.test.tsx:131` | `not.toMatch(/tpl-card--selected/)` | `tpl-card--selected` | 改写/删除断言 | Task 16 | 反选（`selectedId=null`）：`aria-pressed="false"` |
| `ValidationPanel.test.tsx:93` | `classList.contains('sws-panel-row-button')`（`buttons.find(...)`） | `sws-panel-row-button` | 改写/删除断言 | Task 17 | 依赖 `ValidationPanel.css:142`。改写为 testid 定位：`screen.getByTestId('sws-panel-row-0').querySelector('button')`（零组件改动），或给行内 `<button>` 加 `data-testid={\`sws-panel-row-action-${i}\`}` 后直接 `getByTestId` |
| `DiffTable.test.tsx:168` | `classList.contains('diff-table-cell-highlight')` | `diff-table-cell-highlight` | 改写/删除断言 | Task 17 | 依赖 `DiffTable.css:58`。高亮态不应由样式类断言 → 组件在行上输出 `data-highlight="true"`（或 `aria-current`，视语义定）后断言该属性；当前 `DiffTable.tsx:81` 只拼 class，需补属性 |

### 汇总

| 处置 | 条数 |
|---|---|
| **保留类名** | **11**（Tree 7 · ScriptKindBadge 4） |
| **不在删除范围，无需处置** | **12**（ParamEditor 明色 `text-slate-900` / 单主题 `dark:` 护栏） |
| **改写/删除断言** | **42** |
| 合计 | 65 |

改写目标分布（42 条，互斥计数）：`aria-pressed` **15** · `aria-selected` **4** · `aria-disabled`/`disabled`/`data-dirty` 6 · `aria-invalid` 1（**需新增属性**） · `aria-label`(kind) 1 · `aria-current`/`data-highlight` 1（**需新增属性**） · testid 定位 1 · 已有 testid/属性覆盖故删类 7 · `className` prop 透传改写 `toContain` 1 · 随组件整删并入新测试 5。

---

## 2. `querySelector('.class')` 类名查询（6 处）

| 文件:行 | 查询 | 类名 | 处置 | 归属 Task | 落点说明 |
|---|---|---|---|---|---|
| `ScriptPanel.test.tsx:94` | `querySelector('.script-library')` | `script-library` | 改写/删除断言 | Task 14 | 改写为 `getByTestId`（需在 `ScriptLibrary` 根 `<section>` 加 `data-testid="script-library"`，计划 Task 14 Step 2 已定） |
| `ScriptPanel.test.tsx:95` | `querySelector('.script-editor-host')` | `script-editor-host` | 改写/删除断言 | Task 14 | 同上，加 `data-testid="script-editor-host"` |
| `ScriptPanel.test.tsx:96` | `querySelector('.script-output')` | `script-output` | 改写/删除断言 | Task 14 | `data-testid="script-output"` 已存在（`ScriptOutput.tsx:38`），直接改 `getByTestId` |
| `LeftPanel.errorBoundary.test.tsx:45` | `querySelector('.left-panel-tree')` | `left-panel-tree` | 改写/删除断言 | Task 17 | 意图是「ValidationPanel 抛错后 Tree 仍在」；给 `LeftPanel.tsx:227` 的容器加 `data-testid="left-panel-tree"`，改 `getByTestId` |
| `ValidationPanel.test.tsx:307` | `querySelector('.kind-cross-ref')` | `kind-cross-ref` | 改写/删除断言 | Task 17 | 同 it 的 `getByText(/^cross-ref$/i)` 已覆盖分组渲染；删类查询（若需保留徽标契约，给徽标加 `data-testid="badge-cross-ref"`） |
| `AppHeader.menuIcons.test.tsx:43` | `querySelectorAll('.app-dropdown-icon')` → `toHaveLength(11)` | `app-dropdown-icon` | 改写/删除断言 | Task 9 | 文件随 Task 9 整删；「11 个菜单项各带图标」由新 AppMenuBar（Task 5/8）用 testid 计数重建 |

---

## 3. 补充：同类查询但**不在上述 6 处口径内**

不是漏项，是分类差异，一并留档：

| 文件:行 | 查询 | 定性 | 处置 |
|---|---|---|---|
| `ScriptEditor.test.tsx:50,61,90,91,119,120,179,181` | `.cm-editor` / `.cm-content` | **CodeMirror 自家类**，不来自我们的 36 个 CSS | 保留（不属删除范围） |
| `App.workspace-resize.test.tsx:172,179,191,240` | `.workspace-resize-h` / `.workspace` | 位于 `describe.skip` 内（:165），等 Task 19 双模式重写 | 随 Task 19 适配（fixed 模式用 `react-resizable-panels` 后重写这些查询） |
| `AppHeader.scripts.test.tsx:251` / `AppHeader.test.tsx:223,243,494,520` | `getByTestId(...).querySelector('button')` | 查的是**标签名**不是类名 | 保留（随 Task 9 文件删除自然消失） |
| `DbcImportWizard.test.tsx:595` / `OdxImportWizard.test.tsx:87,126,189` / `StencilWizard.test.tsx:128` | `querySelector('summary'/'select'/'option')` | 标签名 | 保留 |

---

## 4. 直接读 CSS 源文件的测试（3 个）+ 1 个保留的护栏

| 文件:行 | 内容 | 涉及 CSS | 处置 | 归属 Task | 落点说明 |
|---|---|---|---|---|---|
| `tokens.test.ts` 全部 | 读 `styles/tokens.css` + `styles.css` 的 `@import` 顺序；brief 口径 51 条，**实点 54 条**（`it.each` 49：34 REQUIRED + 15 T3 裁决；`@import` 顺序 3；T3 标注 2） | `tokens.css` / `styles.css` | **整文件删除** | Task 20 | 计划 Task 20 Step 2 明列 `git rm src/renderer/__tests__/tokens.test.ts`；token 层退役后无被测对象 |
| `DbcImportWizard.test.tsx:620`（it 起于 :615） | `readFileSync('../DbcImportWizard.css')` 后断言 `.dbc-wizard-group{…flex-shrink:0}` 与 `.dbc-wizard-warning-group-wrap{…flex-shrink:0}` | `DbcImportWizard.css` | 改写/删除断言 | Task 15 | 改写为断言渲染结果带 `shrink-0`（`screen.getByTestId('dbc-wizard-group-0').className`），且 Task 15 Step 2 必须**真把 `shrink-0` 加到 group 元素**；jsdom 无法测 flex 布局，此改写只守住「规则被内联」这一层 |
| `hex-to-tokens.test.ts:230-233` | `findCssFiles()` 递归 **38** 个 CSS 且排除 `tokens.css` | 全仓 CSS | **整文件删除**（连同 `scripts/codemod/hex-to-tokens.mjs`） | Task 20 | codemod 已无 CSS 可处理，测试与脚本一并退役；计划 Task 20 Step 2 明列 |
| `p1-single-theme.test.ts`（:19-26，2 个 it） | 遍历 `src/renderer` 全部 `.css` 禁 `.dark` 选择器；遍历全部 `.tsx/.ts/.html` 禁 `dark:` | 全部 CSS | **保留**（D2 单主题护栏） | 无（永久） | 注意：Task 20 后 `walk()` 只剩 `styles.css` / `keyboard.css`，**不允许**在空集合上假绿。Task 20 验收时同时断言扫描面包含这两个文件（如 `expect(css.length).toBeGreaterThanOrEqual(2)`），防止 `root` 路径写错导致「零文件也算通过」 |

---

## 5. skip 归类（8 处）

| 位置 | 类型 | 定性 | 处置 |
|---|---|---|---|
| `App.workspace-resize.test.tsx:165`（brief 记 :163，本次注释插入后 +2） | `describe.skip` | **遗留**：P3 上 dockview 后取代 `react-resizable-panels` 的左右分栏，P4 全量移除 | Task 19 unskip 并适配（fixed 默认布局复用 `react-resizable-panels` 后重写 `.workspace-resize-h` 查询）；已在 skip 处加注释指向本清单，**本任务不 unskip** |
| `App.test.tsx:245`（brief 记 :243，本次注释插入后 +2） | `describe.skip` | **遗留**：Sprint 13 #2 LeftPanel 接线时代的三 tab 布局契约（`left-tab-*` / `left-pane-*` testid） | Task 19 评估：fixed 模式复用 LeftPanel 后 unskip；若新外壳不再有 `left-tab-*`，改为在新外壳测试中重建等价契约；已加注释指向本清单 |
| `ecuc.snapshot.capture.test.ts:71` | `describe.skipIf(!RUN_CAPTURE)`（`RUN_SNAPSHOT_CAPTURE==='1'`） | **环境门控**：快照重生成是写 golden 的手工操作，不能进默认 CI | 保留（不改） |
| `isPathInsideReal.test.ts:56` | `it.skipIf(IS_WINDOWS)` | **环境门控**：Windows 无 symlink 权限/语义 | 保留（不改） |
| `isPathInsideReal.test.ts:74` | `it.skipIf(IS_WINDOWS)` | 环境门控 | 保留（不改） |
| `isPathInsideReal.test.ts:91` | `it.skipIf(IS_WINDOWS)` | 环境门控 | 保留（不改） |
| `isPathInsideReal.test.ts:109` | `it.skipIf(IS_WINDOWS)` | 环境门控 | 保留（不改） |
| `dcmConfigRegistration.test.ts:32` | `it.skip` | **遗留**：`ipcMain.listenerCount` 需要真 Electron 启动，`vitest run` 不提供 | 保留并在注释标明原因（同文件 :27-31 已有说明；handler 可调用性由 dcmConfigHandler 集成测试覆盖） |

### 口径外的其他 skip（不是漏项）

`grep` 在 `tests/` 还命中 2 处环境门控 skip，不在本清单 8 处之内，定性同为「环境门控 → 保留」：

- `tests/e2e-vitest/__tests__/generator-c-compile.test.ts:159` — `describe.skipIf(!hasGcc())`
- `tests/regression/import-round-trip.test.ts:91` — `describe.skipIf(!fixturesPresent)`

（`src/core/dbc/__tests__/*`、`src/shared/**` 中的 `skippedXxx` 是数据结构字段名，不是 test skip。）

---

## 6. 执行顺序提示（给后续 Task 的约束）

1. **先改断言，后删 CSS**（或同一 commit 内）：先按 §1/§2 改写，跑对应测试绿，再 `git rm` CSS。反过来会出现「红的原因说不清」。
2. **保留类名必须显式留在字符串里**：Task 13/14 迁移时把 `tree-item-row` / `tree-children` / `kind-dot` / `kind-${kind}` / `script-kind-${kind}` 与 Tailwind 工具类并列拼接，**不要**用「工具类完全替代类名」的写法。
3. **改写先决条件分三类**：
   - **属性已就绪，零组件改动**：`is-selected → aria-pressed`（`ScriptLibrary.tsx:122` 的内层 select 按钮已输出 `aria-pressed={selectedId === s.id}`；**不要**给装有两个按钮的 `<li>` 加 `role="option"`，那会把 delete 按钮变 presentational）、`tpl-card--selected → aria-pressed`、`bspd-row-* → aria-selected`/`aria-disabled`。
   - **需先补属性**（当前只有 className）：`npd-input--error → aria-invalid`（`NewProjectDialog.tsx:413-427`）；`diff-table-cell-highlight → data-highlight`/`aria-current`（`DiffTable.tsx:81` 只拼 class）。**属性不存在时改写会直接红**。
   - **随新组件一并实现**：`is-dirty → data-dirty`——义务在 **Task 6**（建 `CommandBar`），而非 Task 10（Task 10 只做事件桥，计划中无 `data-dirty`/`aria-disabled`）。**Task 6 的 brief 需追加：保存按钮在 dirty 时带 `data-dirty="true"`**，见 §1 表 :388/:399 行。
4. **Task 9 的删除不是「覆盖丢失」**：`app-header` / `app-version` / `app-dropdown-icon` / `is-active` 的语义由 Task 8 的 `≥28 testid` 验收清单 + Task 10 的回调接线测试承接。`is-dirty` 有 4 条：`:180`/`:186` 已被同 it 的 `toBeDisabled()` / `not.toBeDisabled()` 覆盖，**真正无等价断言的只有 `:388`/`:399`（Save All 脏标记）**，改派 Task 6 落实。
5. **Task 20 的假绿风险**：见 §4 `p1-single-theme.test.ts` 行的附加断言要求。
