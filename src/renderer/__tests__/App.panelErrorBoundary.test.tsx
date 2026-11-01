// @vitest-environment jsdom
// P2 (spec §9.13) — fault injection at the App mount points: a throwing
// ParamEditor / ScriptPanel degrades to its in-panel error card while
// the rest of the shell keeps working.
// Reality note (ledger R1): scriptPanelOpen is useAppMainHandlers-local
// state, so the ScriptPanel case opens via the shell's view menu
// (UI v3 Task 8 — the toggle moved into the 视图 menu; its dispatch
// reaches the same handler through the SHELL_EVENTS bridge).
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { App } from '../App.jsx';

// UI v3 Task 19: 默认布局是 fixed，ParamEditor 由 shell/Layout 直接渲染
// （不再经 dock 的 ParamEditorWrapper），Layout 自己包了
// PanelErrorBoundary。因此 fault injection 改为 mock ParamEditor 本身。
vi.mock('../components/editor/ParamEditor.js', () => ({
  ParamEditor: (): never => {
    throw new Error('boom: param editor fault');
  },
}));

const consoleErrorSpy = vi.spyOn(console, 'error').mockImplementation(() => undefined);
afterEach(() => {
  cleanup();
  consoleErrorSpy.mockClear();
});

describe('App local error boundaries (P2 fault injection)', () => {
  it('throwing ParamEditor degrades to panel-error-param-editor; header survives', () => {
    render(<App />);
    expect(screen.getByTestId('panel-error-param-editor')).toHaveTextContent(
      'boom: param editor fault',
    );
    expect(screen.getByTestId('app-header')).toBeInTheDocument();
  });

  it('throwing ScriptPanel degrades to panel-error-script-panel inside its host', () => {
    render(<App />);
    // UI v3 R-12：toggle 在「视图」菜单内，需先开菜单。
    fireEvent.click(screen.getByTestId('btn-view-menu'));
    fireEvent.click(screen.getByTestId('btn-scripts-toggle'));
    const host = screen.getByTestId('app-script-panel-host');
    expect(host.querySelector('[data-testid="panel-error-script-panel"]')).not.toBeNull();
    expect(screen.getByTestId('app-header')).toBeInTheDocument();
  });
});
