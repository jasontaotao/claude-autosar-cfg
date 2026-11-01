// src/renderer/shell/CommandBar.tsx
// UI v3 — 分组命令条（spec §4.2）。承载高频、有前置条件的动词命令。
// 每组前带 sectionTitle 小标题；前置条件写在 title 里，禁用时也能看到为什么点不动。
//
// 约定：
//   - btn-save 保存「当前文档」，守卫是「当前文档脏」（R-10），
//     脏时输出 data-dirty="true"；「全部保存」btn-save-all 归菜单栏，
//     本组件不得重复（否则 testid 冲突）。
//   - 命令只 dispatch SHELL_EVENTS，不直接调业务 action；App 侧统一监听。
//     新建模块的实际入口是 Stencil 向导（btn-stencil-new），本按钮只占位；
//     新建容器/参数与生成尚无对应 shell 事件（Task 8 接线时补），
//     本阶段只渲染按钮与可点性。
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

export function CommandBar(): JSX.Element {
  const locale = useArxmlStore((s) => s.locale);
  const project = useArxmlStore((s) => s.project);
  const projectPath = useArxmlStore((s) => s.projectPath);
  const activeDocumentPath = useArxmlStore((s) => s.activeDocumentPath);
  const dirtyPaths = useArxmlStore((s) => s.dirtyPaths);
  const hasSelection = useArxmlStore((s) => s.selectedPath !== null);
  // 「当前文档脏」= 有活动文档且该文档在 dirtyPaths 集合里（ecucSlice 契约）。
  // 注意不是 documentPaths.length > 0 —— 那表示「打开了文档」，与脏无关。
  const dirty = activeDocumentPath !== null && dirtyPaths.has(activeDocumentPath);
  // TODO(Task 8): 接真实 busy（useAppHeaderHandlers.ts:91 的局部 state）
  const busy = false;

  // 「新建模块」走 Stencil 向导（btn-stencil-new），不依赖树选中，只要求项目已打开；
  // 「新建容器/参数」确实需要父节点，因此保留 hasSelection。
  const canCreateModule = project !== null && projectPath !== null;
  const canEdit = project !== null && projectPath !== null && hasSelection;
  const canGenerate = project !== null && projectPath !== null;

  return (
    <div
      className={`flex h-9 shrink-0 items-center gap-3 border-b ${borderSubtle} ${surfaceApp} px-3`}
      data-testid="command-bar"
    >
      <Group title={t(locale, 'cmdGroup.project')}>
        <button type="button" className={btn} data-testid="cmd-new-project" disabled={busy}>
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
          disabled={!canCreateModule}
          title={t(locale, 'cmd.newModuleHint')}
        >
          {t(locale, 'cmd.newModule')}
        </button>
        <button
          type="button"
          className={btnGhost}
          data-testid="cmd-new-container"
          disabled={!canEdit}
          title={t(locale, 'cmd.newContainerHint')}
        >
          {t(locale, 'cmd.newContainer')}
        </button>
        <button
          type="button"
          className={btnGhost}
          data-testid="cmd-new-parameter"
          disabled={!canEdit}
          title={t(locale, 'cmd.newParameterHint')}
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
          disabled={busy}
          onClick={() => {
            emit(SHELL_EVENTS.undo);
          }}
        >
          {t(locale, 'menuBar.undo')}
        </button>
        <button
          type="button"
          className={btnGhost}
          data-testid="cmd-redo"
          disabled={busy}
          onClick={() => {
            emit(SHELL_EVENTS.redo);
          }}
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
          disabled={!dirty}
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
          disabled={!canGenerate}
        >
          {t(locale, 'cmd.generate')}
        </button>
      </Group>
    </div>
  );
}
