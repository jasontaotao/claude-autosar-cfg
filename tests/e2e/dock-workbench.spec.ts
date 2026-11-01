// UI v3 Task 19 — shell 双模式 e2e。
// 默认布局是 fixed 三栏（`layout-left` / `layout-center` + 可拖拽的
// `.workspace-resize-h`）；「视图 → 工作台模式」切到 dockview，再切回 fixed。
// 原 P4 dock-workbench 用例（7 non-viewer panels、layout 持久化、reset）
// 保留，但统一先切到 dock 模式再断言 dockview 专属行为。
// viewer 组（dbc/odx）已从 registry 移除，菜单里不应再出现。
import { test, expect } from '@playwright/test';
import type { Page } from '@playwright/test';

async function waitForAppReady(page: Page): Promise<void> {
  await expect(page.getByTestId('app-header')).toBeVisible({ timeout: 15000 });
}

/** 通过「视图」菜单切换 fixed ⇄ dock。 */
async function toggleShellMode(page: Page): Promise<void> {
  await page.getByTestId('btn-view-menu').click();
  await page.getByTestId('menu-toggle-dock-mode').click();
}

async function switchToDock(page: Page): Promise<void> {
  await toggleShellMode(page);
  await expect(page.locator('.dv-dockview').first()).toBeVisible({ timeout: 10000 });
}

test.describe('Workspace shell (UI v3 Task 19 — fixed default + optional dock)', () => {
  test('default layout is the fixed three-column shell', async ({ page }) => {
    await page.goto('/');
    await waitForAppReady(page);
    await expect(page.getByTestId('layout-left')).toBeVisible();
    await expect(page.getByTestId('layout-center')).toBeVisible();
    // LeftPanel 的三 tab + tour 锚点必须由 fixed 左栏复用。
    await expect(page.getByTestId('left-tab-files')).toBeVisible();
    await expect(page.locator('[data-tour-id="left-panel"]')).toBeVisible();
    // 拖拽分隔条契约（App.workspace-resize.test.tsx 的 e2e 对应物）。
    await expect(page.locator('.workspace-resize-h')).toBeVisible();
    await expect(page.locator('.dv-dockview')).toHaveCount(0);
  });

  test('toggling the view menu switches to dock mode and back to fixed', async ({ page }) => {
    await page.goto('/');
    await waitForAppReady(page);

    await switchToDock(page);
    await expect(page.locator('.dv-shell')).toHaveClass(/dockview-theme-light/);

    await toggleShellMode(page);
    await expect(page.getByTestId('layout-left')).toBeVisible({ timeout: 10000 });
    await expect(page.locator('.dv-dockview')).toHaveCount(0);
  });

  test('View menu lists the 7 non-viewer panels + reset (no viewer entries)', async ({ page }) => {
    await page.goto('/');
    await waitForAppReady(page);
    await page.getByTestId('btn-view-menu').click();
    for (const id of [
      'project',
      'files',
      'validation',
      'arxml-tree',
      'param-editor',
      'script-panel',
      'diagnostics',
    ]) {
      await expect(page.locator(`[data-testid="menu-item-${id}"]`)).toBeVisible();
    }
    await expect(page.locator('[data-testid="btn-reset-layout"]')).toBeVisible();
    await expect(page.locator('[data-testid="menu-toggle-dock-mode"]')).toBeVisible();
    // UI v3 Task 19 — viewer 组已从 registry 移除。
    await expect(page.locator('[data-testid="menu-item-dbc-viewer"]')).toHaveCount(0);
    await expect(page.locator('[data-testid="menu-item-odx-viewer"]')).toHaveCount(0);
  });

  test('View menu opens the diagnostics panel in dock mode', async ({ page }) => {
    await page.goto('/');
    await waitForAppReady(page);
    await switchToDock(page);
    await page.getByTestId('btn-view-menu').click();
    await page.getByTestId('menu-item-diagnostics').click();
    await expect(page.getByTestId('diagnostics-panel')).toBeVisible();
  });

  test('dock layout and shell mode persist across reload', async ({ page }) => {
    await page.goto('/');
    await waitForAppReady(page);
    await switchToDock(page);
    await page.waitForTimeout(1000);
    const stored = await page.evaluate(() => localStorage.getItem('autosarcfg.layout.v1'));
    expect(stored).not.toBeNull();
    expect(await page.evaluate(() => localStorage.getItem('autosarcfg.shell.mode'))).toBe('dock');

    await page.reload();
    await waitForAppReady(page);
    await expect(page.locator('.dv-dockview').first()).toBeVisible({ timeout: 10000 });
  });

  test('reset layout restores default in dock mode', async ({ page }) => {
    await page.goto('/');
    await waitForAppReady(page);
    await switchToDock(page);
    await page.getByTestId('btn-view-menu').click();
    await page.getByTestId('btn-reset-layout').click();
    await expect(page.locator('.dv-dockview').first()).toBeVisible();
    const stored = await page.evaluate(() => localStorage.getItem('autosarcfg.layout.v1'));
    expect(stored).toBeNull();
  });
});

test('file template badge remains readable against its chip background', async ({ page }) => {
  await page.goto('/');
  await waitForAppReady(page);
  await switchToDock(page);
  const path = '/tmp/OpenedTemplate.arxml';
  const storePath = '/store/useArxmlStore.ts';
  await page.evaluate(
    async ({ filePath, modulePath }: { filePath: string; modulePath: string }) => {
      const mod = await import(/* @vite-ignore */ modulePath);
      mod.useArxmlStore.setState({
        documentPaths: [filePath],
        activeDocumentPath: filePath,
        templatePaths: new Set([filePath]),
        viewMode: 'single',
      });
    },
    { filePath: path, modulePath: storePath },
  );
  await page.getByTestId('btn-view-menu').click();
  await page.getByTestId('menu-item-files').click();
  const badge = page.getByTestId(`file-list-tab-arxml-badge-template-${path}`);
  await expect(badge).toBeVisible();
  const style = await badge.evaluate((el) => {
    const css = window.getComputedStyle(el);
    return { color: css.color, backgroundColor: css.backgroundColor };
  });
  expect(style.color).not.toBe('rgb(15, 23, 42)');
  expect(style.backgroundColor).not.toBe('rgba(0, 0, 0, 0)');
  expect(style.color).not.toBe(style.backgroundColor);
});

test('file list text remains readable in dockview', async ({ page }) => {
  await page.goto('/');
  await waitForAppReady(page);
  await switchToDock(page);
  const path = '/tmp/OpenedTemplate.arxml';
  await page.evaluate(
    async ({ filePath, modulePath }: { filePath: string; modulePath: string }) => {
      const mod = await import(/* @vite-ignore */ modulePath);
      mod.useArxmlStore.setState({
        documentPaths: [filePath],
        activeDocumentPath: filePath,
        templatePaths: new Set([filePath]),
        viewMode: 'single',
      });
    },
    { filePath: path, modulePath: '/store/useArxmlStore.ts' },
  );
  await page.getByTestId('btn-view-menu').click();
  await page.getByTestId('menu-item-files').click();
  await expect(page.locator('.dv-shell')).toHaveClass(/dockview-theme-light/);
  const item = page.getByTestId(`file-list-tab-arxml-${path}`);
  await expect(item).toBeVisible();
  const style = await item.evaluate((el) => {
    const group = el.closest('.dv-groupview');
    return {
      itemColor: window.getComputedStyle(el).color,
      itemBackground: window.getComputedStyle(el).backgroundColor,
      groupBackground: group ? window.getComputedStyle(group).backgroundColor : '',
    };
  });
  expect(style.itemColor).toBe('rgb(15, 23, 42)');
  expect(style.itemBackground).toBe('rgba(59, 130, 246, 0.06)');
  expect(style.groupBackground).toBe('rgb(255, 255, 255)');
});
