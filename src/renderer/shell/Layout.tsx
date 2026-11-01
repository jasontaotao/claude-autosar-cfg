// src/renderer/shell/Layout.tsx
// UI v3 — fixed 模式三栏（spec §6.2）。
//
// 左栏复用 LeftPanel（它已含 3 tab + Tree，且 `left-tab-files` /
// `data-tour-id="left-panel"` 契约依赖它）；中栏 ParamEditor。
// 底栏 ScriptPanel 不在这里渲染 —— App.tsx 的 `app-script-panel-host`
// 是唯一挂载点（spec §6.3 隐藏耦合之 3：避免双挂载），这里只留一个
// `layout-bottom` 占位锚点给测试定位。
//
// 分栏用 react-resizable-panels（v4 的导出名是 Group / Panel /
// Separator；即 spec 里说的 PanelGroup）。容器 `.workspace` 由 App.tsx
// 的 <main> 提供，Separator 必须保留 `workspace-resize-h` 类名 ——
// `App.workspace-resize.test.tsx` 按它和 `workspace-left/right` 两个
// panel id 断言（控制者裁决 R-3）。
//
// 布局持久化沿用 library 的 `useDefaultLayout`（storage key
// `react-resizable-panels:workspace...`），与 dock 模式的
// `autosarcfg.layout.v1` 互不影响。
import { type JSX } from 'react';
import { Group, Panel, Separator, useDefaultLayout } from 'react-resizable-panels';

import { LeftPanel } from '../components/LeftPanel.js';
import { PanelErrorBoundary } from '../components/PanelErrorBoundary.js';
import { ParamEditor } from '../components/editor/ParamEditor.js';
import { useWorkspaceContext } from '../panels/WorkspaceContext.js';
import { useArxmlStore } from '../store/useArxmlStore.js';

const WORKSPACE_PANEL_IDS = ['workspace-left', 'workspace-right'];

/**
 * R-50：react-resizable-panels v4 的 number 尺寸按**像素**解释
 * （`bt()` 对 number 返回 `[e, "px"]`），百分比必须写成字符串。
 * 旧 CSS 是 `minmax(280px, 30%)`，对应这里的 "30%" / "15%"。
 * 抽成常量便于回归测试钉住单位（写成 30 / 15 会让下限变成 15px）。
 */
export const WORKSPACE_PANEL_SIZES = {
  left: { defaultSize: '30%', minSize: '15%' },
  right: { defaultSize: '70%', minSize: '25%' },
} as const;

export interface LayoutProps {
  /** `fixed` 是本组件的唯一职责；`dock` 由 App.tsx 直接渲染 DockviewReact。 */
  readonly mode: 'fixed' | 'dock';
}

export function Layout({ mode }: LayoutProps): JSX.Element {
  const ctx = useWorkspaceContext();
  const locale = useArxmlStore((s) => s.locale);
  const { defaultLayout, onLayoutChanged } = useDefaultLayout({
    id: 'workspace',
    panelIds: WORKSPACE_PANEL_IDS,
  });

  if (mode === 'dock') {
    throw new Error('Layout 只负责 fixed 模式；dock 由 App.tsx 直接渲染 DockviewReact');
  }

  return (
    <>
      <Group
        orientation="horizontal"
        className="h-full w-full"
        defaultLayout={defaultLayout}
        onLayoutChanged={onLayoutChanged}
      >
        {/* R-50：尺寸必须用百分比字符串，原因见 WORKSPACE_PANEL_SIZES。 */}
        <Panel
          id="workspace-left"
          defaultSize={WORKSPACE_PANEL_SIZES.left.defaultSize}
          minSize={WORKSPACE_PANEL_SIZES.left.minSize}
          className="min-h-0 min-w-0"
        >
          <aside
            className="h-full min-h-0 min-w-0 overflow-hidden border-r border-slate-200 bg-white"
            data-testid="layout-left"
          >
            <LeftPanel
              onAddEcucFromBswmd={ctx?.handleAddEcucFromBswmd}
              onContextMenu={ctx?.handleContextMenu}
              onRenameRequest={ctx?.handleRenameRequest}
              onDeleteRequest={ctx?.handleDeleteRequest}
            />
          </aside>
        </Panel>
        {/* R-57 / R-58：`workspace-resize-h` 类名是测试契约，必须保留；
            样式全部内联。hover/active 用 slate-500 而非旧 #94a3b8(slate-400)：
            WCAG 1.4.11 要求非文本图形 3:1，slate-400 在 slate-200 底上仅约 2.0:1。
            v4 会覆盖传入的 id/data-testid，但保留 className，所以只靠类名。
            `focus-visible:outline` 不能省：Tailwind 的 outline-2 / outline-blue-500
            只生成 width 与 color，不写 outline-style；缺了它焦点环靠浏览器 UA
            默认值，视觉不确定（Task 20 审查阻塞项）。 */}
        <Separator className="workspace-resize-h w-1 shrink-0 cursor-col-resize bg-slate-300 transition-[background] hover:bg-slate-500 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-blue-500 data-[separator=active]:bg-slate-500 data-[separator=focus]:bg-slate-500" />
        <Panel
          id="workspace-right"
          defaultSize={WORKSPACE_PANEL_SIZES.right.defaultSize}
          minSize={WORKSPACE_PANEL_SIZES.right.minSize}
          className="min-h-0 min-w-0"
        >
          <section
            className="h-full min-h-0 min-w-0 overflow-auto bg-white"
            data-testid="layout-center"
            // R-51：tour 第 4 步（tourTargets.ts:52）锚定 right-pane-content；
            // fixed 成为默认模式后中栏必须继续暴露同一锚点。
            data-tour-id="right-pane-content"
          >
            <PanelErrorBoundary panel="param-editor" locale={locale}>
              <ParamEditor
                onOpenProject={ctx?.openProjectFromDialog}
                onNewProject={ctx?.newProject}
              />
            </PanelErrorBoundary>
          </section>
        </Panel>
      </Group>
      {/* 底栏锚点：真实 ScriptPanel 由 App.tsx 的 app-script-panel-host 渲染。 */}
      <div hidden data-testid="layout-bottom" />
    </>
  );
}
