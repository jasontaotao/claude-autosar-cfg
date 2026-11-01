// LeftPanel — Tab-based left sidebar.
//
// Replaces the previous vertical stack of ProjectPanel + Tree +
// ValidationPanel with a tabbed layout:
//
//   ┌───────────────────────┐
//   │ [项目] [文件] [验证]  │  ← tab bar (fixed)
//   ├───────────────────────┤
//   │  (tab content area)   │  ← scrollable
//   ├───────────────────────┤
//   │  Tree                 │  ← always visible, fixed
//   └───────────────────────┘
//
// Tab visibility (Sprint 13+ Q5 — three tabs always visible):
//   - Loose mode: project tab shows a localized empty placeholder;
//     the "create / open" CTA lives inside the files tab
//   - Project mode: project tab shows ProjectPanelInfo (project meta
//     + ARXML list (read-only) + BSWMD list (with "+" add))
//
// The Tree is always rendered below the tab area, outside the tab
// switching logic, so it remains visible regardless of active tab.

import type { JSX, MouseEvent as ReactMouseEvent } from 'react';

import { t } from '@shared/i18n/index.js';

import { useProjectActions } from '../hooks/useProjectActions';
import { useArxmlStore } from '../store/useArxmlStore';
import { focusRing } from '../styles/classes.js';

import { FileListTab } from './FileListTab';
import { PanelErrorBoundary } from './PanelErrorBoundary';
import { ProjectPanelInfo } from './ProjectPanel';
import { ValidationPanel } from './ValidationPanel';
import { Tree } from './tree/Tree';

type TabId = 'project' | 'files' | 'validate';

interface TabDef {
  readonly id: TabId;
  readonly labelKey: Parameters<typeof t>[1];
}

const TABS: readonly TabDef[] = [
  { id: 'project', labelKey: 'leftPanel.tab.project' },
  { id: 'files', labelKey: 'leftPanel.tab.files' },
  { id: 'validate', labelKey: 'leftPanel.tab.validate' },
];

export interface LeftPanelProps {
  /**
   * Sprint 14 / Task 11 — open the ECUC picker for a specific BSWMD
   * (the per-row "+" / `📋 N/M` chip click). When omitted (AppHeader
   * menu click), the picker opens with no pre-selection. App.tsx owns
   * the picker state; LeftPanel just forwards the click.
   */
  readonly onAddEcucFromBswmd?: (bswmdPath: string) => void;
  /**
   * Sprint A X2 — P0-3 wiring: forwarded to `<Tree />` so a right-click
   * on a tree row opens the global ContextMenu. The host (App.tsx)
   * passes a callback that captures the MouseEvent (to read
   * clientX / clientY) before forwarding to `openContextMenu`. The
   * Tree's own prop signature is `(path, kind)` so we match that
   * shape here for forward-compat; the MouseEvent capture happens
   * inside the host. Optional for back-compat with existing call
   * sites.
   */
  readonly onContextMenu?: (
    path: string,
    kind: 'module' | 'container' | 'reference' | 'bswmd',
    e: ReactMouseEvent,
  ) => void;
  /**
   * Task 12 keyboard entry points（F2 改名 / Delete 删除）。dock 模式的
   * ArxmlTreePanelWrapper 从 WorkspaceContext 注入；UI v3 Task 19 起
   * LeftPanel 是 fixed 模式的树宿主，必须同样转发，否则默认布局里
   * 键盘操作静默失效。
   */
  readonly onRenameRequest?: (path: string) => void;
  readonly onDeleteRequest?: (path: string) => void;
}

export function LeftPanel({
  onAddEcucFromBswmd,
  onContextMenu,
  onRenameRequest,
  onDeleteRequest,
}: LeftPanelProps = {}): JSX.Element {
  const leftTab = useArxmlStore((s) => s.leftTab);
  // v1.55.0 — project tab collapse. Read the field and the setter
  // from the uiSlice. The collapse state is independent of the
  // `leftTab` value (the user can be on the "文件" or "验证" tab
  // while the project body is collapsed) but the test setup
  // explicitly lands on `leftTab: 'project'` to make the swap
  // observable.
  const projectCollapsed = useArxmlStore((s) => s.leftPanelProjectCollapsed);
  const setProjectCollapsed = useArxmlStore((s) => s.setLeftPanelProjectCollapsed);
  const setLeftTab = useArxmlStore((s) => s.setLeftTab);
  const locale = useArxmlStore((s) => s.locale);
  const project = useArxmlStore((s) => s.project);
  const projectPath = useArxmlStore((s) => s.projectPath);
  const closeProject = useArxmlStore((s) => s.closeProject);
  const removeDocument = useArxmlStore((s) => s.removeDocument);
  const errors = useArxmlStore((s) => s.validationErrors);
  const lastValidatedAt = useArxmlStore((s) => s.lastValidatedAt);
  const { addBswmdFromDialog, removeBswmdWithFullFlow } = useProjectActions();

  const isProjectOpen = project !== null && projectPath !== null;

  // Sprint 13+ Q5 — the project tab is always visible. The store-level
  // `leftTab` value is the single source of truth for which tab is
  // active; we no longer force a fallback to 'files' on first
  // loose-mode render. If a persisted 'project' id is in the store,
  // we just render the empty placeholder in that tab.
  const activeTab = leftTab;

  const errorCount = lastValidatedAt !== null ? errors.length : 0;

  return (
    <div
      // `h-full` 不能省：块级元素默认取内容高度，不继承父容器高度。
      // 缺它时 grid 的 `1fr` 行会被内容撑开而非撑满父高，`overflow-y-auto`
      // 的子面板永远不触发滚动，左栏内容挤在上半截、下方留大片空白
      // （实测：父 596px，本容器 234px）。旧 CSS 靠父级链路的隐式高度，
      // UI v3 把父级换成 `react-resizable-panels` 的 Panel 后这层就断了。
      className="grid h-full min-h-0 min-w-0 overflow-hidden [grid-template-rows:auto_1fr_auto]"
      data-tour-id="left-panel"
    >
      {/* Tab bar */}
      <div className="flex shrink-0 border-b border-slate-200 bg-slate-100" role="tablist">
        {TABS.map((tab) => {
          const isActive = activeTab === tab.id;
          const label = t(locale, tab.labelKey);
          const showBadge = tab.id === 'validate' && errorCount > 0;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              id={`left-tab-${tab.id}`}
              aria-controls={`left-pane-${tab.id}`}
              className={`flex cursor-pointer items-center gap-1 whitespace-nowrap border-b-2 px-3 py-1.5 text-[11px] font-medium transition-colors ${focusRing} ${
                isActive
                  ? 'border-b-blue-500 bg-slate-50 text-slate-900'
                  : 'border-b-transparent text-slate-500 hover:bg-slate-200 hover:text-slate-600'
              }`}
              aria-selected={isActive}
              onClick={() => setLeftTab(tab.id)}
              data-testid={`left-tab-${tab.id}`}
            >
              {label}
              {showBadge && (
                <span className="min-w-4 rounded-lg bg-rose-500 px-[5px] text-center text-[10px] font-semibold leading-4 text-white">
                  {errorCount}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Tab content */}
      <div className="min-h-0 overflow-y-auto bg-slate-50">
        {activeTab === 'project' && (
          <div
            className="p-0"
            role="tabpanel"
            id="left-pane-project"
            aria-labelledby="left-tab-project"
            data-testid="left-pane-project"
          >
            {/* v1.55.0 — Project Tab Collapse/Expand. When the user
                clicked the chevron in the ProjectPanelInfo header,
                the body collapses into a 1-line compact placeholder
                with an inline [展开] / [Expand] button. The Tree
                below and the tabs bar above stay visible. The
                collapsed state is independent of `leftTab` — the
                user can switch to the "文件" / "验证" tabs while
                the project body stays collapsed, and switching
                back to "项目" renders the same collapsed state. */}
            {projectCollapsed ? (
              <div
                className="flex min-h-[40px] items-center justify-between gap-2 border-b border-slate-200 bg-slate-50 px-3 py-2"
                data-testid="left-pane-project-collapsed"
              >
                <span className="min-w-0 flex-auto overflow-hidden text-ellipsis whitespace-nowrap text-xs text-slate-500">
                  {t(locale, 'leftPanel.projectTab.collapsedNotice')}
                </span>
                <button
                  type="button"
                  className={`inline-flex shrink-0 cursor-pointer items-center rounded border border-slate-300 bg-white px-2.5 py-1 text-xs text-slate-900 transition-colors hover:bg-slate-100 ${focusRing}`}
                  onClick={() => setProjectCollapsed(false)}
                  aria-label={t(locale, 'leftPanel.projectTab.toggleExpand')}
                  aria-expanded="false"
                  aria-controls="left-pane-project"
                  data-testid="left-pane-project-collapsed-expand"
                >
                  {t(locale, 'leftPanel.projectTab.toggleExpand')}
                </button>
              </div>
            ) : isProjectOpen ? (
              <ProjectPanelInfo
                locale={locale}
                manifest={project}
                manifestPath={projectPath}
                onClose={closeProject}
                onRemoveArxml={removeDocument}
                onAddBswmd={() => void addBswmdFromDialog()}
                onRemoveBswmd={(path) => void removeBswmdWithFullFlow(path)}
                // Sprint 14 / Task 11 — both the "+" button and the
                // `📋 N/M` chip open the same picker but with different
                // pre-selection semantics. App.tsx ignores the chip-vs-
                // button distinction today (both open with the
                // BSWMD pre-selected); future UX can branch the chip
                // to a configure panel instead.
                onAddEcuc={onAddEcucFromBswmd}
                onConfigureModules={onAddEcucFromBswmd}
              />
            ) : (
              <div
                className="px-3 py-4 text-xs italic leading-normal text-slate-500"
                data-testid="left-pane-project-empty"
              >
                {t(locale, 'leftPanel.project.empty')}
              </div>
            )}
          </div>
        )}
        {activeTab === 'files' && (
          <div
            className="p-0"
            role="tabpanel"
            id="left-pane-files"
            aria-labelledby="left-tab-files"
            data-testid="left-pane-files"
          >
            <FileListTab />
          </div>
        )}
        {activeTab === 'validate' && (
          <div
            className="p-0"
            role="tabpanel"
            id="left-pane-validate"
            aria-labelledby="left-tab-validate"
            data-testid="left-pane-validate"
          >
            <PanelErrorBoundary panel="validation-panel" locale={locale}>
              <ValidationPanel embedded />
            </PanelErrorBoundary>
          </div>
        )}
      </div>

      {/* Tree — always visible below tabs. Sprint A X2 forwards the
          host's onContextMenu so a right-click on a tree row opens
          the global ContextMenu via the host-wired router. */}
      <div
        className="flex min-h-0 flex-col overflow-hidden border-t border-slate-200"
        data-testid="left-panel-tree"
      >
        <PanelErrorBoundary panel="tree" locale={locale}>
          <Tree
            store={useArxmlStore}
            onContextMenu={onContextMenu}
            onRenameRequest={onRenameRequest}
            onDeleteRequest={onDeleteRequest}
          />
        </PanelErrorBoundary>
      </div>
    </div>
  );
}
