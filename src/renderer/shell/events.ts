// src/renderer/shell/events.ts
// UI v3 — 外壳组件与 App 之间的事件契约。
// 组件只 dispatch，不实现业务；App 侧统一监听，避免双重实现。
//
// 约定：事件名一律 `ui-v3:` 前缀 + kebab-case，与 `CustomEvent` 的
// `type` 字段逐字对应（见 AppMenuBar 的 dispatch 调用）。
export const SHELL_EVENTS = {
  // 文件
  openProject: 'ui-v3:open-project',
  // 「保存当前文档」vs「全部保存」是两个语义：save 归 Task 6 CommandBar
  // 的 btn-save，saveAll 归本菜单的 btn-save-all（legacy 同名按钮语义）。
  save: 'ui-v3:save',
  saveAll: 'ui-v3:save-all',
  saveProject: 'ui-v3:save-project',
  closeProject: 'ui-v3:close-project',
  importExport: 'ui-v3:import-export',
  openArxml: 'ui-v3:open-arxml',
  // 编辑
  undo: 'ui-v3:undo',
  redo: 'ui-v3:redo',
  // 视图
  toggleShellMode: 'ui-v3:toggle-shell-mode',
  resetLayout: 'ui-v3:reset-layout',
  toggleScriptPanel: 'ui-v3:toggle-script-panel',
  // 面板恢复/激活（detail = PanelId）。菜单项 testid 沿用 legacy
  // `menu-item-${id}`，dock-workbench e2e 直接依赖。
  togglePanel: 'ui-v3:toggle-panel',
  // 帮助
  about: 'ui-v3:about',
  // 各向导 / 查看器
  openDbc: 'ui-v3:open-dbc',
  openOdx: 'ui-v3:open-odx',
  openDbcImport: 'ui-v3:open-dbc-import',
  openXlsxBatch: 'ui-v3:open-xlsx-batch',
  openDcmConfig: 'ui-v3:open-dcm-config',
  openOdxImport: 'ui-v3:open-odx-import',
  importOdxExtract: 'ui-v3:import-odx-extract',
  openStencil: 'ui-v3:open-stencil',
  ecucFromBswmd: 'ui-v3:ecuc-from-bswmd',
  // 生成 BSW 代码（legacy AppHeader 的 btn-generate 语义）。Task 6 建
  // CommandBar 时该命令只占位，Task 8 接线时补上事件。
  generate: 'ui-v3:generate',
} as const;

export type ShellEvent = (typeof SHELL_EVENTS)[keyof typeof SHELL_EVENTS];

/**
 * 把 shell 事件名作为 CustomEvent 派发到 document（App 侧统一监听）。
 * AppMenuBar 与 CommandBar 共用，避免两处各写一份 dispatch。
 * `detail` 只给需要载荷的事件（目前只有 `togglePanel` 的 PanelId）。
 */
export function emit(type: ShellEvent, detail?: unknown): void {
  document.dispatchEvent(
    detail === undefined ? new CustomEvent(type) : new CustomEvent(type, { detail }),
  );
}
