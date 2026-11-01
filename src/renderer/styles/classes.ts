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

/** 树行焦点环（group 形态）：接收焦点的是外层 role=treeitem（`group/treeitem`），环画在内层 row 上。
 *  1px inset 蓝色描边，与旧 styles.css 的 `:focus-visible > .tree-item-row` 规则等价。 */
export const treeRowFocusRing =
  'group-focus-visible/treeitem:ring-1 group-focus-visible/treeitem:ring-inset group-focus-visible/treeitem:ring-blue-500';

/** 树行焦点环（自身聚焦形态）：CollectionHeader 的 role=treeitem 元素本身就是行，
 *  没有内层 row 可承载 group 变体（group 变体只匹配后代），所以直接挂 focus-visible。 */
export const treeSelfFocusRing =
  'focus-visible:ring-1 focus-visible:ring-inset focus-visible:ring-blue-500';

// ── 基础控件 ─────────────────────────────────────────────────────
/** 文本输入框。**必须带 focusRing**：Task 21 审查发现不带时靠浏览器 UA 默认
 *  焦点框（Chromium 下是黑色实线），与全仓蓝色环不一致，且新基线会把这个
 *  不一致固化下来。 */
export const input = `h-7 rounded-md border border-slate-300 bg-white px-2 text-xs text-slate-900 placeholder:text-slate-500 ${focusRing}`;

// 五个按钮档全部带 focusRing —— 最终审查发现原先都没有，靠浏览器 UA 默认
// 焦点框，与全仓蓝色环不一致；键盘用户在命令条里 Tab 时看不出落点。
export const btn = `inline-flex h-7 shrink-0 items-center gap-1 rounded-md border border-slate-300 px-2 text-xs text-slate-700 hover:bg-slate-100 disabled:opacity-40 disabled:cursor-not-allowed ${focusRing}`;

export const btnPrimary = `inline-flex h-7 shrink-0 items-center gap-1 rounded-md bg-blue-600 px-3 text-xs font-medium text-white hover:bg-blue-700 disabled:opacity-40 disabled:cursor-not-allowed ${focusRing}`;

export const btnGhost = `inline-flex h-7 shrink-0 items-center gap-1 rounded-md px-1.5 text-xs text-slate-600 hover:bg-slate-100 disabled:opacity-40 disabled:cursor-not-allowed ${focusRing}`;

export const btnDanger = `inline-flex h-7 shrink-0 items-center gap-1 rounded-md bg-red-600 px-3 text-xs font-medium text-white hover:bg-red-700 disabled:opacity-40 disabled:cursor-not-allowed ${focusRing}`;

/** 图标按钮（关闭 ×、行内 +/…）：固定 28px 方框、无 padding、居中。
 *  自成一档，不能在 `${btn}` / `${btnGhost}` 上追加 `px-0` / `text-base` / `border-transparent`——
 *  那些与基类同属性，无 tailwind-merge，胜负由 Tailwind 生成顺序决定。 */
export const btnIcon = `inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-transparent text-base leading-none text-slate-500 hover:bg-slate-100 hover:text-slate-900 disabled:opacity-40 disabled:cursor-not-allowed ${focusRing}`;

/** 小标题刻意用 11px：比正文（text-xs 12px）更小，形成层级。 */
export const sectionTitle = 'text-[11px] font-semibold uppercase tracking-wider text-slate-500';

// 下拉菜单壳。阴影 = shadow.md（下拉菜单不该用最重阴影），见文件末尾阶梯常量。
export const menuPanel = 'rounded-md border border-slate-200 bg-white py-1 shadow-md';

/** 菜单项。**必须带 focusRing**：WAI-ARIA menubar 打开后焦点会进第一个未禁用
 *  项，没有可见焦点环键盘用户就不知道自己在哪一项上（Task 21 审查）。 */
export const menuItem = `flex w-full items-center gap-2 px-2 py-1 text-left text-xs text-slate-700 hover:bg-slate-100 disabled:opacity-40 ${focusRing}`;

export const groupDivider = 'mx-1 h-5 w-px shrink-0 bg-slate-200';

/** 选中态底色 + 左边条颜色 + 字重 500，不含左边条宽度（各行自带 2px/3px）。 */
export const rowSelectedSurface = 'bg-blue-500/[0.06] border-blue-500 font-medium';
/** 选中态：底 + 3px 左边条 + 字重 500（保留现有 JetBrains 风格，见 styles.css:638-643）。 */
export const rowSelected = `${rowSelectedSurface} border-l-[3px]`;

// ── 组件壳（16 overlay / 12 dialog 共用）─────────────────────────
/** 遮罩的几何 + 底色，**不含 z-index**。需要非默认层级的对话框
 *  （如 ModuleFromBswmdPicker 的 9994）用 `${modalScrim} ${zIndex.modalPicker}` 拼接；
 *  其余直接用 `modalOverlay`。tailwind 无 merge，两个 z-* 类同时出现时结果不可控。 */
export const modalScrim = 'fixed inset-0 flex items-center justify-center bg-black/50 p-4';
/** z-[9999] = zIndex.newProject（叠放契约见文件末尾 zIndex）。
 *  p-4 给遮罩内边距，窄窗口下对话框不贴边（等价旧 CSS 的 `max-width: calc(100vw - 32px)`）。
 *  **不能写成 `${zIndex.newProject}`**：`zIndex` 定义在文件末尾，`const` 有 TDZ，
 *  在这里引用会在模块求值时抛 ReferenceError。改 zIndex 的值时必须同步这一处
 *  （`styles/__tests__/classes.test.ts` 钉了两者一致）。 */
export const modalOverlay = `${modalScrim} z-[9999]`;
// 阴影 = shadow.lg（对话框用最重阴影）；圆角刻意用 12px（rounded-xl，比 radius.lg 的 8px 更圆）。
const modalPanelChrome =
  'flex max-h-[90vh] w-full flex-col overflow-hidden rounded-xl border border-slate-300 bg-white shadow-[0_12px_32px_rgba(15,23,42,0.12)]';
export const modalPanel = `${modalPanelChrome} max-w-[640px]`;
/** 窄对话框（新建项目）：同壳层，宽度收窄到 520px。 */
export const modalPanelNarrow = `${modalPanelChrome} max-w-[520px]`;
/** 双栏对话框（BSWMD 模块选择器：左 380px 列表 + 右预览）面板：同壳层，宽度放宽到 880px。 */
export const modalPanelWide = `${modalPanelChrome} max-w-[880px]`;
export const modalHeader =
  'flex items-center justify-between border-b border-slate-300 bg-white px-5 py-3.5';
export const modalBody = 'min-h-0 flex-1 overflow-auto px-5 py-4';
export const modalFooter =
  'flex items-center justify-end gap-2 border-t border-slate-200 px-5 py-3';
export const tableShell = '[&_th]:sticky [&_th]:top-0 [&_th]:bg-slate-100';
/** 徽标刻意用 10px：比正文更小，保证标签紧凑。 */
export const badge = 'inline-flex items-center rounded px-1.5 text-[10px] font-medium';
export const tab = 'inline-flex h-7 items-center px-2 text-xs text-slate-600 hover:bg-slate-100';
export const field = 'flex flex-col gap-1 text-xs text-slate-600';
export const scrollContainer = 'min-h-0 flex-1 overflow-auto';
/** 快捷键提示键帽（Enter / Esc 等）。 */
export const kbd =
  'inline-block rounded border border-slate-300 bg-white px-1.5 py-px font-mono text-[11px] text-slate-500';

// ── 文档状态脚注（原 styles.css 的 .status-footer 家族）─────────────
/** 文档状态脚注（原 .status-footer）：24px 高、浅灰底、等宽 11px。 */
export const statusFooter =
  'flex h-6 shrink-0 items-center gap-2 border-t border-slate-200 bg-slate-100 px-3 font-mono text-[11px] text-slate-600 select-none';
/** 脚注分隔点（原 .status-sep）。 */
export const statusSep = 'text-slate-300';

// ── 语义色角色 ───────────────────────────────────────────────────
export const textPrimary = 'text-slate-900';
/** 介于 primary 与 secondary 之间的强调层级（比正文更重、比主标题更轻），如面包屑中的文档名。 */
export const textStrong = 'text-slate-700';
export const textSecondary = 'text-slate-600';
/** #94a3b8 在白底只有 2.56:1；用 slate-500（4.76:1）满足 WCAG AA。 */
export const textMuted = 'text-slate-500';
/** 纯装饰性弱色（路径分隔符 `/` 等），不得承载正文级信息（对比度低于 WCAG AA）。 */
export const textDivider = 'text-slate-300';
export const borderSubtle = 'border-slate-200';
export const borderStrong = 'border-slate-300';
export const surfaceApp = 'bg-slate-50';
export const surfacePanel = 'bg-white';
export const surfaceSubtle = 'bg-slate-100';
export const chromeBg = 'bg-slate-800';
/** #1a1d23 无 Tailwind 对应值。 */
export const chromeDeep = 'bg-[#1a1d23]';
/** #1c2128 无 Tailwind 对应值；来自 tokens.css 的 --surface-menu（下拉菜单 chrome 底）。 */
export const surfaceMenu = 'bg-[#1c2128]';
export const chromeBorder = 'border-slate-700';
export const brand = 'text-blue-500';
export const brandAlpha = 'bg-blue-500/[0.12]';

/** CodeMirror one-dark 主题底色（#282c34，与 @codemirror/theme-one-dark 一致）。
 *  脚本编辑器宿主用它垫底，避免视图挂载前后闪白。 */
export const editorCanvas = 'bg-[#282c34]';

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

// ── DbcImportWizard 家族（原 DbcImportWizard.css 486 行）──────────
/** 全量导入的行分类徽标（原 `.badge-<category>`；实心底 → 浅色 tint + 深字）。 */
export const dbcImportBadgeByCategory: Record<
  'added' | 'updated' | 'locally-modified' | 'conflict' | 'converged' | 'removed-in-dbc',
  string
> = {
  added: 'bg-emerald-100 text-emerald-800',
  updated: 'bg-blue-100 text-blue-800',
  'locally-modified': 'bg-slate-100 text-slate-700',
  conflict: 'bg-amber-100 text-amber-800',
  converged: 'bg-slate-100 text-slate-700',
  'removed-in-dbc': 'bg-red-100 text-red-800',
};

/** 字段 diff 的取值来源徽标（原 `.dbc-wizard-source-<source>`；Profile-default 用黄色与 Unmapped 琥珀区分）。 */
export const dbcImportSourceByKind: Record<
  'Auto' | 'Derived' | 'Profile-default' | 'Unmapped' | 'Error',
  string
> = {
  Auto: 'bg-emerald-100 text-emerald-800',
  Derived: 'bg-blue-100 text-blue-800',
  'Profile-default': 'bg-yellow-100 text-yellow-800',
  Unmapped: 'bg-amber-100 text-amber-800',
  Error: 'bg-red-100 text-red-800',
};

// ── ScriptPanel 家族（原 ScriptPanel.css 601 行）──────────────────
/** 脚本种类徽标配色。kind→色 语义沿用原 CSS：validator 蓝 / transformer 琥珀 /
 *  report 翠绿 / free 灰，只把实心底改成浅色 tint，配 `badge` 的尺寸与圆角。 */
export const kindBadgeByKind: Record<'validator' | 'transformer' | 'report' | 'free', string> = {
  validator: 'bg-blue-100 text-blue-800',
  transformer: 'bg-amber-100 text-amber-800',
  report: 'bg-emerald-100 text-emerald-800',
  free: 'bg-slate-100 text-slate-700',
};

/** 脚本日志级别的文字色（原 .script-log-info/warn/error；debug 原来落基础色，这里显式给弱色）。 */
export const scriptLogToneByLevel: Record<'info' | 'warn' | 'error' | 'debug', string> = {
  info: 'text-blue-600',
  warn: 'text-amber-600',
  error: 'text-red-600',
  debug: 'text-slate-500',
};

/** 脚本违反项严重度的文字色（原 .script-violation-warning/error）。 */
export const scriptViolationToneBySeverity: Record<'error' | 'warning', string> = {
  warning: 'text-amber-600',
  error: 'text-red-600',
};

/** 运行结果横幅：底色 + 文字色（原 .script-output-status-ok / -runtime-error …）。 */
export const scriptStatusToneByStatus: Record<
  'ok' | 'runtime-error' | 'timeout' | 'syntax-error' | 'import-error',
  string
> = {
  ok: 'bg-emerald-50 text-emerald-800',
  'runtime-error': 'bg-red-50 text-red-800',
  'syntax-error': 'bg-red-50 text-red-800',
  timeout: 'bg-red-50 text-red-800',
  'import-error': 'bg-red-50 text-red-800',
};

// ── OdxImportWizard 家族（原 OdxImportWizard.css 146 行）──────────
/** ODX 导入向导的主按钮（原 `.odx-import-primary`）：比全局 btnPrimary 更高更宽。 */
export const odxImportPrimaryBtn =
  'inline-flex items-center gap-1 self-start rounded border border-blue-600 bg-blue-600 px-[0.8rem] py-2 text-xs font-medium text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-40';

/** 全量导入的行分类徽标底（原 `.badge-<category>`，color-mix 25%/30% tint）。
 *  与 DBC 家族的 `dbcImportBadgeByCategory` 同义不同色：ODX 侧保留旧的浅 tint 底。 */
export const odxImportBadgeByCategory: Record<
  'added' | 'updated' | 'locally-modified' | 'conflict' | 'converged' | 'removed-in-odx',
  string
> = {
  added: 'bg-emerald-500/[0.25]',
  updated: 'bg-blue-400/[0.25]',
  'locally-modified': 'bg-slate-400/[0.25]',
  conflict: 'bg-amber-500/[0.3]',
  converged: 'bg-slate-400/[0.25]',
  'removed-in-odx': 'bg-rose-500/[0.3]',
};

// ── DiagnosticsPanel 家族（原 DiagnosticsPanel.css 134 行）────────
/** 工具栏控件（筛选 / 复制 / 清空 / 展开共用）：3px 圆角小按钮。 */
export const diagnosticsControl =
  'cursor-pointer whitespace-nowrap rounded-[3px] border border-slate-200 bg-slate-100 px-[7px] py-0.5 text-slate-900 disabled:cursor-default disabled:opacity-55';
/** 当前生效的筛选按钮（原 `.diagnostics-filter.is-active`）。 */
export const diagnosticsControlActive = 'border-blue-500 bg-blue-500 text-blue-100';
/** 诊断条目的左侧 3px 级别指示条（原 `.diagnostics-item--<level>`）。 */
export const diagnosticItemToneByLevel: Record<
  'debug' | 'info' | 'success' | 'warn' | 'error',
  string
> = {
  debug: 'border-l-slate-400',
  info: 'border-l-blue-500',
  success: 'border-l-emerald-500',
  warn: 'border-l-amber-700',
  error: 'border-l-red-700',
};

// ── 确认对话框家族（原 ConfirmDialog.css 130 行 + ConfirmDialog2.css 73 行）──
/** 三按钮确认对话框（ConfirmDialog）的按钮底：13px 字 / 6px 圆角。边框色/字重由各变体指定。 */
export const confirmBtn = `inline-flex cursor-pointer items-center rounded-md border px-4 py-[7px] text-[13px] transition-colors ${focusRing}`;
/** 两按钮破坏性确认（ConfirmDialog2）的按钮底：13px 字 / 4px 圆角。边框色由各变体指定。 */
export const confirmDestructiveBtn = `inline-flex cursor-pointer items-center rounded border px-4 py-1.5 text-[13px] ${focusRing}`;

/** PromptDialog（原 PromptDialog.css 85 行）12px 小按钮底；边框/底色/字色由变体指定。 */
export const promptBtn = `inline-flex cursor-pointer items-center rounded border px-4 py-[5px] text-xs transition-colors ${focusRing}`;

// ── ContextMenu 家族（原 ContextMenu.css 62 行）──────────────────
/** 右键菜单项（原 `.context-menu-item`）：focus / hover 用底色表示，
 *  **不用**外描边（与原 `outline: none` 一致）；aria-disabled 时弱化且无 hover 底。 */
export const contextMenuItem =
  'flex items-center gap-2 px-3.5 py-[7px] text-[13px] text-slate-900 outline-none cursor-pointer select-none hover:bg-slate-300 focus:bg-slate-300 aria-disabled:cursor-not-allowed aria-disabled:text-slate-500 aria-disabled:hover:bg-transparent aria-disabled:focus:bg-transparent';

// ── ErrorBanner 家族（原 ErrorBanner.css 215 行）────────────────────
/** 横幅四种 kind 的底色 + 文字色 + 底边（原 `.error-banner--<kind>`）。
 *  对比度按原 token 选择：深底 + 浅字。 */
export const errorBannerToneByKind: Record<'error' | 'warning' | 'info' | 'success', string> = {
  error: 'bg-red-700 text-red-100 border-b-red-700',
  warning: 'bg-amber-700 text-amber-100 border-b-amber-700',
  info: 'bg-blue-500 text-blue-100 border-b-blue-500',
  success: 'bg-emerald-500 text-green-100 border-b-emerald-500',
};

// ── ValidationPanel 家族（原 ValidationPanel/ValidationPanel.css 202 行）──
/** SWS 面板严重度徽标（原 `.sws-severity-<level>`）。 */
export const swsSeverityToneByLevel: Record<'error' | 'warning' | 'info', string> = {
  error: 'bg-red-100 text-red-700',
  warning: 'bg-amber-100 text-amber-700',
  info: 'bg-blue-100 text-blue-500',
};

// ── ValidationPanel 家族（原 ValidationPanel.css 190 行）──────────
/** ECUC 校验错误分类徽标（原 `.kind-<kind>` + `.kind-script-violation`）。
 *  未在旧 CSS 中定义的 kind 落到中性灰，避免迁移后出现无样式裸字。 */
export const validationKindToneByKind: Record<string, string> = {
  range: 'bg-amber-100 text-amber-700',
  enum: 'bg-amber-100 text-amber-700',
  reference: 'bg-purple-100 text-purple-800',
  required: 'bg-red-50 text-red-700',
  schema: 'bg-slate-100 text-slate-600',
  multiplicity: 'bg-blue-50 text-indigo-800',
  'cross-ref': 'bg-emerald-100 text-emerald-500',
  'ref-dest': 'bg-amber-100 text-amber-700',
  'ref-cycle': 'bg-pink-50 text-pink-800',
  'schema-unknown': 'bg-slate-100 text-slate-600',
  'script-violation': 'bg-slate-100 text-slate-600',
};

// ── 参数编辑器家族（原无独立 CSS：5 个 mode editor 一直裸写内联类名）──
// 迁移 BooleanEditor / EnumEditor 时补了焦点环，这 5 个没有独立 CSS 可删所以漏了。
// 后果是同一张 CollectionTableView 里 enum 列蓝环、integer 列系统黑框。
/** 单个参数值的输入控件底：4px 圆角 / 白底 / 含焦点环。**不含字号**。
 *  字号由两个变体各自定 —— 拆开是因为无 tailwind-merge：`text-sm` 与 `text-xs`
 *  同时出现时胜负由 Tailwind 生成顺序决定，不是后者覆盖前者。
 *  宽度由各编辑器追加（`${editorInput} w-32` / `w-full` / `flex-1`）。 */
const editorInputBase = `rounded border border-slate-300 bg-white px-2 py-1 text-slate-900 ${focusOutline}`;
/** 普通参数输入（string / integer / float / multiline）：14px。 */
export const editorInput = `${editorInputBase} text-sm`;
/** 引用路径输入：等宽 + 12px（路径要密排，14px 在表格单元格里太宽）。 */
export const editorInputMono = `${editorInputBase} font-mono text-xs`;

/** 原生 checkbox / radio（BooleanEditor 与 StencilWizard 共用）。
 *  `accent-color` 决定勾选色（Chrome 93+/Firefox 92+/Safari 15.4+）；
 *  显式 border + bg 是为了不依赖宿主 OS 的深浅色外观。
 *  偏移用 2px：勾选框很小，1px 的环贴着边看不出。 */
export const checkbox = `h-4 w-4 cursor-pointer rounded border border-slate-300 bg-white text-slate-900 accent-blue-500 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-500`;

// ── StencilWizard 家族（原无 CSS：13 个裸类名全仓历史从未定义）──────
// 背景：`git log --all -S '.stencil-overlay' -- '*.css'` 为空，构建产物里
// `stencil` 计数为 0。组件用 `createPortal` 渲染到 `document.body` 的裸 div，
// 缺 `fixed inset-0` 时会作为文档流块追加在 `#root`（100vh）之后，整页出滚动条。
// 壳层几何复用 modalOverlay / modalPanelNarrow / modalHeader / modalBody /
// modalFooter，这里只放向导独有的部分。
/** 向导的 radio / checkbox 选项行（ModeToggle / GateToggle 共用）。 */
export const stencilOption = `flex cursor-pointer items-center gap-1.5 text-xs ${textPrimary}`;
/** 向导错误区：浅红底 + 深红字 + 细红边。 */
export const stencilError =
  'rounded border border-red-200 bg-red-50 px-2 py-1 text-xs text-red-700';

// ── TourOverlay 家族（原无 CSS：`tour-*` 裸类名全仓历史从未定义）──────
// 与 StencilWizard 同源问题，但该组件当前不可达（`tour` 状态机无 start 调用点），
// 所以从未在生产里露出来。仍然补齐，避免「靠不可达掩盖破相」。
/** 引导气泡壳：白底 + 边框 + 圆角 + 阴影，宽度上限防止长文案拉满屏。 */
export const tourBubble =
  'w-[min(360px,calc(100vw-32px))] rounded-lg border border-slate-300 bg-white p-4 text-slate-900 shadow-[0_12px_32px_rgba(15,23,42,0.18)]';
/** 聚光灯：白色 2px 描边 + 9999px 外投影当「挖洞」黑幕（把目标区从半透明黑里圈出来）。
 *  投影颜色写在这里而不是组件里 —— 门禁禁止 TSX 内出现裸 rgba。 */
export const tourSpotlight =
  'rounded border-2 border-white shadow-[0_0_0_9999px_rgba(15,23,42,0.45)]';
/** 气泡标题 / 正文 / 进度。 */
export const tourBubbleTitle = 'm-0 text-sm font-semibold text-slate-900';
export const tourBubbleBody = 'mt-1.5 mb-0 text-xs leading-5 text-slate-600';
export const tourBubbleProgress = 'font-mono text-[11px] text-slate-500';
/** 气泡页脚（进度 + 三个按钮）。 */
export const tourBubbleFooter = 'mt-3 flex items-center gap-2';

// ── 阶梯 ─────────────────────────────────────────────────────────
/** 叠放契约：menu < picker < cascade < confirm < newProject < toast < cheatSheet。 */
export const zIndex = {
  /** 菜单栏下拉面板：低于所有对话框，避免盖住 picker / confirm。 */
  menu: 'z-[9990]',
  modalPicker: 'z-[9994]',
  cascade: 'z-[9995]',
  /** 查看器（DBC / ODX）：高于 cascade，低于 confirm。 */
  viewer: 'z-[9996]',
  /** 诊断提取成功对话框：高于 viewer，低于 confirm。 */
  diagExtract: 'z-[9997]',
  confirm: 'z-[9998]',
  newProject: 'z-[9999]',
  toast: 'z-[10000]',
  /** 速查表叠加在命令面板之上（原 keyboard.css 的 10001）。 */
  cheatSheet: 'z-[10001]',
} as const;

// modalPanelChrome（= lg）与 menuPanel（= md）已内联在组件壳层引用，改值需同步。
export const shadow = {
  sm: 'shadow-sm',
  md: 'shadow-md',
  lg: 'shadow-[0_12px_32px_rgba(15,23,42,0.12)]',
  /** 只读查看器（DbcViewer）：更深的 16/48 投影。 */
  viewer: 'shadow-[0_16px_48px_rgba(0,0,0,0.2)]',
  /** 底部停靠面板（SwsValidationPanel）：向上投影。 */
  up: 'shadow-[0_-2px_8px_rgba(0,0,0,0.2)]',
  /** 三按钮确认框（ConfirmDialog）：12/40 深投影。 */
  confirm: 'shadow-[0_12px_40px_rgba(0,0,0,0.5)]',
  /** 提取成功对话框（DiagnosticExtractSuccessDialog）：24/48，全仓最重。 */
  diagExtract: 'shadow-[0_24px_48px_rgba(0,0,0,0.5)]',
  /** 右键菜单（ContextMenu）：8/24 深投影。 */
  contextMenu: 'shadow-[0_8px_24px_rgba(0,0,0,0.5)]',
  /** 轻量结果卡片（ConfirmDialog2 / DcmConfigSuccessDialog）：8/24 软投影。 */
  card: 'shadow-[0_8px_24px_rgba(0,0,0,0.2)]',
  /** 输入提示框（PromptDialog）：12/40 软投影。 */
  prompt: 'shadow-[0_12px_40px_rgba(0,0,0,0.2)]',
  /** 右下角错误提示（DcmConfigErrorToast）：4/12 软投影。 */
  toastSoft: 'shadow-[0_4px_12px_rgba(0,0,0,0.2)]',
} as const;

/** 圆角三档。**未强制**：现存组件大多保留旧值（`rounded-[3px]` 等 23 处），
 *  spec §3.2 的实施偏差裁决（2026-11-01）已接受。给新代码用。 */
export const radius = { sm: 'rounded', md: 'rounded-md', lg: 'rounded-lg' } as const;

/** 字号四档。**未强制**：现存组件大多保留旧值（`text-[11px]` 等 139 处），
 *  spec §3.2 的实施偏差裁决（2026-11-01）已接受「逐像素等价优先于档位收敛」。
 *  给新代码用；做全局收敛时应当作独立任务，连同视觉基线重拍一起做。 */
export const fontSize = {
  xs: 'text-xs',
  sm: 'text-sm',
  base: 'text-base',
  lg: 'text-lg',
} as const;
