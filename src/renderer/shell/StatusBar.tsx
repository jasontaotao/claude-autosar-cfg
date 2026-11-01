// src/renderer/shell/StatusBar.tsx
// UI v3 — 状态栏（spec §4.1）：状态 / 校验计数 / 当前路径 / 未保存。
// Task 8 起还承接 legacy AppHeader 右端的两项常驻信息：语言切换 +
// 版本号（拆掉 AppHeader 后它们没有其他入口，不能丢）。
import { type JSX } from 'react';

import { t } from '@shared/i18n/index.js';

import { useArxmlStore } from '../store/useArxmlStore.js';
import { borderSubtle, focusRing, surfaceApp, textMuted } from '../styles/classes.js';

export interface StatusBarProps {
  /**
   * App 版本号（由 App 侧 `useAppHeaderShell()` 的 IPC fallback 链
   * 提供：undefined API → 'dev'；缺方法 / IPC 拒绝 → '?'）。
   * 未传时不渲染版本号（单独渲染状态栏的测试/故事）。
   */
  readonly appVersion?: string;
}

export function StatusBar({ appVersion }: StatusBarProps = {}): JSX.Element {
  const locale = useArxmlStore((s) => s.locale);
  const setLocale = useArxmlStore((s) => s.setLocale);
  const docPath = useArxmlStore((s) => s.activeDocumentPath);
  const selectedPath = useArxmlStore((s) => s.selectedPath);
  const documentPaths = useArxmlStore((s) => s.documentPaths);
  // 最终审查阻塞项：原先 `{ n: 0 }` 硬编码，无论多少错误都显示「校验 0」。
  // 接真实计数（validationErrors 由 ecucSlice 维护）。
  const validationErrorCount = useArxmlStore((s) => s.validationErrors.length);
  // spec §4.1 的「未保存」：任一文档脏即亮，与 ArxmlPanel footer 的判据一致。
  const isDirty = useArxmlStore((s) => s.dirtyPaths.size > 0);

  return (
    <footer
      className={`flex h-7 shrink-0 items-center gap-3 border-t ${borderSubtle} ${surfaceApp} px-3 text-[11px] ${textMuted}`}
      data-testid="status-bar"
    >
      <span data-testid="status">{t(locale, 'status.ready')}</span>
      <span data-testid="status-problems">
        {t(locale, 'status.validationCount', { n: validationErrorCount })}
      </span>
      {isDirty && (
        <span className="font-semibold text-amber-700" data-testid="status-dirty">
          {t(locale, 'arxmlPanel.unsaved')}
        </span>
      )}
      <span className="min-w-0 flex-1 truncate" data-testid="status-path">
        {docPath ?? t(locale, 'status.noFile')}
        {selectedPath === null ? '' : ` · ${selectedPath}`}
      </span>
      <span className={textMuted}>{String(documentPaths.length)}</span>
      <button
        type="button"
        className={`rounded px-1.5 text-[11px] font-semibold hover:bg-slate-100 ${focusRing}`}
        aria-label={t(locale, 'app.locale.toggleAria')}
        onClick={() => setLocale(locale === 'zh-CN' ? 'en' : 'zh-CN')}
        data-testid="btn-locale-toggle"
      >
        {locale === 'zh-CN' ? 'EN' : '中'}
      </button>
      {appVersion !== undefined && (
        <span className="font-mono" data-testid="app-version">
          {t(locale, 'app.versionLabel', { version: appVersion })}
        </span>
      )}
    </footer>
  );
}
