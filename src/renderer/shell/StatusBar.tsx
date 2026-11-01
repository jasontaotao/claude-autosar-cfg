// src/renderer/shell/StatusBar.tsx
// UI v3 — 状态栏（spec §4.1）：状态 / 校验计数 / 当前路径 / 未保存。
import { type JSX } from 'react';

import { t } from '@shared/i18n/index.js';

import { useArxmlStore } from '../store/useArxmlStore.js';
import { borderSubtle, surfaceApp, textMuted } from '../styles/classes.js';

export function StatusBar(): JSX.Element {
  const locale = useArxmlStore((s) => s.locale);
  const docPath = useArxmlStore((s) => s.activeDocumentPath);
  const selectedPath = useArxmlStore((s) => s.selectedPath);
  const documentPaths = useArxmlStore((s) => s.documentPaths);

  return (
    <footer
      className={`flex h-7 shrink-0 items-center gap-3 border-t ${borderSubtle} ${surfaceApp} px-3 text-[11px] ${textMuted}`}
      data-testid="status-bar"
    >
      <span data-testid="status">{t(locale, 'status.ready')}</span>
      <span data-testid="status-problems">{t(locale, 'status.validationCount', { n: 0 })}</span>
      <span className="min-w-0 flex-1 truncate" data-testid="status-path">
        {docPath ?? t(locale, 'status.noFile')}
        {selectedPath === null ? '' : ` · ${selectedPath}`}
      </span>
      <span className={textMuted}>{String(documentPaths.length)}</span>
    </footer>
  );
}
