// App shell — Sprint 12 #3 Task 8 part 2.
//
// Mounts the three dialog hosts at the root level so any descendant
// component (or module-level API) can open them:
//
//   - `<PromptRoot />`        — Sprint 12 #2 housekeeping: the
//                               Electron-safe replacement for
//                               `window.prompt()`. Module-level
//                               externalSetState API.
//
//   - `<NewProjectDialog />`  — Sprint 12 #3 Phase 1 Task 1+2: the
//                               unified "new project" modal. Store-
//                               driven visibility
//                               (`newProjectDialogOpen`). The host
//                               wires `onSubmit` to
//                               `useProjectActions().submitNewProject`
//                               (Task 5) which is responsible for the
//                               dirty-protection gate (Phase 1 Task 7
//                               `pendingAction` + ConfirmDialog) and
//                               the IPC `project:new` round-trip.
//
//   - `<ConfirmRoot />`       — Sprint 12 #3 Phase 1 Task 6: the
//                               unsaved-changes confirmation modal.
//                               Module-level externalSetState API.
//
// Mount order matters for the module-level hosts: `<ConfirmRoot />`
// must mount BEFORE `<NewProjectDialog />` because Task 5's
// `submitNewProject` calls `confirm({...})` from inside the
// NewProjectDialog's `onSubmit` handler. The dialog portals all
// render to `document.body` so DOM placement order is irrelevant;
// what matters is that the `useEffect` that wires `externalSetState`
// has flushed before any other component calls `confirm()`.
//
// z-index is owned by each dialog's CSS file (NewProjectDialog 9999,
// ConfirmDialog 9998, PromptDialog 9997) so this component is
// intentionally agnostic about stacking — the mount order in the
// return statement documents the dependency graph, not the z-order.

import { themeLight } from 'dockview';
import { DockviewReact } from 'dockview-react';
import type { DockviewApi, DockviewReadyEvent, IDockviewPanelProps } from 'dockview-react';
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import 'dockview/dist/styles/dockview.css';
// 必须在 dockview.css 之后加载：同优先级下靠后声明覆盖 --dv-* 主题值。
import './shell/dock-overrides.css';

import { AUTOSAR_R22_CAN_PROFILE_ID } from '@core/dbc/profile.js';
import { t } from '@shared/i18n/index.js';
import { dirname, toManifestRelative } from '@shared/path';

import { useAppHeaderHandlers } from './app/useAppHeaderHandlers';
import { useAppHeaderShell } from './app/useAppHeaderShell';
import { useAppMainHandlers } from './app/useAppMainHandlers';
import { useDiagExtractHandlers } from './app/useDiagExtractHandlers';
import { useFileViewerHandlers } from './app/useFileViewerHandlers';
import { useWizardHandlers } from './app/useWizardHandlers';
import { ArxmlPanel } from './components/ArxmlPanel';
import { DbcImportWizard } from './components/DbcImportWizard';
import { DbcViewer } from './components/DbcViewer';
import { DiagnosticExtractSuccessDialog } from './components/DiagnosticExtractSuccessDialog';
import { DiffTable } from './components/DiffTable';
import { ErrorBanner } from './components/ErrorBanner';
import { ModuleSelectionPanel } from './components/ModuleSelectionPanel';
import type { NewProjectSubmitOpts } from './components/NewProjectDialog';
import { OdxImportWizard } from './components/OdxImportWizard';
import { OdxViewer } from './components/OdxViewer';
import { PanelErrorBoundary } from './components/PanelErrorBoundary';
import { ScriptPanel } from './components/ScriptPanel';
import { StencilWizard } from './components/StencilWizard/StencilWizard';
import { XlsxBatchWizard } from './components/XlsxBatchWizard';
import { ParamEditor } from './components/editor/ParamEditor';
import { AppShell } from './hooks/useAppShell';
import { useBswmdHasDcm } from './hooks/useBswmdHasDcm';
import { useDcmConfigLauncher } from './hooks/useDcmConfigLauncher';
import { useDebouncedValidation } from './hooks/useDebouncedValidation';
import { useGenerateCode } from './hooks/useGenerateCode';
import { useProjectActions } from './hooks/useProjectActions';
import { useSwsValidatorRunner } from './hooks/useSwsValidatorRunner';
import { TourProvider } from './onboarding/TourProvider.js';
import { WorkspaceContext } from './panels/WorkspaceContext.js';
import { PANEL_REGISTRY, getPanelDef } from './panels/registry.js';
import type { PanelId } from './panels/registry.js';
import { loadLayout, saveLayout, clearLayout } from './panels/useDockLayout.js';
import { Layout } from './shell/Layout.js';
import { Shell } from './shell/Shell.js';
import { StatusBar } from './shell/StatusBar.js';
import { SHELL_EVENTS } from './shell/events.js';
import type { ShellEvent } from './shell/events.js';
import { useArxmlStore } from './store/useArxmlStore';
import { attachXlsxHistoryBootstrap } from './store/xlsxImportHistoryBootstrap.js';
import { attachXlsxImportListener } from './store/xlsxImportListener.js';

function buildDefaultLayout(api: DockviewApi): void {
  // P4 default layout: left 30% vertical split (tabs top, tree bottom) + right param-editor
  api.addPanel({ id: 'project', component: 'project' });
  api.addPanel({
    id: 'files',
    component: 'files',
    position: { referencePanel: 'project', direction: 'within' },
  });
  api.addPanel({
    id: 'validation',
    component: 'validation',
    position: { referencePanel: 'project', direction: 'within' },
  });
  api.addPanel({
    id: 'arxml-tree',
    component: 'arxml-tree',
    position: { referencePanel: 'project', direction: 'below' },
  });
  api.addPanel({
    id: 'param-editor',
    component: 'param-editor',
    position: { referencePanel: 'project', direction: 'right' },
  });
}

const panelComponents: Record<string, React.FunctionComponent<IDockviewPanelProps>> = {};
for (const def of PANEL_REGISTRY) {
  panelComponents[def.id] = def.component as React.FunctionComponent<IDockviewPanelProps>;
}

export function App(): JSX.Element {
  // Sprint 3: 300ms debounced revalidation safety net.
  // Note: store.updateParam is already sync-revalidating; this hook
  // covers any future async paths (IPC mutations, undo/redo, etc.).
  useDebouncedValidation(300);

  // v1.6.0 Cluster G — SWS Validator runner. Same 300ms debounce so
  // rapid edits don't fire N rule suites. Skips when the feature flag
  // is OFF (per G spec §2 G5). Independent from `useDebouncedValidation`
  // so the legacy schema validator and the SWS validator stay decoupled.
  useSwsValidatorRunner(300);

  // v1.36.0 MINOR T3 — mount the two xlsx-import IPC listeners.
  //   - attachXlsxImportListener: closes the v1.33.0 spec gap — the
  //     listener was exported but never called, so the entire
  //     xlsx:import-complete push channel was dead code. main pushes
  //     the applied rows; this writes them to XlsxImportSlice so
  //     DcmConfigSuccessDialog's `xlsxImportHistory` populates
  //     immediately after the wizard commits.
  //   - attachXlsxHistoryBootstrap: hydrates the session-scope
  //     xlsxImportHistory from <userData>/xlsx-import-history.json
  //     so the timeline survives app restarts. Independent of the
  //     push; both listeners stay for the app's lifetime.
  // Both return cleanup fns; the effect returns `undefined` because
  // we don't need to manually unregister on hot-reload (the IPC
  // bridge handles its own listener removal via the returned fn).
  useEffect(() => {
    const offImport = attachXlsxImportListener();
    const offBootstrap = attachXlsxHistoryBootstrap();
    return () => {
      offImport();
      offBootstrap();
    };
  }, []);

  // P3 Dock 工作台 (spec §5) — dockview replaces react-resizable-panels
  // for the main workspace split. Layout persists to localStorage via
  // useDockLayout (autosarcfg.layout.v1, schema version 1, 500ms debounce).
  const dockApiRef = useRef<DockviewApi | null>(null);
  // R-48：dock 模式每次挂载都会注册 dockview 事件订阅和 window
  // beforeunload 监听。切回 fixed 后必须全部解绑，否则反复切换会累积
  // 监听器。这里收集每次 handleDockReady 产生的清理函数。
  const dockDisposablesRef = useRef<Array<() => void>>([]);

  const handleDockReady = useCallback((event: DockviewReadyEvent): void => {
    const api = event.api;
    dockApiRef.current = api;
    let debounceTimer: ReturnType<typeof setTimeout> | null = null;
    const debouncedSave = (): void => {
      if (debounceTimer !== null) clearTimeout(debounceTimer);
      debounceTimer = setTimeout(() => {
        saveLayout(api.toJSON() as unknown as Record<string, unknown>);
        debounceTimer = null;
      }, 500);
    };
    // dockview 8.2 的 `Event<T>` 可调用，返回 `IDisposable`（{ dispose() }）。
    const layoutChangeSubscription = api.onDidLayoutChange(() => debouncedSave());
    dockDisposablesRef.current.push(() => {
      layoutChangeSubscription.dispose();
      // 未触发的 debounce 也要取消，避免切走 fixed 后还写一次布局。
      if (debounceTimer !== null) {
        clearTimeout(debounceTimer);
        debounceTimer = null;
      }
    });
    // Register listener BEFORE building/restoring layout so the initial
    // addPanel / fromJSON events are captured by the debounce.
    const stored = loadLayout();
    if (stored) {
      try {
        api.fromJSON(stored as never);
      } catch {
        console.warn('[dock-layout] fromJSON failed, building default layout');
        buildDefaultLayout(api);
      }
    } else {
      buildDefaultLayout(api);
    }
    const flushOnUnload = (): void => {
      if (debounceTimer !== null) {
        clearTimeout(debounceTimer);
        saveLayout(api.toJSON() as unknown as Record<string, unknown>);
      }
    };
    window.addEventListener('beforeunload', flushOnUnload);
    dockDisposablesRef.current.push(() => {
      window.removeEventListener('beforeunload', flushOnUnload);
    });
  }, []);

  // Sprint 12 #3 Phase 1 Task 5 — `submitNewProject` is the dirty-
  // guarded submitter for `<NewProjectDialog />`. When the user clicks
  // Create inside the dialog, the host passes `{name, dir, opts?}` back
  // to this handler, which is responsible for:
  //
  //   1. Reading `isDirty()` from the store and, if true, opening
  //      ConfirmDialog via the module-level `confirm({...})` API.
  //   2. On `discard` / `saveAndProceed`, calling
  //      `window.autosarApi.projectNew({ name, directory, bswmdPaths })`.
  //   3. On `'created'`, dispatching `store.openProject(...)` and
  //      closing the dialog via `setNewProjectDialogOpen(false)`.
  //   4. On `'overwrite-confirm'` / `'invalid-name'` /
  //      `'write-failed'`, surfacing the error inline (the dialog
  //      stays open so the user can correct the input).
  //
  // Task 5 owns the implementation; we just plumb the prop here.
  //
  // The wrapper discards the `ProjectActionResult` because
  // `<NewProjectDialog onSubmit>` is typed as
  // `(name, dir, opts?) => void | Promise<void>`. The hook itself
  // surfaces the result via the store's `error` field (Task 7) so
  // the dialog can read it back on the next render — the return
  // value is redundant at the mount site.
  //
  // Sprint 13+ Stage 3.4 — `opts` is the new third argument carrying
  // `bswmdPaths` (the absolute paths the user pre-selected via the
  // BSWMD chip row). We forward it verbatim to the hook.
  const { submitNewProject, newProject, openProjectFromDialog } = useProjectActions();
  const handleNewProjectSubmit = (
    name: string,
    directory: string,
    opts?: NewProjectSubmitOpts,
  ): void => {
    void submitNewProject(name, directory, opts);
  };

  // v1.31.0 PATCH T7 — App.tsx wiring for the dcm:config renderer UX.
  // The launcher hook owns the in-flight ref + state machine + error
  // classifier. App.tsx (shell) owns the launcher + the derived gate
  // values. DCM config gates on the transient ODX viewer state, not the
  // ARXML workspace's activeDocumentPath. ODX-D files (.odx-d) are valid
  // ODX inputs and must pass the same extension gate as .odx.
  const { openDbcViewer, closeDbcViewer, openOdxViewer, closeOdxViewer, dbcModal, odxModal } =
    useFileViewerHandlers();
  const odxPath = odxModal.kind === 'open' ? odxModal.path : '';
  const dcmLauncher = useDcmConfigLauncher();
  // v1.32.0 MINOR T8 — read the project's parse-based Dcm gate via
  // the new `useBswmdHasDcm` selector. Replaces the v1.31.x filename
  // regex (`isDcmBswmdPath`); the helper at `dcmConfig/regex.ts` is
  // deleted as part of this MINOR.
  const bswmdHasDcm = useBswmdHasDcm();
  // UI v3 Task 8 — `canOpenDcmConfig` 曾只喂给 AppHeader 的菜单项禁用态；
  // 新外壳的菜单项不再接收该前置条件（见 task-8-report 的功能缺口表）。
  // `odxLoaded` 随该 prop 一起移除。

  // `setStoreError` is consumed by Flows 2/3/4 (DBC viewer, ODX viewer,
  // diag extract, DBC import wizard, XLSX batch wizard) — stays in
  // App.tsx shell for T1. Will be moved to the relevant Flow hooks in
  // T2-T4.
  const setStoreError = useArxmlStore((s) => s.setError);

  // v1.42.1 MINOR T1 — extract main handlers (ECUC picker + Generate
  // code + Context menu + ScriptPanel toggle) into a closure-scoped
  // hook. 9 callbacks + 3 read-only state slots + 1 derived value
  // (`canSelectEcucModule`), all previously inlined in App.tsx. The
  // hook preserves all closure dependencies (useCallback deps arrays
  // unchanged where applicable) and all store subscription semantics
  // (read-once via getState() for ephemeral reads, subscribe for
  // stable references). Behavior identical: existing AppHeader /
  // LeftPanel / ContextMenuRoot consume the same callbacks as
  // before; 3124 + 7 SKIP / 0 fail pre = post expected.
  //
  // `dcmLauncher` + `odxPath` are passed in as args (cross-flow
  // parameter pattern per lesson
  // `cross-flow-state-reads-must-flow-through-hook-parameters`):
  // they are owned by App.tsx shell because the JSX (line ~606 +
  // line ~1328) consumes `dcmLauncher.state.mode` and `odxPath` for
  // other concerns. Flow 2 (T2) will move them to the file-viewer
  // hook; Flow 3 (T3) will read `odxModal` from Flow 2 via parameter.
  const {
    // 9 callbacks
    handleOpenDcmConfig,
    handleMenuSelectEcucModule,
    handleAddEcucFromBswmd,
    handleCloseEcucPicker,
    handleConfirmEcucPicker,
    handleContextMenu,
    handleGenerateClick,
    handleContextMenuAction,
    handleRenameRequest,
    handleDeleteRequest,
    toggleScriptPanel,
    // 3 state slots (read-only)
    ecucPickerOpen,
    preSelectedBswmdPath,
    scriptPanelOpen,
  } = useAppMainHandlers({ dcmLauncher, odxPath });

  // v1.21.0 MINOR T1 — BSW code generator GUI bridge. App owns the
  // `useGenerateCode` hook so the success / failure toasts route
  // through the global ErrorBanner (consistent with every other
  // async action in App). AppHeader just owns the button enabled-
  // state + click forwarding. The hook wraps `generate.generate()`
  // via closure but the launcher object stays in shell for the
  // `generate.state === 'running'` -> `generateBusy` prop.
  const generate = useGenerateCode();

  // Store subscriptions owned by App.tsx shell (not in the hook):
  // `viewMode` → drives `isImportMerged` (used by JSX line ~967);
  // `projectPath` → the ODX import wizard's manifest path; `locale` →
  // passed to the wizard/Tour JSX props; `setInfo` → used by Flow 4
  // inline callbacks (stay in shell). The DBC full-import
  // preview/commit orchestration now lives in useWizardHandlers
  // (`dbcFullImportPreview` / `dbcFullImportCommit`), which reads
  // `locale` / `projectPath` via `useArxmlStore.getState()` inside the
  // callback bodies (read-once at call time).
  const viewMode = useArxmlStore((s) => s.viewMode);
  const isImportMerged = viewMode === 'import-merged';
  // UI v3 Task 19 — fixed / dock 双模式。默认 `fixed`（spec §6.1）；
  // setShellMode 会把选择写回 localStorage（autosarcfg.shell.mode）。
  const shellMode = useArxmlStore((s) => s.shellMode);
  // R-48 补强：dock 是否**实际渲染**。dock 模式进入 `import-merged`
  // 时（优先级更高）JSX 会卸载 `<DockviewReact>`，但 `shellMode` 仍是
  // `dock` —— 只按 shellMode 判断会漏掉这次卸载，监听器与 dockApiRef
  // 都留在已 dispose 的实例上。派生值同时覆盖两种离开 dock 的路径。
  const isDockRendered = !isImportMerged && shellMode === 'dock';
  // R-48：离开 dock 时统一释放 handleDockReady 注册的监听器，
  // 防止 fixed↔dock / dock↔import-merged 反复切换累积 dockview 订阅
  // 和 beforeunload 监听。
  // R-52：同时清空 dockApiRef —— DockviewReact unmount 时 api 已被
  // dispose，留着旧引用会让「重置布局」/「面板恢复」对死实例发命令。
  useEffect(() => {
    if (!isDockRendered) {
      for (const dispose of dockDisposablesRef.current) dispose();
      dockDisposablesRef.current = [];
      dockApiRef.current = null;
    }
  }, [isDockRendered]);
  const projectPathForGenerate = useArxmlStore((s) => s.projectPath);
  const locale = useArxmlStore((s) => s.locale);
  const setInfo = useArxmlStore((s) => s.setInfo);

  // v1.42.1 MINOR T3 — extract diag-extract handlers. The hook
  // takes `odxModal` as an arg from Flow 2's `useFileViewerHandlers`
  // return (cross-flow parameter pattern per lesson
  // `cross-flow-state-reads-must-flow-through-hook-parameters`).
  // This is the 3rd confirmation for that lesson (1st: T1 used
  // dcmLauncher + odxPath as args; 2nd: T2 set up the contract for
  // T3 to consume odxModal as arg; 3rd: T3 actually consumes it).
  const {
    // 2 callbacks (Flow 3: ODX→Diagnostic Extract)
    handleExportOdxDiagnosticExtract,
    closeDiagExtractDialog,
    openExtractInWorkspace,
    // 2 read-only state slots (consumed by OdxViewer onExport prop
    // + DiagnosticExtractSuccessDialog mount)
    diagExtractModal,
    diagExtractExporting,
  } = useDiagExtractHandlers({ odxModal });
  const handleImportOdxDiagnosticExtract = useCallback(async (): Promise<void> => {
    const opened = await openOdxViewer();
    if (opened.kind !== 'open') return;
    await handleExportOdxDiagnosticExtract({ odxPath: opened.path });
  }, [openOdxViewer, handleExportOdxDiagnosticExtract]);
  const workspaceCtx = useMemo(
    () => ({
      handleAddEcucFromBswmd,
      handleContextMenu: handleContextMenu as never,
      // Task 12 — tree F2 / Delete reach the same rename / delete flows
      // the right-click menu uses (routed through handleContextMenuAction).
      handleRenameRequest,
      handleDeleteRequest,
      openProjectFromDialog,
      newProject,
      dbcOpen: dbcModal.kind !== 'closed',
      dbcPath: dbcModal.kind === 'open' ? dbcModal.path : '',
      dbcSummary: dbcModal.kind === 'open' ? dbcModal.summary : null,
      dbcOnClose: closeDbcViewer,
      odxOpen: odxModal.kind !== 'closed',
      odxPath: odxModal.kind === 'open' ? odxModal.path : '',
      odxSummary: odxModal.kind === 'open' ? odxModal.summary : null,
      odxOnClose: closeOdxViewer,
      odxOnExport: handleExportOdxDiagnosticExtract,
      odxExporting: diagExtractExporting,
    }),
    [
      handleAddEcucFromBswmd,
      handleContextMenu,
      handleRenameRequest,
      handleDeleteRequest,
      openProjectFromDialog,
      newProject,
      dbcModal,
      closeDbcViewer,
      odxModal,
      closeOdxViewer,
      handleExportOdxDiagnosticExtract,
      diagExtractExporting,
    ],
  );

  // UI v3 Task 8 — legacy ViewMenu 的「面板恢复」条目平移到新外壳的
  // 「视图」菜单（testid `menu-item-${id}` 原样保留）。事件带 PanelId
  // 载荷，App 侧在事件桥里转调这里。
  const handleTogglePanel = useCallback(
    (panelId: PanelId): void => {
      const api = dockApiRef.current;
      if (!api) return;
      const existing = api.getPanel(panelId);
      if (existing) {
        existing.api.setActive();
        return;
      }
      const def = getPanelDef(panelId);
      if (!def) return;
      if (def.defaultGroup === 'center') {
        const paramEditor = api.getPanel('param-editor');
        if (paramEditor) {
          api.addPanel({
            id: panelId,
            component: panelId,
            title: t(locale, def.titleKey as Parameters<typeof t>[1]),
            position: { referencePanel: 'param-editor', direction: 'within' },
          });
          return;
        }
      }
      if (def.defaultGroup === 'bottom') {
        const scriptPanel = api.getPanel('script-panel');
        if (scriptPanel) {
          api.addPanel({
            id: panelId,
            component: panelId,
            title: t(locale, def.titleKey as Parameters<typeof t>[1]),
            position: { referencePanel: 'script-panel', direction: 'within' },
          });
          return;
        }
        const paramEditor = api.getPanel('param-editor');
        if (paramEditor) {
          api.addPanel({
            id: panelId,
            component: panelId,
            title: t(locale, def.titleKey as Parameters<typeof t>[1]),
            position: { referencePanel: 'param-editor', direction: 'below' },
          });
          return;
        }
      }
      api.addPanel({
        id: panelId,
        component: panelId,
        title: t(locale, def.titleKey as Parameters<typeof t>[1]),
      });
    },
    [locale],
  );

  const handleResetLayout = useCallback((): void => {
    clearLayout();
    const api = dockApiRef.current;
    if (!api) return;
    api.clear();
    buildDefaultLayout(api);
  }, []);

  // UI v3 Task 19 — 双模式切换。spec §6.1 已知陷阱：从 registry 移除
  // viewer 组后，旧 dock 布局会因未知 panel id 被 `validatePanelIds`
  // 整份丢弃。回 dock 前把无效布局显式清掉，避免「静默丢失」。
  const handleToggleShellMode = useCallback((): void => {
    const next = useArxmlStore.getState().shellMode === 'dock' ? 'fixed' : 'dock';
    if (next === 'dock' && loadLayout() === null) clearLayout();
    useArxmlStore.getState().setShellMode(next);
  }, []);

  // v1.24.0 MINOR T3 — ODX→Diagnostic Extract export state machine.
  //
  // Mirrors the v1.23.0 T4 DBC wizard / v1.22.0 T3 ODX viewer pattern:
  // a discriminated union for the success dialog state (closed /
  // v1.24.0 MINOR T3 — ODX→Diagnostic Extract export state machine.
  // The `useDiagExtractHandlers` hook (defined in
  // `src/renderer/app/useDiagExtractHandlers.ts`) owns:
  //   - the `diagExtractModal` (closed / open-with-payload) state
  //   - the `diagExtractExporting` flag (useState, NOT useRef, so
  //     the OdxViewer button can read its live value and re-render
  //     the disabled label — button text switches to "Exporting…" /
  //     "导出中…"; the button's own disabled-when-exporting gate is
  //     the in-flight guard; the ref-based `odxInFlight` (Flow 2) only
  //     protects the upstream ODX-parse round-trip, not this export
  //     leg)
  //   - the 3 response branches (mirrors the T2 envelope):
  //     1. ok: true → open success dialog with demPath/dcmPath/stats
  //     2. ok: false + kind: 'read-failed' → store error toast
  //     3. ok: false + kind: 'write-failed' → store error toast
  //        (with rolledBack split per the v1.23.1 T1 L1 i18n-bypass
  //        pattern lesson — localiser owns the diagnostic text)
  // `useDiagExtractHandlers({ odxModal })` was called above (line
  // ~310) and returned `handleExportOdxDiagnosticExtract`,
  // `closeDiagExtractDialog`, and `diagExtractExporting` — all
  // consumed by JSX at line ~660 (OdxViewer onExport +
  // DiagnosticExtractSuccessDialog onClose + exporting prop).

  // v1.42.1 MINOR T4a — extract wizard + tour handlers into a
  // closure-scoped hook. 8 callbacks + 2 state slots + 2 in-flight
  // refs, all previously inlined in App.tsx. The hook preserves all
  // closure dependencies (useCallback deps arrays unchanged where
  // applicable) and all store subscription semantics (read-once via
  // getState() for ephemeral reads; subscribe for stable store
  // action refs).
  //
  // `tourState` + `tourLocale` are NOT exposed via the hook return —
  // they stay subscribed in the App.tsx shell because the
  // TourProvider JSX mount at line ~462+ consumes them directly.
  // This matches the T1 spec note about "viewMode isImportMerged"
  // (similar shape — derived value read at JSX level, not in a
  // hook).
  //
  // v1.56.0 Task 13 — the 4-step wizard owns its state machine; the
  // host supplies `pickDbcImportFile` (openDbc → path|null),
  // `dbcFullImportPreview` / `dbcFullImportCommit` (IPC wrappers + the
  // post-commit project reload inside the commit wrapper), and the
  // open/close flag `dbcImportWizardOpen` (replaces the legacy
  // 3-arm `dbcImportState`).
  const {
    // 6 wizard callbacks + 1 state slot
    openDbcImportWizard,
    closeDbcImportWizard,
    pickDbcImportFile,
    dbcFullImportPreview,
    dbcFullImportCommit,
    openXlsxBatchWizard,
    closeXlsxBatchWizard,
    // 4 tour callbacks
    onTourAdvance,
    onTourBack,
    onTourSkip,
    onTourFinish,
    // 2 read-only state slots
    dbcImportWizardOpen,
    xlsxBatchWizardOpen,
  } = useWizardHandlers();

  // tour state + locale subscribed in shell (consumed by TourProvider
  // JSX mount at line ~462+; not exposed via the hook return).
  const tourState = useArxmlStore((s) => s.tour);
  const tourLocale = useArxmlStore((s) => s.locale);
  const [odxImportWizardOpen, setOdxImportWizardOpen] = useState(false);
  const odxImportDirtyPaths = useArxmlStore((s) => [...s.dirtyPaths]);

  // UI v3 Task 8/10 — legacy AppHeader 的 handler 簇。组件拆掉后这些
  // 动作没有 prop 出口，改由 shell 事件桥调用（见下方 useEffect）。
  // `state.busy` 透传给 CommandBar 做 save 的飞行中守卫。
  const {
    onOpen: onOpenArxml,
    onSave,
    onSaveAll,
    onProjectOpen,
    onProjectSave,
    onCloseProjectClick,
    state: headerState,
  } = useAppHeaderHandlers();

  // legacy AppHeader 的外壳状态：版本号 + StencilWizard 开关 +
  // `experimental.stencilWizard` 特性开关。拆组件后由 App 持有，
  // StencilWizard 也改在 App 根部挂载（portal 到 body，位置无关）。
  const { appVersion, stencilOpen, stencilFlagOn, closeStencil } = useAppHeaderShell();

  // UI v3 — 外壳事件桥。菜单栏 / 命令条只 dispatch `ui-v3:*`，
  // 业务动作全部在这里映射，避免两处各写一份。
  //
  // 用 ref 持有最新 handler 映射 + 空依赖订阅一次：handler 大多是每次
  // 渲染重建的普通函数（useAppHeaderHandlers 的 `const` 模式），若写进
  // 依赖数组会每帧解绑重绑监听器。
  //
  // 复审建议：ref 赋值从 render 体挪进 `useLayoutEffect`（每次提交后跑，
  // 并发渲染下不会把未提交那次渲染的 handler 暴露给已挂载的监听器）。
  // layout effect 先于下方订阅用的 passive effect 执行，首帧顺序不变。
  const shellHandlersRef = useRef<Partial<Record<ShellEvent, () => void>>>({});
  // 带载荷的事件（目前只有 toggle-panel）单独走 ref，避免类型收窄混进
  // 无载荷映射表。
  const panelToggleRef = useRef(handleTogglePanel);

  useLayoutEffect(() => {
    shellHandlersRef.current = {
      [SHELL_EVENTS.openProject]: (): void => {
        void onProjectOpen();
      },
      [SHELL_EVENTS.save]: (): void => {
        void onSave();
      },
      [SHELL_EVENTS.saveAll]: (): void => {
        void onSaveAll();
      },
      [SHELL_EVENTS.saveProject]: (): void => {
        void onProjectSave();
      },
      [SHELL_EVENTS.closeProject]: (): void => {
        void onCloseProjectClick();
      },
      [SHELL_EVENTS.openArxml]: (): void => {
        void onOpenArxml();
      },
      [SHELL_EVENTS.openDbc]: (): void => {
        void openDbcViewer();
      },
      [SHELL_EVENTS.openOdx]: (): void => {
        void openOdxViewer();
      },
      [SHELL_EVENTS.openDbcImport]: (): void => {
        void openDbcImportWizard();
      },
      [SHELL_EVENTS.importOdxExtract]: (): void => {
        void handleImportOdxDiagnosticExtract();
      },
      [SHELL_EVENTS.openOdxImport]: (): void => {
        setOdxImportWizardOpen(true);
      },
      [SHELL_EVENTS.openXlsxBatch]: (): void => {
        void openXlsxBatchWizard();
      },
      [SHELL_EVENTS.openDcmConfig]: (): void => {
        handleOpenDcmConfig();
      },
      [SHELL_EVENTS.ecucFromBswmd]: (): void => {
        handleMenuSelectEcucModule();
      },
      // 走 legacy `stencil:open` CustomEvent，由 useAppHeaderShell 的
      // 监听器翻 `stencilOpen`——与 Cmd-K 命令面板同一条路径。
      [SHELL_EVENTS.openStencil]: (): void => {
        window.dispatchEvent(new CustomEvent('stencil:open'));
      },
      [SHELL_EVENTS.toggleScriptPanel]: (): void => {
        toggleScriptPanel();
      },
      [SHELL_EVENTS.resetLayout]: (): void => {
        handleResetLayout();
      },
      [SHELL_EVENTS.toggleShellMode]: (): void => {
        handleToggleShellMode();
      },
      [SHELL_EVENTS.generate]: (): void => {
        void handleGenerateClick();
      },
      // 本期未实现（撤销/重做 D10、关于、导入导出）：对应按钮在
      // AppMenuBar / CommandBar 里已 disabled + title 说明，不会派发
      // 事件；映射表保持空缺是显式契约，不是遗漏。
    };
    panelToggleRef.current = handleTogglePanel;
  });

  useEffect(() => {
    const names = Object.values(SHELL_EVENTS);
    const listener = (event: Event): void => {
      if (event.type === SHELL_EVENTS.togglePanel) {
        const panelId = (event as CustomEvent<PanelId>).detail;
        if (panelId !== undefined) panelToggleRef.current(panelId);
        return;
      }
      shellHandlersRef.current[event.type as ShellEvent]?.();
    };
    for (const name of names) document.addEventListener(name, listener);
    return () => {
      for (const name of names) document.removeEventListener(name, listener);
    };
  }, []);

  return (
    <TourProvider
      tourState={tourState}
      locale={tourLocale}
      onAdvance={onTourAdvance}
      onBack={onTourBack}
      onSkip={onTourSkip}
      onFinish={onTourFinish}
    >
      {/* UI v3 Task 20B — 壳层几何内联 Tailwind；`app-shell` 类名保留作锚点。
          h-screen = 100vh，bg-slate-50 = 原 #f8fafc。 */}
      <div className="app-shell flex h-screen flex-col bg-slate-50">
        <Shell
          busy={headerState.busy}
          generateBusy={generate.state === 'running'}
          stencilFlagOn={stencilFlagOn}
          // R-53：面板恢复项 / 重置布局只在 dockview 实际渲染时可点。
          isDockRendered={isDockRendered}
        />
        {/* Sprint 13+ — full-width error strip below the header. Reads
          store.error; AppHeader no longer renders the inline corner
          span. Clicking the message opens <ErrorViewerModal /> for
          the "view 窗口" affordance when the banner itself overflows. */}
        <ErrorBanner />
        {/* UI v3 Task 19 — WorkspaceContext 提到 <main> 外层（spec §6.3
          隐藏耦合之 1）：fixed 模式复用 LeftPanel / ParamEditor 时也要
          拿到 App 侧注入的回调，不能只包在 dock 分支里。 */}
        <WorkspaceContext.Provider value={workspaceCtx}>
          {/* UI v3 Task 20B — `workspace` 类名保留（R-3 契约：App.workspace-resize.test.tsx
              与 tests/e2e/dock-workbench.spec.ts 按 `.workspace` 查询），几何与底色内联。
              workspace 仍是 stretch 到剩余视口高度的单个 flex 容器，PanelGroup 才能算出像素尺寸；
              旧的 `display:grid; grid-template-columns: minmax(280px, 30%) 1fr` 会把 PanelGroup
              压进 0 宽轨道，故不恢复。 */}
          <main className="workspace flex min-h-0 flex-1 overflow-hidden bg-slate-200">
            {/* Sprint 13+ Stage 4 Q1 — resizable left/right column.
              `react-resizable-panels` replaces the previous fixed
              `minmax(280px, 30%) 1fr` grid in styles.css with a PanelGroup
              whose column widths the user can drag. Persistence lives
              in `Layout.tsx` via `useDefaultLayout({ id: 'workspace',
              panelIds })` (v4 has no `autoSaveId` prop). The Separator
              element is the drag handle — it carries the
              `data-testid="workspace-resize-h"` selector the workspace
              tests target. */}
            {isImportMerged ? (
              <div
                className="app-import-merged-grid"
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'minmax(280px, 30%) 1fr',
                  height: '100%',
                }}
              >
                <div className="app-import-merged-column" data-testid="app-import-merged-column">
                  <ModuleSelectionPanel />
                  <DiffTable />
                </div>
                <div data-tour-id="right-pane-content">
                  <PanelErrorBoundary panel="param-editor" locale={locale}>
                    <ParamEditor onOpenProject={openProjectFromDialog} onNewProject={newProject} />
                  </PanelErrorBoundary>
                </div>
              </div>
            ) : shellMode === 'dock' ? (
              <div style={{ height: '100%', width: '100%' }}>
                <DockviewReact
                  components={panelComponents}
                  onReady={handleDockReady}
                  theme={themeLight}
                />
              </div>
            ) : (
              <Layout mode="fixed" />
            )}
          </main>
        </WorkspaceContext.Provider>
        {scriptPanelOpen && !isDockRendered && (
          // Sprint 14 / Phase C (T14) — ScriptPanel sits below the
          // resizable workspace as a fixed-height strip; lazy-rendered
          // so CodeMirror is only loaded when the user explicitly opens
          // the panel (the panel toggle is in Shell — view menu →
          // btn-scripts-toggle, routed via ui-v3:toggle-script-panel).
          //
          // 最终审查 #5 — `!isDockRendered` 不能省：`script-panel` 同时在
          // `PANEL_REGISTRY` 里（dock 模式下由 dockview 挂载）。只判
          // `scriptPanelOpen` 的话，dock 下先开过脚本面板再从视图菜单点
          // `menu-item-script-panel`，会同时存在两份 ScriptPanel，各自的
          // CodeMirror 缓冲互不同步。spec §6.3.3 的「避免双挂载」在这里落实。
          <div className="app-script-panel-host" data-testid="app-script-panel-host">
            <PanelErrorBoundary panel="script-panel" locale={locale}>
              <ScriptPanel />
            </PanelErrorBoundary>
          </div>
        )}
        <ArxmlPanel />
        {/* UI v3 Task 21（R-62a）— 状态栏必须**最后**渲染：它是窗口最底部
            那一行（含 legacy 的语言切换 + 版本号，拆掉 AppHeader 后唯一入口）。
            原先排在 ScriptPanel / ArxmlPanel 之前，导致打开脚本面板时状态栏
            被夹在 workspace 与面板之间（surface-04 基线实测）。 */}
        <StatusBar appVersion={appVersion} />

        {/* v1.8.0 K — Stencil Wizard. legacy AppHeader 挂载；拆组件后
            由 App 根部持有，`shell:open-stencil` / Cmd-K 的 `stencil:open`
            事件都翻 `useAppHeaderShell` 的 stencilOpen 开关。 */}
        {stencilOpen && <StencilWizard onClose={closeStencil} />}

        {/* v1.21.0 Bug #5 — DBC viewer. Mounted at the root so the
            backdrop + modal sit above every workspace layer (same
            z-index strategy as the dialog hosts below). The modal is
            only in the DOM when `dbcModal.kind` is 'open' or 'error'. */}
        {dbcModal.kind !== 'closed' && (
          <DbcViewer
            open
            path={dbcModal.kind === 'open' ? dbcModal.path : ''}
            summary={dbcModal.kind === 'open' ? dbcModal.summary : null}
            error={dbcModal.kind === 'error' ? dbcModal.message : undefined}
            locale={useArxmlStore.getState().locale}
            onClose={closeDbcViewer}
          />
        )}

        {/* v1.22.0 T3 — ODX viewer. Mirrors the DBC viewer mount:
            root-level (backdrop above all workspace layers), z-index
            9996 inside the modal CSS, modal only in DOM when
            `odxModal.kind` is 'open' or 'error'. Decoupled state
            machine from DBC so a slow DBC parse does not block ODX
            import (and vice versa). */}
        {odxModal.kind !== 'closed' && (
          <OdxViewer
            open
            path={odxModal.kind === 'open' ? odxModal.path : ''}
            summary={odxModal.kind === 'open' ? odxModal.summary : null}
            error={odxModal.kind === 'error' ? odxModal.message : undefined}
            locale={useArxmlStore.getState().locale}
            onClose={closeOdxViewer}
            onExport={handleExportOdxDiagnosticExtract}
            exporting={diagExtractExporting}
          />
        )}

        {/* v1.24.0 MINOR T3 — Diagnostic Extract success dialog.
            Mounted at the root so its z-index 9997 sits above the
            OdxViewer (9996). Only in DOM while `diagExtractModal.kind`
            is 'open' — the dialog is dismissable via the close
            button, Escape, or backdrop-click (mirrors OdxViewer
            a11y pattern). */}
        {diagExtractModal.kind === 'open' && (
          <DiagnosticExtractSuccessDialog
            open
            demPath={diagExtractModal.demPath}
            dcmPath={diagExtractModal.dcmPath}
            stats={diagExtractModal.stats}
            locale={useArxmlStore.getState().locale}
            onClose={closeDiagExtractDialog}
            onOpenInWorkspace={openExtractInWorkspace}
          />
        )}

        {/* v1.56.0 Task 13 — DBC full-import 4-step wizard
            (source-target → policy → preview → apply). Mounted at the
            root so the backdrop + modal sit above every workspace
            layer (z-index 9998 inside the wizard CSS). The wizard
            owns the state machine + preview/commit orchestration; the
            host supplies the DBC picker (`pickDbcImportFile`), the
            preview/commit IPC wrappers (`dbcFullImportPreview` /
            `dbcFullImportCommit` — the commit wrapper reloads the
            project on success so the freshly-written Com/CanIf/PduR
            ARXMLs are re-parsed into the store), and the dirty-docs
            list (`dirtyDocPaths` from the store; the dirty judgment on
            the server side, spec §6.2). The profileId is pinned to the
            built-in AUTOSAR R22 CAN profile until Phase 2. */}
        {dbcImportWizardOpen && (
          <DbcImportWizard
            onClose={closeDbcImportWizard}
            locale={useArxmlStore.getState().locale}
            dirtyDocPaths={odxImportDirtyPaths}
            profileId={AUTOSAR_R22_CAN_PROFILE_ID}
            onPickDbc={pickDbcImportFile}
            onPreview={dbcFullImportPreview}
            onCommit={dbcFullImportCommit}
          />
        )}

        {/* v1.25.0 T5 — Excel→Com-Stack ECUC batch 3-step wizard.
            Mounted at the root so the backdrop + modal sit above
            every workspace layer (z-index 9997 inside the wizard
            CSS — sits below DbcImportWizard at 9998 so an unfinished
            import cannot block a DBC import click). The wizard
            owns the 3-IPC round-trip internally (writeBatchTemplate
            / parseBatch / commitBatch); the host only owns
            open/close + per-error / per-success toasts + the
            post-commit project reload (mirrors the v1.23.0 T4 DBC
            wizard pattern). */}
        {odxImportWizardOpen && (
          <OdxImportWizard
            onClose={(): void => setOdxImportWizardOpen(false)}
            locale={locale}
            projectManifestPath={projectPathForGenerate}
            dirtyDocPaths={odxImportDirtyPaths}
          />
        )}

        {xlsxBatchWizardOpen && (
          <XlsxBatchWizard
            onClose={closeXlsxBatchWizard}
            projectManifestPath={useArxmlStore.getState().projectPath ?? ''}
            locale={useArxmlStore.getState().locale}
            onError={(message: string): void => {
              setStoreError(message);
            }}
            onSuccess={(summary: string): void => {
              setInfo(summary);
              // Post-commit project reload — mirrors the v1.23.0 T4
              // DBC wizard's reload flow so the store re-parses the
              // freshly-written Com / CanIf / PduR ARXMLs. Without
              // the reload, the user sees stale ECUC values until
              // they manually reopen the project.
              const api = window.autosarApi;
              if (api !== undefined) {
                const projPath = useArxmlStore.getState().projectPath;
                if (projPath !== null) {
                  void api
                    .projectReload({ manifestPath: projPath })
                    .then((reload) => {
                      if (reload.kind === 'read-failed') {
                        setStoreError(
                          t(useArxmlStore.getState().locale, 'app.error.openProjectFailed', {
                            message: reload.message,
                          }),
                        );
                      } else {
                        const proj = useArxmlStore.getState().project;
                        if (proj !== null) {
                          // Bug 6 fix — same dirname normalisation as
                          // the dBC apply path above; toManifestRelative
                          // expects the manifest directory, not the
                          // manifest file path.
                          const xlsxManifestDir = dirname(projPath);
                          const docs: { rel: string; path: string; content: string }[] = [];
                          const bswmds: { rel: string; path: string; content: string }[] = [];
                          const docsRelSet = new Set(proj.valueArxmlPaths);
                          for (const f of reload.files) {
                            const rel = toManifestRelative(xlsxManifestDir, f.path) ?? f.path;
                            if (docsRelSet.has(rel)) {
                              docs.push({ rel, path: f.path, content: f.content });
                            } else {
                              bswmds.push({ rel, path: f.path, content: f.content });
                            }
                          }
                          useArxmlStore.getState().openProject({
                            manifestPath: projPath,
                            manifest: reload.manifest,
                            docs,
                            bswmds,
                          });
                        }
                      }
                    })
                    .catch((reloadErr: unknown) => {
                      setStoreError(
                        t(useArxmlStore.getState().locale, 'app.error.openProjectFailed', {
                          message:
                            reloadErr instanceof Error ? reloadErr.message : String(reloadErr),
                        }),
                      );
                    });
                }
              }
            }}
          />
        )}

        {/* v1.46.1 PATCH T2 — Dialog hosts extracted into AppShell component
          (clipped VERBATIM per lesson
          `function-extract-must-clip-verbatim-not-reimplement` 2/3).
          See src/renderer/hooks/useAppShell.tsx for the 117-LoC dialog
          block that previously lived here. Mount order preserved:
          ConfirmRoot before NewProjectDialog. */}
        <AppShell
          locale={locale}
          ecucPickerOpen={ecucPickerOpen}
          preSelectedBswmdPath={preSelectedBswmdPath}
          handleConfirmEcucPicker={handleConfirmEcucPicker}
          handleCloseEcucPicker={handleCloseEcucPicker}
          handleContextMenuAction={handleContextMenuAction}
          handleNewProjectSubmit={handleNewProjectSubmit}
          dcmLauncher={dcmLauncher}
          bswmdHasDcm={{ dcmBswmdPath: bswmdHasDcm.dcmBswmdPath }}
        />
      </div>
    </TourProvider>
  );
}
