// @vitest-environment jsdom
//
// Task 8 迁移：原 `components/__tests__/AppHeader.odx.test.tsx` 里混着
// 5 个「ODX 菜单入口」用例外加 3 个 **App 级** 集成用例。菜单入口的
// 用例已由 `shell/__tests__/AppMenuBar.test.tsx` 的事件表覆盖；这 3 个
// 用例挂的是完整 `<App />`（ODX viewer → Export → 成功对话框 / i18n
// 回滚分支），与 AppHeader 组件本身无关，原样搬到 App 测试目录继续保留。
//
// v1.24.0 MINOR T3 — Diagnostic Extract state machine。
// v1.24.0 MINOR T3.1 — rolledBack split 的 zh-CN 回归。
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { OdxSummary } from '@shared/types';

import { App } from '../App.js';
import { useArxmlStore } from '../store/useArxmlStore.js';

interface MinimalAutosarApiForOdxExport {
  readonly openOdx: ReturnType<typeof vi.fn>;
  readonly parseOdx: ReturnType<typeof vi.fn>;
  readonly importDiagnosticExtract: ReturnType<typeof vi.fn>;
}

function installOdxExportStub(): MinimalAutosarApiForOdxExport {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const api = (globalThis as any).window.autosarApi ?? {};
  const stub: MinimalAutosarApiForOdxExport = {
    openOdx: api.openOdx ?? vi.fn(),
    parseOdx: api.parseOdx ?? vi.fn(),
    importDiagnosticExtract: api.importDiagnosticExtract ?? vi.fn(),
  };
  if (stub.openOdx.mock.calls.length === 0) {
    stub.openOdx.mockResolvedValue({
      kind: 'opened',
      path: '/tmp/diag.odx-d',
      content: '<ODX>stub</ODX>',
    });
  }
  if (stub.parseOdx.mock.calls.length === 0) {
    const summary: OdxSummary = {
      dtcCount: 3,
      didCount: 2,
      routineCount: 1,
      dtcs: [
        { id: 'DTC_A', shortName: 'DTC_A', troubleCode: '0xA', displayCode: 'A', text: 'text' },
        { id: 'DTC_B', shortName: 'DTC_B', troubleCode: '0xB', displayCode: 'B', text: 'text' },
        { id: 'DTC_C', shortName: 'DTC_C', troubleCode: '0xC', displayCode: 'C', text: 'text' },
      ],
      dids: [
        { id: 'DID_A', shortName: 'DID_A' },
        { id: 'DID_B', shortName: 'DID_B' },
      ],
      routines: [{ id: 'REQ_A', shortName: 'REQ_A' }],
    };
    stub.parseOdx.mockResolvedValue({ ok: true, value: summary });
  }
  if (stub.importDiagnosticExtract.mock.calls.length === 0) {
    stub.importDiagnosticExtract.mockResolvedValue({
      ok: true,
      value: {
        demPath: '/proj/samples/arxml/diagnostic-extract/Dem_Extract.arxml',
        dcmPath: '/proj/samples/arxml/diagnostic-extract/Dcm_Extract.arxml',
        stats: { dtcCount: 3, didCount: 2, routineCount: 1 },
      },
    });
  }
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  (globalThis as any).window.autosarApi = {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    ...(api as any),
    ...stub,
  };
  return stub;
}

describe('App.tsx — Diagnostic Extract state machine (v1.24.0 T3)', () => {
  beforeEach(() => {
    useArxmlStore.getState().clear();
    useArxmlStore.getState().setLocale('en');
    installOdxExportStub();
  });

  afterEach(() => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    delete (globalThis as any).window.autosarApi;
    cleanup();
  });

  it('shows DiagnosticExtractSuccessDialog after successful export', async () => {
    render(<App />);

    // UI v3: 文件菜单触发器 → Open ODX…（事件桥转调 openOdxViewer）。
    fireEvent.click(screen.getByTestId('btn-menu-toggle'));
    fireEvent.click(screen.getByTestId('btn-open-odx'));

    // Wait for the OdxViewer to mount with the parsed summary.
    await waitFor(() => {
      expect(screen.getByTestId('odx-viewer-export')).toBeInTheDocument();
    });

    // Click the Export button — App calls importDiagnosticExtract.
    await act(async () => {
      fireEvent.click(screen.getByTestId('odx-viewer-export'));
    });

    // The success dialog renders with the file paths from the IPC.
    await waitFor(() => {
      expect(screen.getByTestId('diag-extract-success-dialog')).toBeInTheDocument();
    });
    expect(
      screen.getByText('/proj/samples/arxml/diagnostic-extract/Dem_Extract.arxml'),
    ).toBeInTheDocument();
    expect(
      screen.getByText('/proj/samples/arxml/diagnostic-extract/Dcm_Extract.arxml'),
    ).toBeInTheDocument();
  });
});

// v1.24.0 MINOR T3.1 — regression tests for the i18n-bypass fix.
// T3 shipped rolledBack error message via template-string
// concatenation with a hardcoded English parenthetical, which broke
// zh-CN users. T3.1 splits the message into 2 fully-translated keys
// (rolledBack + partial), mirroring the v1.23.1 T1 MEDIUM-1 DBC
// wizard fix. These tests pin the rolledBack=true and rolledBack=false
// branches in zh-CN so the regression cannot reappear.
describe('App.tsx — Diagnostic Extract rolledBack split (v1.24.0 T3.1)', () => {
  function installWriteFailedStub(rolledBack: boolean): void {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const api = (globalThis as any).window.autosarApi ?? {};
    const stub = {
      openOdx: api.openOdx ?? vi.fn(),
      parseOdx: api.parseOdx ?? vi.fn(),
      importDiagnosticExtract: vi.fn().mockResolvedValue({
        ok: false,
        error: {
          kind: 'write-failed',
          message: 'EACCES: permission denied',
          rolledBack,
        },
      }),
    };
    if (stub.openOdx.mock.calls.length === 0) {
      stub.openOdx.mockResolvedValue({
        kind: 'opened',
        path: '/tmp/diag.odx-d',
        content: '<ODX>stub</ODX>',
      });
    }
    if (stub.parseOdx.mock.calls.length === 0) {
      const summary: OdxSummary = {
        dtcCount: 1,
        didCount: 0,
        routineCount: 0,
        dtcs: [
          { id: 'DTC_A', shortName: 'DTC_A', troubleCode: '0xA', displayCode: 'A', text: 'text' },
        ],
        dids: [],
        routines: [],
      };
      stub.parseOdx.mockResolvedValue({ ok: true, value: summary });
    }
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    (globalThis as any).window.autosarApi = {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      ...(api as any),
      ...stub,
    };
  }

  beforeEach(() => {
    useArxmlStore.getState().clear();
  });

  afterEach(() => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    delete (globalThis as any).window.autosarApi;
    cleanup();
  });

  it('renders rolledBack-true message in zh-CN when write fails with full rollback', async () => {
    useArxmlStore.getState().setLocale('zh-CN');
    installWriteFailedStub(true);

    render(<App />);

    fireEvent.click(screen.getByTestId('btn-menu-toggle'));
    fireEvent.click(screen.getByTestId('btn-open-odx'));
    await waitFor(() => {
      expect(screen.getByTestId('odx-viewer-export')).toBeInTheDocument();
    });
    await act(async () => {
      fireEvent.click(screen.getByTestId('odx-viewer-export'));
    });

    // Assert the translated key was used — "已回滚" — NOT the
    // broken English parenthetical "(rolled back — ...)" which
    // the previous v1.24.0 T3 template-string concatenation
    // surfaced to zh-CN users.
    await waitFor(() => {
      expect(screen.getByText(/已回滚/)).toBeInTheDocument();
    });
    expect(screen.queryByText(/rolled back — project unchanged/)).toBeNull();
  });

  it('renders rolledBack-false message in zh-CN when write fails with partial rollback', async () => {
    useArxmlStore.getState().setLocale('zh-CN');
    installWriteFailedStub(false);

    render(<App />);

    fireEvent.click(screen.getByTestId('btn-menu-toggle'));
    fireEvent.click(screen.getByTestId('btn-open-odx'));
    await waitFor(() => {
      expect(screen.getByTestId('odx-viewer-export')).toBeInTheDocument();
    });
    await act(async () => {
      fireEvent.click(screen.getByTestId('odx-viewer-export'));
    });

    await waitFor(() => {
      expect(screen.getByText(/部分回滚/)).toBeInTheDocument();
    });
    expect(screen.queryByText(/rolled back partially/)).toBeNull();
  });
});
