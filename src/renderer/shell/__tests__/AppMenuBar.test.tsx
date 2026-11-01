// @vitest-environment jsdom
//
// UI v3 Task 5 — AppMenuBar 行为测试。
// 菜单项 testid 沿用 AppHeader 的 legacy 命名（控制者裁决 R-2/R-10），
// 但交互路径变了：e2e 需先开菜单栏对应菜单，再点项（详见 task-5-report.md
// 的受影响 e2e 清单）。
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { t } from '@shared/i18n/index.js';

import { useArxmlStore } from '../../store/useArxmlStore.js';
import { AppMenuBar } from '../AppMenuBar.js';
import { SHELL_EVENTS } from '../events.js';

/** 当前 locale 下「本期未实现」的 title 原文（默认 zh-CN）。 */
function notImplementedHint(): string {
  return t(useArxmlStore.getState().locale, 'shell.notImplementedHint');
}

afterEach(() => {
  cleanup();
  useArxmlStore.getState().clear();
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
    expect(screen.getByTestId('btn-project-new')).toBeInTheDocument();
    expect(screen.getByTestId('btn-project-open')).toBeInTheDocument();
  });

  it('closes the panel on Escape', async () => {
    const user = userEvent.setup();
    render(<AppMenuBar />);
    await user.click(screen.getByRole('button', { name: '文件' }));
    expect(screen.getByTestId('btn-project-new')).toBeInTheDocument();
    await user.keyboard('{Escape}');
    expect(screen.queryByTestId('btn-project-new')).not.toBeInTheDocument();
  });

  it('moves focus into the menu panel when opened (WAI-ARIA menubar)', async () => {
    const user = userEvent.setup();
    render(<AppMenuBar />);
    await user.click(screen.getByRole('button', { name: '文件' }));
    // 焦点必须在面板内，否则读屏用户打开菜单后仍在标题上
    const panel = screen.getByRole('menu');
    expect(panel.contains(document.activeElement)).toBe(true);
  });

  it('keeps the legacy testids e2e already clicks (R-2 / R-10)', async () => {
    const user = userEvent.setup();
    render(<AppMenuBar />);
    await user.click(screen.getByTestId('btn-menu-toggle'));
    for (const id of [
      'btn-project-new',
      'btn-project-open',
      'btn-project-save',
      'btn-project-close',
      'btn-save-all',
      'btn-open',
      'btn-open-dbc',
      'btn-open-odx',
      'btn-open-dcm-config',
      'btn-import-dbc-com',
      'btn-import-odx-diagnostic-extract',
      'btn-import-odx-full',
      'btn-import-xlsx-batch',
      'btn-ecuc-from-bswmd',
      'btn-stencil-new',
    ]) {
      expect(screen.getByTestId(id), id).toBeInTheDocument();
    }

    await user.click(screen.getByTestId('btn-view-menu'));
    for (const id of ['btn-reset-layout', 'btn-scripts-toggle']) {
      expect(screen.getByTestId(id), id).toBeInTheDocument();
    }
  });

  it('dispatches SHELL_EVENTS.saveAll when the save-all item is clicked', async () => {
    const user = userEvent.setup();
    const onSaveAll = vi.fn();
    document.addEventListener(SHELL_EVENTS.saveAll, onSaveAll);
    render(<AppMenuBar />);
    await user.click(screen.getByTestId('btn-menu-toggle'));
    // 「全部保存」只在有脏文件时可点（legacy canSaveAll 语义）。
    expect(screen.getByTestId('btn-save-all')).toBeDisabled();
    useArxmlStore.setState({ dirtyPaths: new Set(['/tmp/a.arxml']) });
    await user.click(screen.getByTestId('btn-save-all'));
    expect(onSaveAll).toHaveBeenCalledTimes(1);
    document.removeEventListener(SHELL_EVENTS.saveAll, onSaveAll);
  });

  it('closes the panel after clicking a menu item', async () => {
    const user = userEvent.setup();
    render(<AppMenuBar />);
    await user.click(screen.getByTestId('btn-menu-toggle'));
    await user.click(screen.getByTestId('btn-project-new'));
    expect(screen.queryByRole('menu')).not.toBeInTheDocument();
  });

  it('returns focus to its trigger button when closed with Escape', async () => {
    const user = userEvent.setup();
    render(<AppMenuBar />);
    await user.click(screen.getByTestId('btn-menu-toggle'));
    await user.keyboard('{Escape}');
    expect(screen.getByTestId('btn-menu-toggle')).toHaveFocus();
  });

  // Task 8 迁移：legacy AppHeader.scripts.test.tsx 的 stencil flag gate。
  // 特性开关（experimental.stencilWizard）由 App 透传，关闭时不渲染入口。
  it('hides the stencil entry when stencilFlagOn is false', async () => {
    const user = userEvent.setup();
    render(<AppMenuBar stencilFlagOn={false} />);
    await user.click(screen.getByTestId('btn-menu-toggle'));
    expect(screen.queryByTestId('btn-stencil-new')).not.toBeInTheDocument();
  });

  it('dispatches SHELL_EVENTS.openStencil when the stencil entry is clicked', async () => {
    const user = userEvent.setup();
    const onOpenStencil = vi.fn();
    document.addEventListener(SHELL_EVENTS.openStencil, onOpenStencil);
    render(<AppMenuBar />);
    await user.click(screen.getByTestId('btn-menu-toggle'));
    await user.click(screen.getByTestId('btn-stencil-new'));
    expect(onOpenStencil).toHaveBeenCalledTimes(1);
    document.removeEventListener(SHELL_EVENTS.openStencil, onOpenStencil);
  });

  // Task 8 迁移：legacy AppHeader.{dbc,odx,dcmConfig,odxImport}.test.tsx 逐个
  // 断言「点菜单项 → 调对应 prop」。现在 prop 换成 SHELL_EVENTS，逐个锁事件。
  it('dispatches the matching shell event for every legacy file-menu command', async () => {
    const user = userEvent.setup();
    const pairs: ReadonlyArray<readonly [string, string]> = [
      ['btn-project-open', SHELL_EVENTS.openProject],
      ['btn-project-save', SHELL_EVENTS.saveProject],
      ['btn-save-all', SHELL_EVENTS.saveAll],
      ['btn-project-close', SHELL_EVENTS.closeProject],
      ['btn-open', SHELL_EVENTS.openArxml],
      ['btn-open-dbc', SHELL_EVENTS.openDbc],
      ['btn-open-odx', SHELL_EVENTS.openOdx],
      ['btn-import-dbc-com', SHELL_EVENTS.openDbcImport],
      ['btn-import-odx-diagnostic-extract', SHELL_EVENTS.importOdxExtract],
      ['btn-import-odx-full', SHELL_EVENTS.openOdxImport],
      ['btn-import-xlsx-batch', SHELL_EVENTS.openXlsxBatch],
      ['btn-open-dcm-config', SHELL_EVENTS.openDcmConfig],
      ['btn-ecuc-from-bswmd', SHELL_EVENTS.ecucFromBswmd],
      ['btn-stencil-new', SHELL_EVENTS.openStencil],
    ];
    for (const [testId, event] of pairs) {
      // 让依赖前置条件的项可点：save-all 要脏文件，project-close 要项目。
      useArxmlStore.setState({ dirtyPaths: new Set(['/tmp/a.arxml']), project: {} as never });
      const spy = vi.fn();
      document.addEventListener(event, spy);
      render(<AppMenuBar />);
      await user.click(screen.getByTestId('btn-menu-toggle'));
      await user.click(screen.getByTestId(testId));
      expect(spy, testId).toHaveBeenCalledTimes(1);
      document.removeEventListener(event, spy);
      cleanup();
    }
  });

  // Task 8 迁移：legacy ViewMenu.test.tsx 的面板恢复事件（带 PanelId 载荷）。
  it('dispatches toggle-panel with the panel id from the view menu', async () => {
    const user = userEvent.setup();
    const onTogglePanel = vi.fn();
    document.addEventListener(SHELL_EVENTS.togglePanel, onTogglePanel);
    render(<AppMenuBar />);
    await user.click(screen.getByTestId('btn-view-menu'));
    await user.click(screen.getByTestId('menu-item-project'));
    expect(onTogglePanel).toHaveBeenCalledTimes(1);
    expect((onTogglePanel.mock.calls[0]?.[0] as CustomEvent).detail).toBe('project');
    document.removeEventListener(SHELL_EVENTS.togglePanel, onTogglePanel);
  });

  it('dispatches reset-layout and toggle-script-panel from the view menu', async () => {
    const user = userEvent.setup();
    const onReset = vi.fn();
    const onToggleScripts = vi.fn();
    document.addEventListener(SHELL_EVENTS.resetLayout, onReset);
    document.addEventListener(SHELL_EVENTS.toggleScriptPanel, onToggleScripts);
    render(<AppMenuBar />);

    await user.click(screen.getByTestId('btn-view-menu'));
    await user.click(screen.getByTestId('btn-reset-layout'));
    expect(onReset).toHaveBeenCalledTimes(1);

    await user.click(screen.getByTestId('btn-view-menu'));
    await user.click(screen.getByTestId('btn-scripts-toggle'));
    expect(onToggleScripts).toHaveBeenCalledTimes(1);

    document.removeEventListener(SHELL_EVENTS.resetLayout, onReset);
    document.removeEventListener(SHELL_EVENTS.toggleScriptPanel, onToggleScripts);
  });

  // Task 8 迁移：legacy 的项目 chip × 只在有项目时渲染；新菜单项常驻，
  // 用 disabled 表达同一前置条件。
  it('disables project-close while no project is open', async () => {
    const user = userEvent.setup();
    render(<AppMenuBar />);
    await user.click(screen.getByTestId('btn-menu-toggle'));
    expect(screen.getByTestId('btn-project-close')).toBeDisabled();
  });

  // I-1（复审）：undo/redo/about/导入导出在本期没有 handler，工作台模式
  // 在 Task 19 才有。它们必须 disabled + title，不能是「点了没反应」的活按钮。
  it('keeps not-yet-implemented menu items disabled with a title (I-1)', async () => {
    const user = userEvent.setup();
    render(<AppMenuBar />);

    await user.click(screen.getByTestId('btn-menu-toggle'));
    for (const id of ['menu-import-export', 'btn-project-close']) {
      expect(screen.getByTestId(id), id).toBeDisabled();
    }

    await user.click(screen.getByTestId('menu-edit-trigger'));
    for (const id of ['menu-undo', 'menu-redo']) {
      const item = screen.getByTestId(id);
      expect(item, id).toBeDisabled();
      expect(item.getAttribute('title'), id).toBe(notImplementedHint());
    }

    await user.click(screen.getByTestId('btn-view-menu'));
    const dockMode = screen.getByTestId('menu-toggle-dock-mode');
    expect(dockMode).toBeDisabled();
    expect(dockMode.getAttribute('title')).toBe(notImplementedHint());

    await user.click(screen.getByTestId('menu-help-trigger'));
    const about = screen.getByTestId('menu-about');
    expect(about).toBeDisabled();
    expect(about.getAttribute('title')).toBe(notImplementedHint());
  });
});
