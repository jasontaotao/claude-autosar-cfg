// @vitest-environment jsdom
//
// 7 个 mode editor 的焦点环一致性（UI v3 补漏）。
//
// 背景：迁移 BooleanEditor / EnumEditor 的独立 CSS 时补了 `focus-visible:outline`，
// 但 Integer / Float / String / Multiline / Reference 五个没有独立 CSS 可删，
// 因此被漏在外面 —— 它们退回浏览器 UA 默认焦点框（Chromium 下是黑色实线）。
//
// 后果是**同一张 CollectionTableView 里**：enum 列是蓝环、integer 列是系统黑框。
// 这不是审美问题，是同一交互在不同列上的不一致。

import { cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import type { ParamValue } from '@core/arxml/types';

import { useArxmlStore } from '../../../store/useArxmlStore.js';
import { MODE_COMPONENT_MAP } from '../modeComponents.js';

afterEach(() => cleanup());

type ModeKey = keyof typeof MODE_COMPONENT_MAP;

const CASES: ReadonlyArray<{ mode: ModeKey; value: ParamValue }> = [
  { mode: 'string', value: { type: 'string', value: 'x' } },
  { mode: 'integer', value: { type: 'integer', value: 1 } },
  { mode: 'float', value: { type: 'float', value: 1.5 } },
  { mode: 'multiline', value: { type: 'string', value: 'x' } },
  { mode: 'reference', value: { type: 'reference', value: '/A/B' } },
  { mode: 'boolean', value: { type: 'boolean', value: true } },
  { mode: 'enum', value: { type: 'enum', value: 'a' } },
];

describe('mode editor 焦点环一致性', () => {
  // 防「空集假绿」：下面两条都是 `for (const ... of CASES)`，若 CASES 被改成
  // 空数组，两条会零次迭代、照样绿。本仓此前在 p1-single-theme.test.ts 踩过同款。
  it('CASES 覆盖 MODE_COMPONENT_MAP 的全部 7 个 mode', () => {
    expect(CASES).toHaveLength(7);
    const covered = new Set<string>(CASES.map((c) => c.mode));
    for (const mode of Object.keys(MODE_COMPONENT_MAP)) {
      expect(covered.has(mode), `${mode} 未被覆盖`).toBe(true);
    }
  });

  it('全部 7 个 mode 的输入控件都带可见焦点环', () => {
    for (const { mode, value } of CASES) {
      const Editor = MODE_COMPONENT_MAP[mode];
      useArxmlStore.setState({ locale: 'en' });
      render(<Editor paramKey="p" value={value} containerPath="/A" />);
      const control = document.querySelector('input, select, textarea');
      expect(control, `${mode} 没有输入控件`).not.toBeNull();
      // 必须钉住**画出环**：`focus-visible:outline-none` 也能匹配松散的
      // `/outline/`，而那恰恰是「去掉焦点环」。
      expect((control as HTMLElement).className, `${mode} 缺焦点环`).toMatch(
        /focus-visible:(ring-2|outline-2)/,
      );
      cleanup();
    }
  });

  it('全部 7 个 mode 的输入控件都有白底（与周围面板同色，不靠继承）', () => {
    for (const { mode, value } of CASES) {
      const Editor = MODE_COMPONENT_MAP[mode];
      useArxmlStore.setState({ locale: 'en' });
      render(<Editor paramKey="p" value={value} containerPath="/A" />);
      const control = document.querySelector('input, select, textarea');
      expect((control as HTMLElement).className, `${mode} 缺 bg-white`).toContain('bg-white');
      cleanup();
    }
  });
});
