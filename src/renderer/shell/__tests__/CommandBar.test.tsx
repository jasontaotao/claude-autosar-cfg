// @vitest-environment jsdom
//
// UI v3 Task 6 — CommandBar 行为测试。
// 本任务只建组件与渲染，不挂载到 App；AppHeader 的接线在 Task 8。
// 控制者裁决 R-10：btn-save 保存当前文档，守卫是"当前文档脏"，
// 脏时必须输出 data-dirty="true"；btn-save-all 归菜单栏，命令条里不得重复。
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { t } from '@shared/i18n/index.js';

import { useArxmlStore } from '../../store/useArxmlStore.js';
import { CommandBar } from '../CommandBar.js';
import { SHELL_EVENTS } from '../events.js';

/** 当前 locale 下「本期未实现」的 title 原文（默认 zh-CN）。 */
function notImplementedHint(): string {
  return t(useArxmlStore.getState().locale, 'shell.notImplementedHint');
}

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

  // I-1（复审）：D10 明确 undo/redo 不在本期，不能留「点得动但没反应」的按钮。
  it('keeps cmd-undo / cmd-redo disabled with a not-implemented title (D10)', () => {
    render(<CommandBar />);
    for (const id of ['cmd-undo', 'cmd-redo']) {
      const btn = screen.getByTestId(id);
      expect(btn, id).toBeDisabled();
      expect(btn.getAttribute('title'), id).toBe(notImplementedHint());
    }
  });

  // I-1（复审）：新建模块/容器/参数没有 onClick，也没有 shell 事件，
  // 本期一律 disabled + title 说明，不得留活按钮。
  it('keeps new-module / new-container / new-parameter disabled this version (I-1)', () => {
    useArxmlStore.setState({
      project: {} as never,
      projectPath: '/p/project.arxml',
      selectedPath: '/p/A.arxml',
    });
    render(<CommandBar />);
    for (const id of ['cmd-new-module', 'cmd-new-container', 'cmd-new-parameter']) {
      const btn = screen.getByTestId(id);
      expect(btn, id).toBeDisabled();
      expect(btn.getAttribute('title'), id).toBe(notImplementedHint());
    }
  });

  // --- Task 8 迁移：legacy AppHeader.generate.test.tsx 的行为 ---
  // 原测试直接渲染 AppHeader 并用 props 驱动 canGenerate / generateBusy；
  // 新外壳里 canGenerate 由 store 派生、generateBusy 由 App 透传。

  it('disables btn-generate when no project is open', () => {
    render(<CommandBar />);
    expect(screen.getByTestId('btn-generate')).toBeDisabled();
  });

  it('enables btn-generate when a project is open', () => {
    useArxmlStore.setState({ project: {} as never, projectPath: '/p/project.arxml' });
    render(<CommandBar />);
    expect(screen.getByTestId('btn-generate')).toBeEnabled();
  });

  it('disables btn-generate while generateBusy is true', () => {
    useArxmlStore.setState({ project: {} as never, projectPath: '/p/project.arxml' });
    render(<CommandBar generateBusy />);
    const btn = screen.getByTestId('btn-generate');
    expect(btn).toBeDisabled();
    expect(btn).toHaveAttribute('data-busy', 'true');
  });

  it('dispatches SHELL_EVENTS.generate when btn-generate is clicked', () => {
    useArxmlStore.setState({ project: {} as never, projectPath: '/p/project.arxml' });
    const onGenerate = vi.fn();
    document.addEventListener(SHELL_EVENTS.generate, onGenerate);
    render(<CommandBar />);
    fireEvent.click(screen.getByTestId('btn-generate'));
    expect(onGenerate).toHaveBeenCalledTimes(1);
    document.removeEventListener(SHELL_EVENTS.generate, onGenerate);
  });

  // --- Task 8 迁移：btn-save 的飞行中守卫（legacy canSave 含 !state.busy） ---

  it('disables btn-save while an AppHeader action is in flight', () => {
    useArxmlStore.getState().addDocument({ version: '4.4', packages: [] } as never, '/p/A.arxml');
    useArxmlStore.setState({ dirtyPaths: new Set(['/p/A.arxml']) });
    render(<CommandBar busy />);
    expect(screen.getByTestId('btn-save')).toBeDisabled();
  });

  it('opens the new-project dialog from cmd-new-project', () => {
    render(<CommandBar />);
    fireEvent.click(screen.getByTestId('cmd-new-project'));
    expect(useArxmlStore.getState().newProjectDialogOpen).toBe(true);
  });
});
