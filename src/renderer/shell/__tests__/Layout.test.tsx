// @vitest-environment jsdom
//
// UI v3 Task 19 — fixed 模式三栏（spec §6.2）。
//
// 契约：
//   1. 左 / 中 / 底三个区域挂载（`layout-left` / `layout-center` / `layout-bottom`）。
//   2. 左栏复用 LeftPanel（`left-tab-files` 来自它），中栏是 ParamEditor
//      （空态 `<section aria-label="Parameter editor">`）。
//   3. Layout 自己**不**渲染 ScriptPanel —— 它是 App.tsx 的
//      `app-script-panel-host` 独占挂载（4 处隐藏耦合之 3，避免双挂载）。
//   4. 两个回调来自 WorkspaceContext（fixed 模式也必须由 App 包 Provider）。
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import type * as ReactResizablePanels from 'react-resizable-panels';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { t } from '../../../shared/i18n/index.js';
import { WorkspaceContext, type WorkspaceContextValue } from '../../panels/WorkspaceContext.js';
import { useArxmlStore } from '../../store/useArxmlStore.js';
import { Layout } from '../Layout.js';

/**
 * R-54：只断言 `WORKSPACE_PANEL_SIZES` 常量是自证循环 —— 有人把 JSX 改回
 * `defaultSize={30}`（number = px）时测试仍绿。这里把 Panel 换成透传桩，
 * 捕获 Layout **实际传给 Panel 的 props**，钉住「字符串且带 %」这条契约
 * （R-50：react-resizable-panels v4 把 number 当像素）。
 */
interface CapturedPanelProps {
  readonly id?: string;
  readonly defaultSize?: unknown;
  readonly minSize?: unknown;
}

const capturedPanels = vi.hoisted(() => [] as CapturedPanelProps[]);

vi.mock('react-resizable-panels', async (importOriginal) => {
  const actual = await importOriginal<typeof ReactResizablePanels>();
  return {
    ...actual,
    Panel: (props: {
      id?: string;
      defaultSize?: unknown;
      minSize?: unknown;
      children?: ReactNode;
    }) => {
      capturedPanels.push({
        id: props.id,
        defaultSize: props.defaultSize,
        minSize: props.minSize,
      });
      return <div data-testid={`panel-${props.id ?? 'unknown'}`}>{props.children}</div>;
    },
  };
});

afterEach(() => {
  cleanup();
  capturedPanels.length = 0;
});

beforeEach(() => {
  useArxmlStore.getState().setLocale('en');
});

function makeCtx(overrides: Partial<WorkspaceContextValue> = {}): WorkspaceContextValue {
  return {
    handleAddEcucFromBswmd: vi.fn(),
    handleContextMenu: vi.fn(),
    handleRenameRequest: vi.fn(),
    handleDeleteRequest: vi.fn(),
    openProjectFromDialog: vi.fn(),
    newProject: vi.fn(),
    dbcOpen: false,
    dbcPath: '',
    dbcSummary: null,
    dbcOnClose: vi.fn(),
    odxOpen: false,
    odxPath: '',
    odxSummary: null,
    odxOnClose: vi.fn(),
    odxOnExport: vi.fn(),
    odxExporting: false,
    ...overrides,
  };
}

describe('Layout (fixed mode)', () => {
  it('renders left, center, bottom columns', () => {
    render(<Layout mode="fixed" />);
    expect(screen.getByTestId('layout-left')).toBeInTheDocument();
    expect(screen.getByTestId('layout-center')).toBeInTheDocument();
    expect(screen.getByTestId('layout-bottom')).toBeInTheDocument();
  });

  it('reuses LeftPanel (tab bar + tour id) and ParamEditor', () => {
    render(<Layout mode="fixed" />);
    // LeftPanel 自带的三 tab 与 tour 锚点。
    expect(screen.getByTestId('left-tab-project')).toBeInTheDocument();
    expect(screen.getByTestId('left-tab-files')).toBeInTheDocument();
    expect(screen.getByTestId('left-tab-validate')).toBeInTheDocument();
    expect(document.querySelector('[data-tour-id="left-panel"]')).not.toBeNull();
    // ParamEditor 的空态（未选中任何节点）。
    expect(document.querySelector('section[aria-label="Parameter editor"]')).not.toBeNull();
  });

  it('does not render a second ScriptPanel (dedupe with app-script-panel-host)', () => {
    render(<Layout mode="fixed" />);
    expect(screen.queryAllByTestId('script-panel')).toHaveLength(0);
  });

  it('wires ParamEditor callbacks from WorkspaceContext', () => {
    const ctx = makeCtx();
    render(
      <WorkspaceContext.Provider value={ctx}>
        <Layout mode="fixed" />
      </WorkspaceContext.Provider>,
    );
    fireEvent.click(screen.getByText(t('en', 'editor.empty.newProject')));
    expect(ctx.newProject).toHaveBeenCalledTimes(1);
  });

  // R-50 回归：react-resizable-panels v4 把 number 尺寸按**像素**解释，
  // 百分比必须传字符串。写成 30 / 15 会让左栏下限变成 15px。
  // R-54：断言捕获到的**真实 props**，而不是常量本身 —— 常量与 JSX 之间
  // 若脱钩（例如 JSX 改回字面量 30），这里必须红。真实 flex-basis 由
  // e2e（Playwright）覆盖。
  it('passes percentage sizes to the Panel props so the panels keep the old minmax(280px, 30%) semantics', () => {
    render(<Layout mode="fixed" />);

    const byId = (id: string): CapturedPanelProps | undefined =>
      capturedPanels.find((p) => p.id === id);
    const left = byId('workspace-left');
    const right = byId('workspace-right');
    expect(left, 'workspace-left Panel 未渲染').toBeDefined();
    expect(right, 'workspace-right Panel 未渲染').toBeDefined();

    for (const panel of [left, right]) {
      for (const [name, value] of [
        ['defaultSize', panel?.defaultSize],
        ['minSize', panel?.minSize],
      ] as const) {
        expect(typeof value, `${panel?.id}.${name} 必须是字符串`).toBe('string');
        expect(value as string, `${panel?.id}.${name}`).toMatch(/^\d+%$/);
      }
    }

    // 数值沿用旧 CSS 的 minmax(280px, 30%)。
    expect({ defaultSize: left?.defaultSize, minSize: left?.minSize }).toEqual({
      defaultSize: '30%',
      minSize: '15%',
    });
    expect({ defaultSize: right?.defaultSize, minSize: right?.minSize }).toEqual({
      defaultSize: '70%',
      minSize: '25%',
    });
  });

  // R-51：tour 第 4 步锚定 right-pane-content，fixed 成为默认模式后
  // 中栏必须继续暴露该锚点。
  it('keeps the right-pane-content tour anchor on the center pane', () => {
    render(<Layout mode="fixed" />);
    const center = screen.getByTestId('layout-center');
    expect(center.getAttribute('data-tour-id')).toBe('right-pane-content');
  });
});
