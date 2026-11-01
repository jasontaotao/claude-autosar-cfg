// SourceTargetStep — full-import wizard Step 1（spec §10.2.1）。
//
// 选择 DBC 文件 → 无 targetNode 的 discovery 预览 → 目标节点下拉只来自
// preview.nodes（DBC `BU_` 名称，禁止使用 EcuC ECU-INSTANCE shortName）。

import { t, type Locale } from '@shared/i18n/index.js';
import type { DbcFullImportPreview } from '@shared/types/dbc-import';

import { borderSubtle, btn, field, input, surfacePanel } from '../../../styles/classes.js';

interface SourceTargetStepProps {
  readonly locale: Locale;
  readonly dbcPath?: string;
  readonly discovery?: DbcFullImportPreview;
  readonly targetNode?: string;
  readonly busy: boolean;
  readonly onPick: () => void;
  readonly onNodeChange: (node: string) => void;
}

export function SourceTargetStep({
  locale,
  dbcPath,
  discovery,
  targetNode,
  busy,
  onPick,
  onNodeChange,
}: SourceTargetStepProps): JSX.Element {
  return (
    <section
      className="flex min-h-0 flex-1 flex-col gap-3"
      data-testid="dbc-wizard-step-source-target"
    >
      <div
        className={`${surfacePanel} ${borderSubtle} flex flex-col gap-3 rounded-md border px-4 py-[0.9rem]`}
      >
        <div className="flex items-center gap-[0.6rem]">
          <span className="text-xs text-slate-600">{t(locale, 'dbc.import.source.path')}</span>
          <span
            className="min-w-0 flex-1 font-mono text-xs text-slate-600 [overflow-wrap:anywhere]"
            data-testid="dbc-wizard-dbc-path"
          >
            {dbcPath ?? ''}
          </span>
          <button
            type="button"
            className={`${btn} cursor-pointer`}
            onClick={onPick}
            disabled={busy}
            data-testid="dbc-wizard-pick-file"
          >
            {busy
              ? t(locale, 'dbc.import.pick.picking')
              : dbcPath === undefined
                ? t(locale, 'dbc.import.select.button')
                : t(locale, 'dbc.import.pick.another')}
          </button>
        </div>
        {busy && discovery === undefined && (
          <p className="m-0 mb-2 text-sm text-slate-600" data-testid="dbc-wizard-discovering">
            {t(locale, 'dbc.import.source.discovering')}
          </p>
        )}
        {dbcPath !== undefined && (
          <label className={field}>
            <span className="text-xs text-slate-600">
              {t(locale, 'dbc.import.source.node.label')}
            </span>
            <select
              className={`${input} cursor-pointer`}
              value={targetNode ?? ''}
              onChange={(e): void => onNodeChange(e.target.value)}
              disabled={busy}
              data-testid="dbc-wizard-target-node"
            >
              <option value="">{t(locale, 'dbc.import.source.node.empty')}</option>
              {(discovery?.nodes ?? []).map((node) => (
                <option key={node} value={node}>
                  {node}
                </option>
              ))}
            </select>
          </label>
        )}
      </div>
    </section>
  );
}
