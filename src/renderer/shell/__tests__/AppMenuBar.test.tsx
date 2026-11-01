// @vitest-environment jsdom
//
// UI v3 Task 5 — AppMenuBar 行为测试。
// 菜单项 testid 沿用 AppHeader 的 legacy 命名（控制者裁决 R-2/R-10），
// 但交互路径变了：e2e 需先开菜单栏对应菜单，再点项（详见 task-5-report.md
// 的受影响 e2e 清单）。
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { useArxmlStore } from '../../store/useArxmlStore.js';
import { AppMenuBar } from '../AppMenuBar.js';
import { SHELL_EVENTS } from '../events.js';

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
});
