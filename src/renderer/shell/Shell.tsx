// src/renderer/shell/Shell.tsx
// UI v3 — 应用顶栏外壳（spec §4.1）：菜单栏 + 命令条 + 面包屑。
//
// 容器沿用 legacy AppHeader 的 `data-testid="app-header"` 与
// `data-tour-id="app-header"`：
//   - 10 个 e2e 通过 `getByTestId('app-header')` 等待外壳挂载完成；
//   - onboarding tour 第 1 步（tourTargets.ts）按 `data-tour-id` 定位。
// 拆组件时这两个属性必须原样保留。
//
// 外壳本身不持有业务状态：所有命令由 AppMenuBar / CommandBar dispatch
// `SHELL_EVENTS`，App 侧统一监听后映射到既有 handler（见 Task 10）。
// 少量只读的开关（保存/生成飞行中、模板向导特性开关）从 App 透传下来。
// 顶栏右侧的项目 chip 由 Shell 自己订阅 store（只读展示，无命令）。
import { type JSX } from 'react';

import { t } from '@shared/i18n/index.js';

import { useArxmlStore } from '../store/useArxmlStore.js';

import { AppMenuBar } from './AppMenuBar.js';
import { Breadcrumb } from './Breadcrumb.js';
import { CommandBar } from './CommandBar.js';

/**
 * 项目 chip（spec §4.2「顶栏右侧：项目 chip、locale 切换、版本号」）。
 *
 * 只读展示：项目名 + 路径 tooltip。**不挂关闭按钮** —— 关闭项目由文件菜单的
 * `btn-project-close` 承担，chip 再放一个会让同一 testid 在整棵树里出现两份
 * （R-13）。无项目时不渲染。
 */
function ProjectChip(): JSX.Element | null {
  const locale = useArxmlStore((s) => s.locale);
  const project = useArxmlStore((s) => s.project);
  const projectPath = useArxmlStore((s) => s.projectPath);
  if (project === null) return null;
  return (
    <span
      className="flex max-w-[22rem] items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] text-slate-700"
      data-testid="app-project-chip"
      title={projectPath ?? ''}
      aria-label={t(locale, 'app.project.chipAria', { name: project.name })}
    >
      <span className="shrink-0 text-slate-500">{t(locale, 'app.project.chipLabel')}</span>
      <span className="min-w-0 truncate font-semibold text-slate-800">{project.name}</span>
    </span>
  );
}

export interface ShellProps {
  /** 保存 / 项目操作是否在飞行中（legacy `useAppHeaderHandlers().state.busy`）。 */
  readonly busy?: boolean;
  /** 生成是否在飞行中（legacy `generate.state === 'running'`）。 */
  readonly generateBusy?: boolean;
  /** `experimental.stencilWizard` 特性开关，透传给菜单栏做入口 gate。 */
  readonly stencilFlagOn?: boolean;
  /**
   * dockview 工作台是否实际渲染（App 的派生值，见 App.tsx isDockRendered）。
   * R-53：面板恢复项 / 重置布局依赖它决定 disabled，透传给 AppMenuBar。
   */
  readonly isDockRendered?: boolean;
}

export function Shell({
  busy = false,
  generateBusy = false,
  stencilFlagOn = true,
  isDockRendered = false,
}: ShellProps = {}): JSX.Element {
  return (
    <header className="flex shrink-0 flex-col" data-testid="app-header" data-tour-id="app-header">
      <AppMenuBar
        stencilFlagOn={stencilFlagOn}
        isDockRendered={isDockRendered}
        rightSlot={<ProjectChip />}
      />
      <CommandBar busy={busy} generateBusy={generateBusy} />
      <Breadcrumb />
    </header>
  );
}
