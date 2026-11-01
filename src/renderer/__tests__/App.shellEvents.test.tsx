// @vitest-environment jsdom
//
// UI v3 Task 10 — 外壳事件桥的验收。
//
// 契约：shell 组件只 `document.dispatchEvent(CustomEvent(SHELL_EVENTS.x))`，
// App 侧一个 useEffect 订阅全部事件并映射到既有 handler。本测试锁住：
//   1. 事件名常量本身（前缀 / 唯一性 / 23 个）；
//   2. 事件真的能被 App 收到并驱动界面（scripts 面板 / stencil 向导 /
//      打开项目 IPC）；
//   3. unmount 后监听器被摘掉（不泄漏）。
import { act, cleanup, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { App } from '../App.js';
import { SHELL_EVENTS } from '../shell/events.js';
import { useArxmlStore } from '../store/useArxmlStore.js';

function installAutosarApiStub() {
  const stub = {
    getAppVersion: vi.fn().mockResolvedValue('0.12.0'),
    openArxml: vi.fn().mockResolvedValue({ canceled: true }),
    openArxmlMulti: vi.fn().mockResolvedValue({ kind: 'canceled' }),
    parseArxml: vi.fn(),
    saveArxml: vi.fn(),
    projectNew: vi.fn().mockResolvedValue({ kind: 'canceled' }),
    projectOpen: vi.fn().mockResolvedValue({ kind: 'canceled' }),
    projectSave: vi.fn().mockResolvedValue({ kind: 'write-failed', message: '' }),
    openBswmdDialog: vi.fn().mockResolvedValue({ kind: 'canceled' }),
    readBswmd: vi.fn().mockResolvedValue({ kind: 'read-failed', message: '' }),
    pickDir: vi.fn().mockResolvedValue({ kind: 'canceled' }),
    getFeatureFlags: vi.fn().mockResolvedValue({ experimental: { stencilWizard: true } }),
  };
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  (globalThis as any).window.autosarApi = stub;
  return stub;
}

function dispatchShellEvent(name: string): void {
  act(() => {
    document.dispatchEvent(new CustomEvent(name));
  });
}

beforeEach(() => {
  installAutosarApiStub();
  useArxmlStore.getState().clear();
  useArxmlStore.getState().setLocale('en');
});

afterEach(() => {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  delete (globalThis as any).window.autosarApi;
  cleanup();
});

describe('SHELL_EVENTS contract', () => {
  it('lists every event once, all prefixed with ui-v3:', () => {
    const names = Object.values(SHELL_EVENTS);
    expect(names).toHaveLength(24);
    expect(new Set(names).size).toBe(names.length);
    for (const name of names) expect(name.startsWith('ui-v3:')).toBe(true);
  });
});

describe('App shell event bridge', () => {
  it('toggles the script panel host on ui-v3:toggle-script-panel', async () => {
    render(<App />);
    expect(screen.queryByTestId('app-script-panel-host')).toBeNull();

    dispatchShellEvent(SHELL_EVENTS.toggleScriptPanel);

    await waitFor(() => {
      expect(screen.getByTestId('app-script-panel-host')).toBeInTheDocument();
    });
  });

  it('opens the Stencil Wizard on ui-v3:open-stencil', async () => {
    render(<App />);
    expect(screen.queryByTestId('stencil-overlay')).toBeNull();

    dispatchShellEvent(SHELL_EVENTS.openStencil);

    await waitFor(() => {
      expect(screen.getByTestId('stencil-overlay')).toBeInTheDocument();
    });
  });

  it('routes ui-v3:open-project to the project-open IPC', async () => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const api = (globalThis as any).window.autosarApi as ReturnType<typeof installAutosarApiStub>;
    render(<App />);

    dispatchShellEvent(SHELL_EVENTS.openProject);

    await waitFor(() => expect(api.projectOpen).toHaveBeenCalledTimes(1));
  });

  it('stops listening after unmount', async () => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const api = (globalThis as any).window.autosarApi as ReturnType<typeof installAutosarApiStub>;
    const { unmount } = render(<App />);
    unmount();

    dispatchShellEvent(SHELL_EVENTS.openProject);

    // 给可能漏出的异步一个 tick，然后断言 IPC 从未被调用。
    await act(async () => {
      await Promise.resolve();
    });
    expect(api.projectOpen).not.toHaveBeenCalled();
  });
});
