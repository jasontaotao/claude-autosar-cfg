// @vitest-environment jsdom
//
// Task 8 迁移：legacy `AppHeader.test.tsx` 的「版本号 fallback 链」与
// 「stencil:open 事件 → StencilWizard 开关」两组断言。拆掉 AppHeader 后
// 逻辑原封不动留在 `useAppHeaderShell`，改为 hook 粒度继续锁住。
import { act, cleanup, renderHook, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { useAppHeaderShell } from '../useAppHeaderShell.js';

afterEach(() => {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  delete (globalThis as any).window.autosarApi;
  cleanup();
});

function installApi(api: unknown): void {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  (globalThis as any).window.autosarApi = api;
}

describe('useAppHeaderShell — app version fallback chain', () => {
  it('falls back to "dev" when window.autosarApi is undefined (headless E2E)', async () => {
    installApi(undefined);
    const { result } = renderHook(() => useAppHeaderShell());
    await waitFor(() => expect(result.current.appVersion).toBe('dev'));
  });

  it('falls back to "?" when getAppVersion is missing from the bridge', async () => {
    installApi({ openArxmlMulti: vi.fn(), parseArxml: vi.fn(), saveArxml: vi.fn() });
    const { result } = renderHook(() => useAppHeaderShell());
    await waitFor(() => expect(result.current.appVersion).toBe('?'));
  });

  it('falls back to "?" when the getAppVersion IPC rejects', async () => {
    installApi({
      getAppVersion: vi.fn().mockRejectedValue(new Error('IPC channel dropped')),
    });
    const { result } = renderHook(() => useAppHeaderShell());
    await waitFor(() => expect(result.current.appVersion).toBe('?'));
  });

  it('surfaces the resolved version', async () => {
    installApi({ getAppVersion: vi.fn().mockResolvedValue('0.9.5') });
    const { result } = renderHook(() => useAppHeaderShell());
    await waitFor(() => expect(result.current.appVersion).toBe('0.9.5'));
  });
});

describe('useAppHeaderShell — stencil wizard lifecycle', () => {
  it('opens on the legacy stencil:open CustomEvent and closes imperatively', () => {
    installApi(undefined);
    const { result } = renderHook(() => useAppHeaderShell());
    expect(result.current.stencilOpen).toBe(false);

    act(() => {
      window.dispatchEvent(new CustomEvent('stencil:open'));
    });
    expect(result.current.stencilOpen).toBe(true);

    act(() => {
      result.current.closeStencil();
    });
    expect(result.current.stencilOpen).toBe(false);
  });
});
