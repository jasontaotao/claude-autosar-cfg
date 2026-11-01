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
export const input =
  'h-7 rounded-md border border-slate-300 bg-white px-2 text-xs text-slate-900 placeholder:text-slate-500';

export const btn =
  'inline-flex h-7 shrink-0 items-center gap-1 rounded-md border border-slate-300 px-2 text-xs text-slate-700 hover:bg-slate-100 disabled:opacity-40 disabled:cursor-not-allowed';

export const btnPrimary =
  'inline-flex h-7 shrink-0 items-center gap-1 rounded-md bg-blue-600 px-3 text-xs font-medium text-white hover:bg-blue-700 disabled:opacity-40 disabled:cursor-not-allowed';

export const btnGhost =
  'inline-flex h-7 shrink-0 items-center gap-1 rounded-md px-1.5 text-xs text-slate-600 hover:bg-slate-100 disabled:opacity-40 disabled:cursor-not-allowed';

export const btnDanger =
  'inline-flex h-7 shrink-0 items-center gap-1 rounded-md bg-red-600 px-3 text-xs font-medium text-white hover:bg-red-700 disabled:opacity-40 disabled:cursor-not-allowed';

/** 图标按钮（关闭 ×、行内 +/…）：固定 28px 方框、无 padding、居中。
 *  自成一档，不能在 `${btn}` / `${btnGhost}` 上追加 `px-0` / `text-base` / `border-transparent`——
 *  那些与基类同属性，无 tailwind-merge，胜负由 Tailwind 生成顺序决定。 */
export const btnIcon =
  'inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-transparent text-base leading-none text-slate-500 hover:bg-slate-100 hover:text-slate-900 disabled:opacity-40 disabled:cursor-not-allowed';

/** 小标题刻意用 11px：比正文（text-xs 12px）更小，形成层级。 */
export const sectionTitle = 'text-[11px] font-semibold uppercase tracking-wider text-slate-500';

// 下拉菜单壳。阴影 = shadow.md（下拉菜单不该用最重阴影），见文件末尾阶梯常量。
export const menuPanel = 'rounded-md border border-slate-200 bg-white py-1 shadow-md';

export const menuItem =
  'flex w-full items-center gap-2 px-2 py-1 text-left text-xs text-slate-700 hover:bg-slate-100 disabled:opacity-40';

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
 *  p-4 给遮罩内边距，窄窗口下对话框不贴边（等价旧 CSS 的 `max-width: calc(100vw - 32px)`）。 */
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

// ── 阶梯 ─────────────────────────────────────────────────────────
/** 叠放契约：menu < picker < cascade < confirm < newProject < toast。 */
export const zIndex = {
  /** 菜单栏下拉面板：低于所有对话框，避免盖住 picker / confirm。 */
  menu: 'z-[9990]',
  modalPicker: 'z-[9994]',
  cascade: 'z-[9995]',
  confirm: 'z-[9998]',
  newProject: 'z-[9999]',
  toast: 'z-[10000]',
} as const;

// modalPanelChrome（= lg）与 menuPanel（= md）已内联在组件壳层引用，改值需同步。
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
