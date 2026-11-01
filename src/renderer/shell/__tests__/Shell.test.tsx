// @vitest-environment jsdom
//
// UI v3 Task 8 — Shell 契约保全（spec §4.3）。
//
// Shell 取代 legacy AppHeader 成为顶栏容器，必须原样保住：
//   1. `data-testid="app-header"` —— 10 个 e2e 用它等外壳挂载完成；
//   2. `data-tour-id="app-header"` —— onboarding tour 第 1 步的锚点；
//   3. 13 个 legacy testid（容器 + 12 个菜单项）—— e2e 直接点击；
//   4. R-13：与新组件重复的 testid（btn-save / btn-generate /
//      btn-scripts-toggle / btn-menu-toggle / btn-view-menu）在整棵
//      树里只能有一份，否则 `getByTestId` 报 multiple elements。
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { useArxmlStore } from '../../store/useArxmlStore.js';
import { Shell } from '../Shell.js';

afterEach(() => {
  cleanup();
  useArxmlStore.getState().clear();
});

beforeEach(() => {
  useArxmlStore.getState().setLocale('en');
});

/** 15 个 legacy 菜单项 testid（原 components/AppHeader.tsx 的 JSX）。 */
const LEGACY_FILE_MENU_IDS = [
  'btn-project-new',
  'btn-project-open',
  'btn-project-save',
  'btn-save-all',
  'btn-project-close',
  'btn-open',
  'btn-open-dbc',
  'btn-open-odx',
  'btn-import-dbc-com',
  'btn-import-odx-diagnostic-extract',
  'btn-import-odx-full',
  'btn-import-xlsx-batch',
  'btn-open-dcm-config',
  'btn-ecuc-from-bswmd',
  'btn-stencil-new',
] as const;

describe('Shell — 契约保全（spec §4.3）', () => {
  it('keeps data-testid="app-header" on the top bar', () => {
    render(<Shell />);
    expect(screen.getByTestId('app-header')).toBeInTheDocument();
  });

  it('keeps data-tour-id="app-header" for onboarding step 1', () => {
    render(<Shell />);
    expect(screen.getByTestId('app-header').getAttribute('data-tour-id')).toBe('app-header');
  });

  // C-1：tour 第 5 步指向 app-save（tourTargets.ts:59）。拆 AppHeader 时
  // 它随 AppHeaderActionBar 一起消失，必须在命令条的 btn-save 上补回，
  // 否则运行时退化为居中气泡且不报错。
  it('keeps data-tour-id="app-save" on the command bar save button', () => {
    render(<Shell />);
    expect(screen.getByTestId('btn-save').getAttribute('data-tour-id')).toBe('app-save');
  });

  // C-2：spec §4.2 顶栏右侧保留项目 chip（§4.3 A 点名 app-project-chip）。
  // 携带项目名 + 路径 tooltip + 可访问名称（原 AppHeader chip 测试的契约）。
  it('renders the project chip with name, path tooltip and aria-label when a project is open', () => {
    useArxmlStore.setState({
      project: { name: 'TestProj' } as never,
      projectPath: '/p/test.autosarcfg.json',
    });
    render(<Shell />);
    const chip = screen.getByTestId('app-project-chip');
    expect(chip).toBeInTheDocument();
    expect(chip).toHaveTextContent('TestProj');
    expect(chip.getAttribute('title')).toBe('/p/test.autosarcfg.json');
    expect(chip.getAttribute('aria-label')).toMatch(/TestProj/);
  });

  it('does not render the project chip when no project is open', () => {
    render(<Shell />);
    expect(screen.queryByTestId('app-project-chip')).toBeNull();
  });

  // R-13：关闭项目的唯一入口是文件菜单的 btn-project-close；chip 只展示，
  // 不能再发射同名 testid（菜单打开时全树仍恰好 1 个）。
  it('does not duplicate btn-project-close on the project chip (R-13)', () => {
    useArxmlStore.setState({
      project: { name: 'TestProj' } as never,
      projectPath: '/p/test.autosarcfg.json',
    });
    render(<Shell />);
    const chip = screen.getByTestId('app-project-chip');
    expect(chip.querySelector('[data-testid="btn-project-close"]')).toBeNull();
    fireEvent.click(screen.getByTestId('btn-menu-toggle'));
    expect(screen.getAllByTestId('btn-project-close')).toHaveLength(1);
  });

  it('mounts menu bar, command bar and breadcrumb', () => {
    render(<Shell />);
    expect(screen.getByTestId('app-menubar')).toBeInTheDocument();
    expect(screen.getByTestId('command-bar')).toBeInTheDocument();
    expect(screen.getByTestId('breadcrumb')).toBeInTheDocument();
  });

  it('keeps every legacy file-menu testid e2e already clicks', () => {
    render(<Shell />);
    fireEvent.click(screen.getByTestId('btn-menu-toggle'));
    for (const id of LEGACY_FILE_MENU_IDS) {
      expect(screen.getByTestId(id), id).toBeInTheDocument();
    }
  });

  it('keeps the legacy view-menu testids (scripts toggle + layout reset)', () => {
    render(<Shell />);
    fireEvent.click(screen.getByTestId('btn-view-menu'));
    expect(screen.getByTestId('btn-scripts-toggle')).toBeInTheDocument();
    expect(screen.getByTestId('btn-reset-layout')).toBeInTheDocument();
    // dock-workbench e2e 逐个点这些面板恢复项。
    for (const id of [
      'project',
      'files',
      'validation',
      'arxml-tree',
      'param-editor',
      'script-panel',
      'diagnostics',
    ]) {
      expect(screen.getByTestId(`menu-item-${id}`), id).toBeInTheDocument();
    }
  });

  // R-12：交互路径变了 —— legacy 的两级容器（menu-project-trigger /
  // menu-view-trigger）与保存溢出菜单不存在了。testid 若残留会让 e2e
  // 点到不存在的元素，或让 getByTestId 命中两个。
  it('does not keep the legacy menu containers (R-12 interaction path changed)', () => {
    render(<Shell />);
    expect(screen.queryByTestId('menu-project-trigger')).toBeNull();
    expect(screen.queryByTestId('menu-view-trigger')).toBeNull();
    expect(screen.queryByTestId('btn-save-overflow')).toBeNull();
  });

  // R-13：这几个 testid 在 AppHeader 子组件里也有一份，拆掉后只能剩
  // 新外壳的一份。文件菜单打开时断言整棵树仍然各只有 1 个。
  it('exposes each duplicated testid exactly once (R-13)', () => {
    render(<Shell />);
    for (const id of ['btn-save', 'btn-generate', 'btn-menu-toggle', 'btn-view-menu']) {
      expect(screen.getAllByTestId(id), id).toHaveLength(1);
    }
    fireEvent.click(screen.getByTestId('btn-menu-toggle'));
    fireEvent.click(screen.getByTestId('btn-view-menu'));
    expect(screen.getAllByTestId('btn-scripts-toggle')).toHaveLength(1);
  });

  it('hides the stencil entry when the experimental flag is off', () => {
    render(<Shell stencilFlagOn={false} />);
    fireEvent.click(screen.getByTestId('btn-menu-toggle'));
    expect(screen.queryByTestId('btn-stencil-new')).toBeNull();
  });

  it('passes the busy flag down to the command bar save button', () => {
    useArxmlStore.getState().addDocument({ version: '4.4', packages: [] } as never, '/p/A.arxml');
    useArxmlStore.setState({ dirtyPaths: new Set(['/p/A.arxml']) });
    const { rerender } = render(<Shell />);
    expect(screen.getByTestId('btn-save')).toBeEnabled();
    rerender(<Shell busy />);
    expect(screen.getByTestId('btn-save')).toBeDisabled();
  });
});
