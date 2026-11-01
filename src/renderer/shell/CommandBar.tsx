// src/renderer/shell/CommandBar.tsx
// UI v3 — 分组命令条（spec §4.2）。承载高频、有前置条件的动词命令。
// 每组前带 sectionTitle 小标题；前置条件写在 title 里，禁用时也能看到为什么点不动。
//
// 约定：
//   - btn-save 保存「当前文档」，守卫是「当前文档脏」（R-10），
//     脏时输出 data-dirty="true"；「全部保存」btn-save-all 归菜单栏，
//     本组件不得重复（否则 testid 冲突）。
//   - 命令只 dispatch SHELL_EVENTS，不直接调业务 action；App 侧统一监听。
//     新建模块的实际入口是 Stencil 向导（btn-stencil-new）；新建模块/容器/参数
//     与 undo/redo 本期未实现（D10），按钮一律 disabled + 「本期未实现」title，
//     不留点了没反应的活按钮（复审 I-1）。
import { type JSX, type ReactNode } from 'react';

import { t } from '@shared/i18n/index.js';

import { useArxmlStore } from '../store/useArxmlStore.js';
import {
  btn,
  btnGhost,
  btnPrimary,
  borderSubtle,
  groupDivider,
  sectionTitle,
  surfaceApp,
} from '../styles/classes.js';

import { SHELL_EVENTS, emit } from './events.js';

function Group({ title, children }: { title: string; children: ReactNode }): JSX.Element {
  return (
    <div className="flex items-center gap-1">
      <span className={sectionTitle}>{title}</span>
      {children}
    </div>
  );
}

export interface CommandBarProps {
  /** AppHeader 的 async 动作（保存 / 项目操作）是否在飞行中。 */
  readonly busy?: boolean;
  /** `useGenerateCode().state === 'running'` 时为 true。 */
  readonly generateBusy?: boolean;
}

export function CommandBar({
  busy = false,
  generateBusy = false,
}: CommandBarProps = {}): JSX.Element {
  const locale = useArxmlStore((s) => s.locale);
  const project = useArxmlStore((s) => s.project);
  const projectPath = useArxmlStore((s) => s.projectPath);
  const activeDocumentPath = useArxmlStore((s) => s.activeDocumentPath);
  const dirtyPaths = useArxmlStore((s) => s.dirtyPaths);
  // 「当前文档脏」= 有活动文档且该文档在 dirtyPaths 集合里（ecucSlice 契约）。
  // 注意不是 documentPaths.length > 0 —— 那表示「打开了文档」，与脏无关。
  const dirty = activeDocumentPath !== null && dirtyPaths.has(activeDocumentPath);

  const setNewProjectDialogOpen = useArxmlStore((s) => s.setNewProjectDialogOpen);
  const canGenerate = project !== null && projectPath !== null;

  // I-1（复审）：以下命令本期没有实现，统一 disabled + title 说明，
  // 不留「点得动但什么都不发生」的活按钮。
  //   - 新建模块/容器/参数：D10 同批裁决，新建模块的真正入口是
  //     Stencil 向导（btn-stencil-new）；三者尚无 shell 事件。
  //   - undo / redo：D10 明确不在本期（store 无历史栈）。
  const notImplementedTitle = t(locale, 'shell.notImplementedHint');

  return (
    <div
      className={`flex h-9 shrink-0 items-center gap-3 border-b ${borderSubtle} ${surfaceApp} px-3`}
      data-testid="command-bar"
    >
      <Group title={t(locale, 'cmdGroup.project')}>
        <button
          type="button"
          className={btn}
          data-testid="cmd-new-project"
          disabled={busy}
          onClick={() => {
            setNewProjectDialogOpen(true);
          }}
        >
          {t(locale, 'menuBar.newProject')}
        </button>
        <button
          type="button"
          className={btn}
          data-testid="cmd-open-project"
          disabled={busy}
          onClick={() => {
            emit(SHELL_EVENTS.openProject);
          }}
        >
          {t(locale, 'menuBar.openProject')}
        </button>
      </Group>
      <span className={groupDivider} />
      <Group title={t(locale, 'cmdGroup.definition')}>
        <button
          type="button"
          className={btnGhost}
          data-testid="cmd-new-module"
          disabled
          title={notImplementedTitle}
        >
          {t(locale, 'cmd.newModule')}
        </button>
        <button
          type="button"
          className={btnGhost}
          data-testid="cmd-new-container"
          disabled
          title={notImplementedTitle}
        >
          {t(locale, 'cmd.newContainer')}
        </button>
        <button
          type="button"
          className={btnGhost}
          data-testid="cmd-new-parameter"
          disabled
          title={notImplementedTitle}
        >
          {t(locale, 'cmd.newParameter')}
        </button>
      </Group>
      <span className={groupDivider} />
      <Group title={t(locale, 'cmdGroup.value')}>
        <button
          type="button"
          className={btnGhost}
          data-testid="cmd-undo"
          disabled
          title={notImplementedTitle}
        >
          {t(locale, 'menuBar.undo')}
        </button>
        <button
          type="button"
          className={btnGhost}
          data-testid="cmd-redo"
          disabled
          title={notImplementedTitle}
        >
          {t(locale, 'menuBar.redo')}
        </button>
      </Group>
      <span className={groupDivider} />
      <Group title={t(locale, 'cmdGroup.generate')}>
        <button
          type="button"
          className={btn}
          data-testid="btn-save"
          data-tour-id="app-save"
          disabled={!dirty || busy}
          data-dirty={dirty ? 'true' : undefined}
          title={dirty ? t(locale, 'app.saveDirty') : t(locale, 'app.save')}
          onClick={() => {
            emit(SHELL_EVENTS.save);
          }}
        >
          {t(locale, 'menuBar.save')}
        </button>
        <button
          type="button"
          className={btnPrimary}
          data-testid="btn-generate"
          disabled={!canGenerate || generateBusy}
          data-busy={generateBusy ? 'true' : undefined}
          onClick={() => {
            emit(SHELL_EVENTS.generate);
          }}
        >
          {t(locale, 'cmd.generate')}
        </button>
      </Group>
    </div>
  );
}
