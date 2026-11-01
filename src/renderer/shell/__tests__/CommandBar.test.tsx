// @vitest-environment jsdom
//
// UI v3 Task 6 — CommandBar 行为测试。
// 本任务只建组件与渲染，不挂载到 App；AppHeader 的接线在 Task 8。
// 控制者裁决 R-10：btn-save 保存当前文档，守卫是"当前文档脏"，
// 脏时必须输出 data-dirty="true"；btn-save-all 归菜单栏，命令条里不得重复。
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { useArxmlStore } from '../../store/useArxmlStore.js';
import { CommandBar } from '../CommandBar.js';
import { SHELL_EVENTS } from '../events.js';

afterEach(() => {
  cleanup();
  useArxmlStore.getState().clear();
});

describe('CommandBar', () => {
  it('renders four command groups with section titles', () => {
    render(<CommandBar />);
    for (const title of ['项目', '定义编辑', '配置值', '生成']) {
      expect(screen.getByText(title)).toBeInTheDocument();
    }
  });

  it('disables definition-edit commands when no project is open', () => {
    render(<CommandBar />);
    expect(screen.getByTestId('cmd-new-container')).toBeDisabled();
    expect(screen.getByTestId('cmd-new-parameter')).toBeDisabled();
  });

  // --- R-10: 保存当前文档的两个契约 ---

  it('disables btn-save and omits data-dirty when the active doc is clean', () => {
    useArxmlStore.getState().addDocument(
      // 最小空文档即可：本测试只关心 dirty 标记，不解析内容。
      { version: '4.4', packages: [] } as never,
      '/p/A.arxml',
    );
    render(<CommandBar />);
    const save = screen.getByTestId('btn-save');
    expect(save).toBeDisabled();
    expect(save).not.toHaveAttribute('data-dirty');
  });

  it('enables btn-save and marks data-dirty="true" when the active doc is dirty', () => {
    useArxmlStore.getState().addDocument({ version: '4.4', packages: [] } as never, '/p/A.arxml');
    useArxmlStore.setState((s) => {
      const nextDirty = new Set(s.dirtyPaths);
      nextDirty.add('/p/A.arxml');
      return { dirtyPaths: nextDirty };
    });
    render(<CommandBar />);
    const save = screen.getByTestId('btn-save');
    expect(save).toBeEnabled();
    expect(save).toHaveAttribute('data-dirty', 'true');
  });

  it('does not duplicate the Save All command owned by the menu bar (R-10)', () => {
    render(<CommandBar />);
    expect(screen.queryByTestId('btn-save-all')).not.toBeInTheDocument();
  });

  // --- 命令只 dispatch SHELL_EVENTS（I-2）---

  it('dispatches SHELL_EVENTS.save when btn-save is clicked', () => {
    useArxmlStore.getState().addDocument({ version: '4.4', packages: [] } as never, '/p/A.arxml');
    useArxmlStore.setState((s) => {
      const nextDirty = new Set(s.dirtyPaths);
      nextDirty.add('/p/A.arxml');
      return { dirtyPaths: nextDirty };
    });
    const onSave = vi.fn();
    document.addEventListener(SHELL_EVENTS.save, onSave);
    render(<CommandBar />);
    fireEvent.click(screen.getByTestId('btn-save'));
    expect(onSave).toHaveBeenCalledTimes(1);
    document.removeEventListener(SHELL_EVENTS.save, onSave);
  });

  it('dispatches SHELL_EVENTS.openProject when cmd-open-project is clicked', () => {
    const onOpenProject = vi.fn();
    document.addEventListener(SHELL_EVENTS.openProject, onOpenProject);
    render(<CommandBar />);
    fireEvent.click(screen.getByTestId('cmd-open-project'));
    expect(onOpenProject).toHaveBeenCalledTimes(1);
    document.removeEventListener(SHELL_EVENTS.openProject, onOpenProject);
  });

  it('dispatches SHELL_EVENTS.undo when cmd-undo is clicked', () => {
    const onUndo = vi.fn();
    document.addEventListener(SHELL_EVENTS.undo, onUndo);
    render(<CommandBar />);
    fireEvent.click(screen.getByTestId('cmd-undo'));
    expect(onUndo).toHaveBeenCalledTimes(1);
    document.removeEventListener(SHELL_EVENTS.undo, onUndo);
  });

  // --- 新建模块不依赖树选中（顾虑 4）---

  it('enables cmd-new-module once a project is open, without tree selection', () => {
    useArxmlStore.setState({
      project: {} as never,
      projectPath: '/p/project.arxml',
      selectedPath: null,
    });
    render(<CommandBar />);
    expect(screen.getByTestId('cmd-new-module')).toBeEnabled();
    // 新建容器/参数需要父节点，仍随选中态禁用。
    expect(screen.getByTestId('cmd-new-container')).toBeDisabled();
    expect(screen.getByTestId('cmd-new-parameter')).toBeDisabled();
  });
});
