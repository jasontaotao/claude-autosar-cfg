// @vitest-environment jsdom
//
// StencilWizard 样式契约（UI v3 补漏）。
//
// 背景：StencilWizard 家族 4 个文件用 13 个裸类名（`stencil-overlay` /
// `stencil-dialog` / …），但全仓历史（含所有分支）从未有任何 CSS 定义过它们
// ——`git log --all -S '.stencil-overlay' -- '*.css'` 为空，构建产物里
// `stencil` 计数为 0。组件是 `createPortal` 到 `document.body` 的裸 div，
// 因此打开向导时它作为普通文档流块追加在 `#root`（100vh）之后：整页出滚动条、
// 工作区被推走、dialog 无遮罩无边框不居中。
//
// 这组用例钉住「向导有自己的壳层」，不钉具体色值（色值由 classes.ts 统一）。

import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { useArxmlStore } from '../../../store/useArxmlStore.js';
import { StencilWizard } from '../StencilWizard.js';

interface AutosarApiStub {
  stencilGenerate: ReturnType<typeof vi.fn>;
  stencilSave: ReturnType<typeof vi.fn>;
}

let originalAutosarApi: unknown;

beforeEach(() => {
  const api: Partial<AutosarApiStub> = {};
  originalAutosarApi = (globalThis as { window?: { autosarApi?: unknown } }).window?.autosarApi;
  (globalThis as unknown as { window: { autosarApi: Partial<AutosarApiStub> } }).window.autosarApi =
    api;
  api.stencilGenerate = vi.fn();
  api.stencilSave = vi.fn();
  useArxmlStore.setState({ locale: 'en' });
});

afterEach(() => {
  if (originalAutosarApi === undefined) {
    delete (globalThis as { window?: { autosarApi?: unknown } }).window?.autosarApi;
  } else {
    (globalThis as unknown as { window: { autosarApi: unknown } }).window.autosarApi =
      originalAutosarApi;
  }
  cleanup();
});

/** 取 className 字符串，元素不存在时让断言给出可读失败信息。 */
function classOf(testId: string): string {
  const el = screen.getByTestId(testId);
  return el.className;
}

describe('StencilWizard 样式契约', () => {
  it('遮罩层是 fixed + inset-0 的全屏层（不再作为文档流块追加到 #root 之后）', () => {
    render(<StencilWizard onClose={() => {}} />);
    const cls = classOf('stencil-overlay');
    // `fixed inset-0` 是这次修复的核心：缺了它，portal 出来的 div 会把
    // 100vh 的 #root 再往下推一段，整页出现滚动条。
    expect(cls).toContain('fixed');
    expect(cls).toContain('inset-0');
  });

  it('遮罩层带半透明底色（对话框与工作区之间有可见分隔）', () => {
    render(<StencilWizard onClose={() => {}} />);
    const cls = classOf('stencil-overlay');
    // 旧裸 div 完全透明，对话框与工作区在视觉上是同一层。
    expect(cls).toMatch(/bg-black\/\d+/);
  });

  it('对话框有自己的面板壳（白底 + 边框 + 圆角 + 阴影）', () => {
    render(<StencilWizard onClose={() => {}} />);
    const dialog = screen.getByRole('dialog');
    const cls = dialog.className;
    expect(cls).toContain('bg-white');
    expect(cls).toContain('border');
    expect(cls).toContain('rounded');
    expect(cls).toMatch(/shadow/);
  });

  it('对话框是 flex 列且限高，body 可滚动', () => {
    render(<StencilWizard onClose={() => {}} />);
    const dialog = screen.getByRole('dialog');
    expect(dialog.className).toContain('flex-col');
    // max-h 限高：4 个字段 + 错误区在小窗口下不能把底部按钮挤出视口。
    expect(dialog.className).toMatch(/max-h-/);
  });

  it('页脚两个按钮都有焦点环（键盘用户 Tab 时能看见落点）', () => {
    render(<StencilWizard onClose={() => {}} />);
    for (const id of ['stencil-cancel', 'stencil-generate']) {
      expect(classOf(id), `${id} 缺焦点环`).toMatch(/focus-visible:/);
    }
  });

  it('无错误时不渲染错误区（避免空红条常驻）', () => {
    useArxmlStore.setState({ locale: 'en' });
    render(<StencilWizard onClose={() => {}} />);
    expect(screen.queryByTestId('stencil-error')).toBeNull();
  });

  it('生成失败时错误区带红系配色', async () => {
    const api = (globalThis as unknown as { window: { autosarApi: Partial<AutosarApiStub> } })
      .window.autosarApi;
    api.stencilGenerate?.mockResolvedValue({
      ok: false,
      errors: [{ ruleId: 'r', severity: 'error', message: 'x' }],
    });
    render(<StencilWizard onClose={() => {}} />);
    const { fireEvent } = await import('@testing-library/react');
    fireEvent.click(screen.getByTestId('stencil-generate'));
    const err = await screen.findByTestId('stencil-error');
    expect(err.className).toMatch(/text-red-\d+|bg-red-\d+/);
  });
});
