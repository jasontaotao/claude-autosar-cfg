// @vitest-environment jsdom
//
// TourOverlay 样式契约（UI v3 补漏）。
//
// 背景：TourOverlay 的 `tour-overlay` / `tour-bubble` / `tour-spotlight` 等
// 裸类名，全仓历史（含所有分支）从未有任何 CSS 定义过
// （`git log --all -S '.tour-bubble' -- '*.css'` 为空）。
//
// 与 StencilWizard 的区别：这个组件当前**不可达**——`dispatchTour({type:'start'})`
// 在生产代码里零调用点，`tour` 状态机永远停在 `idle`，`TourProvider` 不渲染它。
// 也就是说破相被「不可达」掩盖着。这组用例钉住「一旦接上启动入口就能看」。

import { cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { TourOverlay } from '../TourOverlay.js';

afterEach(() => cleanup());

function renderStep(currentStep: 0 | 1 | 2 | 3 | 4 = 0): void {
  render(
    <TourOverlay
      currentStep={currentStep}
      locale="en"
      onAdvance={vi.fn()}
      onBack={vi.fn()}
      onSkip={vi.fn()}
      onFinish={vi.fn()}
    />,
  );
}

describe('TourOverlay 样式契约', () => {
  it('气泡有面板壳（白底 + 边框 + 圆角 + 阴影）', () => {
    renderStep();
    const bubble = document.querySelector('[data-tour-bubble]');
    expect(bubble).not.toBeNull();
    const cls = bubble!.className;
    expect(cls).toContain('bg-white');
    expect(cls).toContain('border');
    expect(cls).toContain('rounded');
    expect(cls).toMatch(/shadow/);
  });

  it('气泡有宽度上限（长文案不会横向拉满整屏）', () => {
    renderStep();
    const cls = (document.querySelector('[data-tour-bubble]') as HTMLElement).className;
    expect(cls).toMatch(/w-\[|max-w-/);
  });

  it('三个操作按钮都有焦点环', () => {
    renderStep();
    for (const action of ['back', 'skip', 'next']) {
      const btn = document.querySelector(`[data-tour-action="${action}"]`) as HTMLElement | null;
      expect(btn, `${action} 按钮不存在`).not.toBeNull();
      expect(btn!.className, `${action} 缺焦点环`).toMatch(/focus-visible:/);
    }
  });

  it('进度文字用弱色（不与正文抢层级）', () => {
    renderStep();
    const progress = document.querySelector('[data-tour-progress]');
    expect(progress).not.toBeNull();
    expect((progress as HTMLElement).className).toMatch(/text-slate-\d+/);
  });

  it('标题与正文是不同字重/字号层级', () => {
    renderStep();
    // 用标签名定位而不是旧类名：h2 / p 是语义结构，不随样式实现变化。
    const bubble = document.querySelector('[data-tour-bubble]')!;
    const title = bubble.querySelector('h2');
    const body = bubble.querySelector('p');
    expect(title).not.toBeNull();
    expect(body).not.toBeNull();
    // 标题更重（font-semibold），正文用 text-xs 之类的小字。
    expect(title!.className).toContain('font-semibold');
    expect(body!.className).toMatch(/text-xs|text-sm/);
  });

  it('居中降级气泡同样有面板壳（不是裸 div）', () => {
    // 目标解析失败 → centered fallback。这条与上面第一条走的是同一分支，
    // 但降级路径过去从未被样式用例覆盖。
    renderStep();
    const centered = document.querySelector('[data-tour-bubble="centered"]');
    expect(centered).not.toBeNull();
    expect((centered as HTMLElement).className).toContain('bg-white');
  });
});
