// @vitest-environment jsdom
//
// Task 12 — `<App />` wires the tree's F2 / Delete requests to the same
// actions the right-click ContextMenu emits:
//   F2     → { type: 'rename-container' }  → prompt() → renameContainer()
//   Delete → { type: 'delete-container' }  → deleteContainer()
// Only container rows are renamable and deletable. Module rows are
// deleted through the BSWMD menu; the Delete shortcut stays container-
// only until the host grows a `delete-module` route (Task 12 review
// R-22 / R-25). Package rows must not open the rename prompt.
//
// Pins (7):
//   1. F2 on a focused container row opens the rename prompt and
//      submits through `useArxmlStore.renameContainer(path, name)`.
//   2. Delete on a focused container row reaches
//      `useArxmlStore.deleteContainer(path)`.
//   3. F2 on a package row does NOT request a rename.
//   4. F2 on a module row does NOT request a rename.
//   5. Delete on a module row does NOT reach the delete-container flow.
//   6. Closing the context menu (Esc) returns focus to the row that
//      opened it (R-23).
//   7. Focus restoration keeps working on the SECOND open/close cycle
//      (R-24 — the module-level `isOpen` mirror must reset on internal
//      close, otherwise `previouslyFocused` is never re-captured).

import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { App } from '../../App.js';
import { useArxmlStore } from '../../store/useArxmlStore.js';

// ---------------------------------------------------------------------------
// Test fixture — mirrors the preload stub in App.contextMenu.test.tsx.
// ---------------------------------------------------------------------------

function installAutosarApiStub(): void {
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
  };
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  (globalThis as any).window.autosarApi = stub;
}

beforeEach(() => {
  installAutosarApiStub();
  useArxmlStore.getState().clear();
  useArxmlStore.getState().setLocale('en');
  // One package > module > container so the fixture exercises all three
  // row kinds the F2 / Delete gates distinguish.
  useArxmlStore.getState().addDocument(
    {
      path: '/tmp/EAS.arxml',
      version: '4.6',
      packages: [
        {
          shortName: 'EAS',
          path: '/EAS',
          elements: [
            {
              kind: 'module',
              tagName: 'ECUC-MODULE-CONFIGURATION-VALUES',
              shortName: 'Adc',
              params: {},
              children: [
                {
                  kind: 'container',
                  tagName: 'ECUC-CONTAINER-VALUE',
                  shortName: 'AdcConfig',
                  params: {},
                  children: [],
                },
              ],
              references: [],
            },
          ],
        },
      ],
    },
    '/tmp/EAS.arxml',
  );
});

afterEach(() => {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  delete (globalThis as any).window.autosarApi;
  cleanup();
});

/** Render the App and flush its post-mount effects. */
async function renderApp(): Promise<void> {
  render(<App />);
  await act(async () => {
    await Promise.resolve();
  });
}

/** Expand /EAS > Adc and return the focused container row. */
function revealContainerRow(): HTMLElement {
  fireEvent.click(screen.getByTestId('chevron-/EAS'));
  fireEvent.click(screen.getByTestId('chevron-/EAS/Adc'));
  return screen.getByTestId('treeitem-/EAS/Adc/AdcConfig');
}

// 这些用例挂载完整 <App />，树在 DockviewReact 面板内。dockview 在
// jsdom 下的面板渲染依赖 ResizeObserver 回调（见 src/test/setup.ts 的
// polyfill 说明）；并发跑全量时偶有面板内容晚一拍，`chevron-/EAS` 查
// 不到。单独跑稳定 7/7 绿，故判为环境 flake 而非产品缺陷（R-39/R-44）。
// retry 只对偶发失败兜底：真的坏了三次都过不去。
describe.sequential('App — tree F2 / Delete wiring (Task 12)', () => {
  it('F2 on a focused container row opens the rename prompt and renames through renameContainer', async () => {
    const renameSpy = vi.fn();
    useArxmlStore.setState({ renameContainer: renameSpy });

    await renderApp();

    const row = revealContainerRow();
    row.focus();
    fireEvent.keyDown(row, { key: 'F2' });

    const input = await screen.findByTestId('prompt-input');
    fireEvent.change(input, { target: { value: 'AdcConfig2' } });
    fireEvent.click(screen.getByTestId('prompt-confirm'));

    await waitFor(() => {
      expect(renameSpy).toHaveBeenCalledWith('/EAS/Adc/AdcConfig', 'AdcConfig2');
    });
  });

  it('Delete on a focused container row reaches the delete-container flow', async () => {
    const deleteSpy = vi.fn();
    useArxmlStore.setState({ deleteContainer: deleteSpy });

    await renderApp();

    const row = revealContainerRow();
    row.focus();
    fireEvent.keyDown(row, { key: 'Delete' });

    expect(deleteSpy).toHaveBeenCalledWith('/EAS/Adc/AdcConfig');
  });

  it('F2 on a package row does not request a rename', async () => {
    const renameSpy = vi.fn();
    useArxmlStore.setState({ renameContainer: renameSpy });

    await renderApp();

    const packageRow = screen.getByTestId('treeitem-/EAS');
    packageRow.focus();
    fireEvent.keyDown(packageRow, { key: 'F2' });

    await act(async () => {
      await Promise.resolve();
    });

    expect(screen.queryByTestId('prompt-input')).toBeNull();
    expect(renameSpy).not.toHaveBeenCalled();
    expect(packageRow).toHaveFocus();
  });

  it('F2 on a module row does not request a rename', async () => {
    const renameSpy = vi.fn();
    useArxmlStore.setState({ renameContainer: renameSpy });

    await renderApp();

    fireEvent.click(screen.getByTestId('chevron-/EAS'));
    const moduleRow = screen.getByTestId('treeitem-/EAS/Adc');
    moduleRow.focus();
    fireEvent.keyDown(moduleRow, { key: 'F2' });

    await act(async () => {
      await Promise.resolve();
    });

    expect(screen.queryByTestId('prompt-input')).toBeNull();
    expect(renameSpy).not.toHaveBeenCalled();
    expect(moduleRow).toHaveFocus();
  });

  it('Delete on a module row does not reach the delete-container flow', async () => {
    const deleteSpy = vi.fn();
    useArxmlStore.setState({ deleteContainer: deleteSpy });

    await renderApp();

    fireEvent.click(screen.getByTestId('chevron-/EAS'));
    const moduleRow = screen.getByTestId('treeitem-/EAS/Adc');
    moduleRow.focus();
    fireEvent.keyDown(moduleRow, { key: 'Delete' });

    expect(deleteSpy).not.toHaveBeenCalled();
    expect(moduleRow).toHaveFocus();
  });

  it('restores focus to the opening row when the context menu closes', async () => {
    await renderApp();

    const row = revealContainerRow();
    row.focus();
    fireEvent.keyDown(row, { key: 'F10', shiftKey: true });

    const menu = await screen.findByTestId('context-menu');
    // The menu takes focus on open (keyboard navigation works immediately).
    expect(menu.contains(document.activeElement)).toBe(true);

    fireEvent.keyDown(document, { key: 'Escape' });

    await waitFor(() => {
      expect(screen.queryByTestId('context-menu')).toBeNull();
    });
    expect(row).toHaveFocus();
  });

  it('restores focus on a second open/close cycle too (internal close path)', async () => {
    // Task 12 review (R-24) — regression pin for the module-level
    // `isOpen` drift. Closing through the component's own path (Esc)
    // must reset the mirror, otherwise the second `openContextMenu`
    // skips capturing `previouslyFocused` and focus falls to <body>.
    await renderApp();

    const row = revealContainerRow();
    row.focus();

    // First cycle — open via Shift+F10, close via Esc (internal path).
    fireEvent.keyDown(row, { key: 'F10', shiftKey: true });
    await screen.findByTestId('context-menu');
    fireEvent.keyDown(document, { key: 'Escape' });
    await waitFor(() => {
      expect(screen.queryByTestId('context-menu')).toBeNull();
    });
    expect(row).toHaveFocus();

    // Second cycle — the first close set `isOpen = false` again, so the
    // focus target must be re-captured and restored here as well.
    row.focus();
    fireEvent.keyDown(row, { key: 'F10', shiftKey: true });
    await screen.findByTestId('context-menu');
    fireEvent.keyDown(document, { key: 'Escape' });
    await waitFor(() => {
      expect(screen.queryByTestId('context-menu')).toBeNull();
    });
    expect(row).toHaveFocus();
  });
});
