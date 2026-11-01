// @vitest-environment jsdom
//
// Task 8 迁移：legacy `components/__tests__/AppHeader*.test.tsx` 里真正
// 被测的是 `useAppHeaderHandlers`（v1.42.3 已把 handler 簇抽成 hook）。
// 拆掉 AppHeader 后这些行为在这里按 hook 粒度继续锁住，避免回归保护
// 随组件一起消失。
//
// 覆盖：保存当前文档 / 打开多文件 / 解析错误本地化 / 全部保存（含
// 部分失败）/ 关闭项目 ×（无脏、discard、save、cancel、保存失败中止）。
import { act, cleanup, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { ArxmlDocument } from '@core/arxml/types.js';
import type { ProjectManifest } from '@shared/project';

import { MANIFEST_SCHEMA_VERSION } from '../../../shared/project.js';
import { confirm } from '../../components/ConfirmDialog.js';
import { useArxmlStore } from '../../store/useArxmlStore.js';
import { useAppHeaderHandlers } from '../useAppHeaderHandlers.js';

vi.mock('../../components/ConfirmDialog.js', () => ({
  confirm: vi.fn(),
  ConfirmRoot: () => null,
}));

const confirmMock = vi.mocked(confirm);

function makeDoc(version: '4.2' | '4.4' = '4.2'): ArxmlDocument {
  return {
    path: '/in-memory',
    version,
    packages: [
      {
        shortName: 'AUTOSAR',
        path: '/AUTOSAR',
        elements: [],
        packages: [{ shortName: 'EcucDefs', path: '/AUTOSAR/EcucDefs', elements: [] }],
      },
    ],
  };
}

function makeApi() {
  return {
    getAppVersion: vi.fn().mockResolvedValue('0.9.5'),
    openArxmlMulti: vi.fn().mockResolvedValue({ kind: 'canceled' }),
    parseArxml: vi.fn(),
    saveArxml: vi.fn(),
  };
}

function installApi(api: ReturnType<typeof makeApi>): void {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  (globalThis as any).window.autosarApi = api;
}

function openProjectInStore(): void {
  const manifest: ProjectManifest = {
    schemaVersion: MANIFEST_SCHEMA_VERSION,
    id: '00000000-0000-0000-0000-000000000099',
    name: 'TestProj',
    valueArxmlPaths: ['/p/A.arxml'],
    bswmdPaths: [],
  };
  useArxmlStore.setState({ project: manifest, projectPath: '/p/test.autosarcfg.json' });
}

beforeEach(() => {
  useArxmlStore.getState().clear();
  useArxmlStore.getState().setLocale('en');
  confirmMock.mockReset();
  installApi(makeApi());
});

afterEach(() => {
  cleanup();
});

describe('useAppHeaderHandlers — save current document', () => {
  it('passes currentPath = filePath to saveArxml and marks the doc clean', async () => {
    const api = makeApi();
    api.saveArxml.mockResolvedValue({
      ok: true,
      value: { canceled: false, path: '/p/x.arxml' },
    });
    installApi(api);
    useArxmlStore.getState().setDoc(makeDoc(), '/p/x.arxml');
    useArxmlStore.setState({ dirtyPaths: new Set(['/p/x.arxml']) });

    const { result } = renderHook(() => useAppHeaderHandlers());
    await act(async () => {
      await result.current.onSave();
    });

    expect(api.saveArxml).toHaveBeenCalledTimes(1);
    const call = api.saveArxml.mock.calls[0]?.[0] as {
      defaultName: string;
      currentPath?: string;
    };
    expect(call.currentPath).toBe('/p/x.arxml');
    expect(call.defaultName).toBe('x.arxml');
    expect(useArxmlStore.getState().dirtyPaths.size).toBe(0);
  });
});

describe('useAppHeaderHandlers — open ARXML', () => {
  it('calls openArxmlMulti and adds one document per parsed file', async () => {
    const api = makeApi();
    api.openArxmlMulti.mockResolvedValue({
      kind: 'opened',
      results: [
        { path: '/p/A.arxml', content: '<a/>' },
        { path: '/p/B.arxml', content: '<b/>' },
      ],
    });
    api.parseArxml.mockResolvedValue({ ok: true, value: makeDoc() });
    installApi(api);

    const { result } = renderHook(() => useAppHeaderHandlers());
    await act(async () => {
      await result.current.onOpen();
    });

    expect(api.openArxmlMulti).toHaveBeenCalledWith({ title: 'Open AUTOSAR ARXML' });
    expect(api.parseArxml).toHaveBeenCalledTimes(2);
    expect(useArxmlStore.getState().documentPaths).toEqual(['/p/A.arxml', '/p/B.arxml']);
    expect(useArxmlStore.getState().activeDocumentPath).toBe('/p/B.arxml');
  });

  it('localizes parse errors to zh-CN', async () => {
    useArxmlStore.getState().setLocale('zh-CN');
    const api = makeApi();
    api.openArxmlMulti.mockResolvedValue({
      kind: 'opened',
      results: [{ path: '/p/Bad.arxml', content: '<bad/>' }],
    });
    api.parseArxml.mockResolvedValue({
      ok: false,
      error: { kind: 'xml-malformed', message: 'unclosed tag' },
    });
    installApi(api);

    const { result } = renderHook(() => useAppHeaderHandlers());
    await act(async () => {
      await result.current.onOpen();
    });

    const err = useArxmlStore.getState().error;
    expect(err).toContain('XML 格式错误');
    expect(err).toContain('unclosed tag');
  });

  it('localizes parse errors to en', async () => {
    const api = makeApi();
    api.openArxmlMulti.mockResolvedValue({
      kind: 'opened',
      results: [{ path: '/p/Bad.arxml', content: '<bad/>' }],
    });
    api.parseArxml.mockResolvedValue({
      ok: false,
      error: { kind: 'missing-root', message: 'expected <AUTOSAR>' },
    });
    installApi(api);

    const { result } = renderHook(() => useAppHeaderHandlers());
    await act(async () => {
      await result.current.onOpen();
    });

    const err = useArxmlStore.getState().error;
    expect(err).toContain('Missing root element');
    expect(err).toContain('expected <AUTOSAR>');
  });
});

describe('useAppHeaderHandlers — save all', () => {
  it('silent-saves every dirty doc with currentPath and reports the count', async () => {
    const api = makeApi();
    api.saveArxml.mockImplementation(async (req: { currentPath?: string }) => ({
      ok: true,
      value: { canceled: false, path: req.currentPath ?? '/p/A.arxml' },
    }));
    installApi(api);
    useArxmlStore.getState().addDocument(makeDoc(), '/p/A.arxml');
    useArxmlStore.getState().addDocument(makeDoc(), '/p/B.arxml');
    useArxmlStore.getState().addDocument(makeDoc(), '/p/C.arxml');
    useArxmlStore.setState({ dirtyPaths: new Set(['/p/A.arxml', '/p/B.arxml', '/p/C.arxml']) });

    const { result } = renderHook(() => useAppHeaderHandlers());
    await act(async () => {
      await result.current.onSaveAll();
    });

    expect(api.saveArxml).toHaveBeenCalledTimes(3);
    const seen = api.saveArxml.mock.calls
      .map((c) => (c[0] as { currentPath?: string }).currentPath)
      .sort();
    expect(seen).toEqual(['/p/A.arxml', '/p/B.arxml', '/p/C.arxml']);
    expect(useArxmlStore.getState().dirtyPaths.size).toBe(0);
    expect(useArxmlStore.getState().error).toBe('Saved 3 files');
  });

  it('surfaces a partial-failure toast and keeps the failing doc dirty', async () => {
    const api = makeApi();
    api.saveArxml
      .mockResolvedValueOnce({ ok: true, value: { canceled: false, path: '/p/A.arxml' } })
      .mockResolvedValueOnce({
        ok: false,
        error: { kind: 'permission-denied', message: 'EACCES' },
      });
    installApi(api);
    useArxmlStore.getState().addDocument(makeDoc(), '/p/A.arxml');
    useArxmlStore.getState().addDocument(makeDoc(), '/p/B.arxml');
    useArxmlStore.setState({ dirtyPaths: new Set(['/p/A.arxml', '/p/B.arxml']) });

    const { result } = renderHook(() => useAppHeaderHandlers());
    await act(async () => {
      await result.current.onSaveAll();
    });

    const dirty = useArxmlStore.getState().dirtyPaths;
    expect(dirty.has('/p/A.arxml')).toBe(false);
    expect(dirty.has('/p/B.arxml')).toBe(true);
    const err = useArxmlStore.getState().error;
    expect(err).toContain('Saved 1');
    expect(err).toContain('1 failed');
    expect(err).toContain('EACCES');
  });

  it('reports canSaveAll=false when nothing is dirty', () => {
    const { result } = renderHook(() => useAppHeaderHandlers());
    expect(result.current.canSaveAll).toBe(false);
  });
});

describe('useAppHeaderHandlers — close project (× / menu)', () => {
  it('closes immediately without a dialog when nothing is dirty', async () => {
    openProjectInStore();
    useArxmlStore.getState().addDocument(makeDoc(), '/p/A.arxml');

    const { result } = renderHook(() => useAppHeaderHandlers());
    await act(async () => {
      await result.current.onCloseProjectClick();
    });

    expect(confirmMock).not.toHaveBeenCalled();
    const s = useArxmlStore.getState();
    expect(s.project).toBeNull();
    expect(s.projectPath).toBeNull();
    expect(s.documents).toEqual([]);
  });

  it('discard → no save, store cleared', async () => {
    openProjectInStore();
    useArxmlStore.getState().addDocument(makeDoc(), '/p/A.arxml');
    useArxmlStore.setState({ dirtyPaths: new Set(['/p/A.arxml']) });
    confirmMock.mockResolvedValue('discard');
    const api = makeApi();
    installApi(api);

    const { result } = renderHook(() => useAppHeaderHandlers());
    await act(async () => {
      await result.current.onCloseProjectClick();
    });

    expect(confirmMock).toHaveBeenCalledTimes(1);
    expect(api.saveArxml).not.toHaveBeenCalled();
    const s = useArxmlStore.getState();
    expect(s.project).toBeNull();
    expect(s.documents).toEqual([]);
    expect(s.dirtyPaths.size).toBe(0);
  });

  it('saveAndProceed → saves each dirty doc, then clears the store', async () => {
    openProjectInStore();
    useArxmlStore.getState().addDocument(makeDoc(), '/p/A.arxml');
    useArxmlStore.getState().addDocument(makeDoc(), '/p/B.arxml');
    useArxmlStore.setState({ dirtyPaths: new Set(['/p/A.arxml', '/p/B.arxml']) });
    confirmMock.mockResolvedValue('saveAndProceed');
    const api = makeApi();
    api.saveArxml.mockImplementation(async (req: { currentPath?: string }) => ({
      ok: true,
      value: { canceled: false, path: req.currentPath ?? '/p/A.arxml' },
    }));
    installApi(api);

    const { result } = renderHook(() => useAppHeaderHandlers());
    await act(async () => {
      await result.current.onCloseProjectClick();
    });

    expect(api.saveArxml).toHaveBeenCalledTimes(2);
    const s = useArxmlStore.getState();
    expect(s.project).toBeNull();
    expect(s.documents).toEqual([]);
    expect(s.dirtyPaths.size).toBe(0);
  });

  it('cancel → project stays open, nothing saved', async () => {
    openProjectInStore();
    useArxmlStore.getState().addDocument(makeDoc(), '/p/A.arxml');
    useArxmlStore.setState({ dirtyPaths: new Set(['/p/A.arxml']) });
    confirmMock.mockResolvedValue('continue');
    const api = makeApi();
    installApi(api);

    const { result } = renderHook(() => useAppHeaderHandlers());
    await act(async () => {
      await result.current.onCloseProjectClick();
    });

    expect(api.saveArxml).not.toHaveBeenCalled();
    const s = useArxmlStore.getState();
    expect(s.project).not.toBeNull();
    expect(s.documents).toHaveLength(1);
    expect(s.dirtyPaths.size).toBe(1);
  });

  it('a save failure aborts the close (project stays open)', async () => {
    openProjectInStore();
    useArxmlStore.getState().addDocument(makeDoc(), '/p/A.arxml');
    useArxmlStore.getState().addDocument(makeDoc(), '/p/B.arxml');
    useArxmlStore.setState({ dirtyPaths: new Set(['/p/A.arxml', '/p/B.arxml']) });
    confirmMock.mockResolvedValue('saveAndProceed');
    const api = makeApi();
    api.saveArxml
      .mockResolvedValueOnce({ ok: true, value: { canceled: false, path: '/p/A.arxml' } })
      .mockResolvedValueOnce({
        ok: false,
        error: { kind: 'permission-denied', message: 'EACCES' },
      });
    installApi(api);

    const { result } = renderHook(() => useAppHeaderHandlers());
    await act(async () => {
      await result.current.onCloseProjectClick();
    });

    const s = useArxmlStore.getState();
    expect(s.error).toContain('1 failed');
    expect(s.project).not.toBeNull();
    expect(s.documents).toHaveLength(2);
    expect(s.dirtyPaths.has('/p/B.arxml')).toBe(true);
  });
});
