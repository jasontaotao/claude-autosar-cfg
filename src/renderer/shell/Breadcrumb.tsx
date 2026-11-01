// src/renderer/shell/Breadcrumb.tsx
// UI v3 — 面包屑：当前文档 · 模块 · 选中节点（spec §4.1）。
import { type JSX } from 'react';

import { t } from '@shared/i18n/index.js';

import { useArxmlStore } from '../store/useArxmlStore.js';
import {
  borderSubtle,
  surfacePanel,
  textDivider,
  textMuted,
  textPrimary,
  textStrong,
} from '../styles/classes.js';

export function Breadcrumb(): JSX.Element {
  const locale = useArxmlStore((s) => s.locale);
  const docPath = useArxmlStore((s) => s.activeDocumentPath);
  const selectedPath = useArxmlStore((s) => s.selectedPath);

  const docName = docPath === null ? null : (docPath.split(/[/\\]/).pop() ?? docPath);
  // 路径段：/EAS/EcuC/EcuCGeneral → ['EAS','EcuC','EcuCGeneral']
  const segments = selectedPath === null ? [] : selectedPath.split('/').filter((s) => s !== '');

  return (
    <div
      className={`flex h-7 shrink-0 items-center gap-1 overflow-hidden border-b ${borderSubtle} ${surfacePanel} px-3 text-xs ${textMuted}`}
      data-testid="breadcrumb"
    >
      {docName === null && segments.length === 0 ? (
        <span className="italic">{t(locale, 'breadcrumb.none')}</span>
      ) : (
        <>
          {docName !== null && <span className={`truncate ${textStrong}`}>{docName}</span>}
          {segments.map((seg, i) => (
            <span key={`${seg}-${String(i)}`} className="flex items-center gap-1">
              <span className={textDivider}>/</span>
              <span className={i === segments.length - 1 ? textPrimary : ''}>{seg}</span>
            </span>
          ))}
        </>
      )}
    </div>
  );
}
