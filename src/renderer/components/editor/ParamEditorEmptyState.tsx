// P2 (spec §4.2) — centered empty-state guidance for the main editing
// area. Reuses the header's existing project actions via callbacks
// passed down from App (props-down; no new store slice).
import { type JSX } from 'react';

import { t, type Locale } from '../../../shared/i18n/index.js';
import { btn, btnPrimary } from '../../styles/classes.js';

export interface ParamEditorEmptyStateProps {
  readonly locale: Locale;
  readonly onOpenProject?: () => void;
  readonly onNewProject?: () => void;
}

export function ParamEditorEmptyState({
  locale,
  onOpenProject,
  onNewProject,
}: ParamEditorEmptyStateProps): JSX.Element {
  return (
    <section
      className="flex h-full flex-col items-center justify-center gap-2 rounded-[10px] border border-dashed border-slate-300 bg-white p-4 text-center"
      aria-label="Parameter editor"
      data-testid="param-editor-empty-state"
    >
      <span className="text-[32px]" aria-hidden="true">
        🗂
      </span>
      <h2 className="m-0 text-sm font-semibold text-slate-900">
        {t(locale, 'editor.empty.title')}
      </h2>
      <p className="m-0 text-xs text-slate-500">{t(locale, 'editor.empty.hint')}</p>
      <div className="mt-1.5 flex gap-1.5">
        {onOpenProject !== undefined && (
          <button type="button" className={btnPrimary} onClick={onOpenProject}>
            {t(locale, 'app.project.open')}
          </button>
        )}
        {onNewProject !== undefined && (
          // 审查建议：空态里「打开项目」是唯一主操作；「新建项目」降为次级，
          // 避免两个同权重实心蓝按钮并列抢焦点。
          <button type="button" className={btn} onClick={onNewProject}>
            {t(locale, 'editor.empty.newProject')}
          </button>
        )}
      </div>
    </section>
  );
}
