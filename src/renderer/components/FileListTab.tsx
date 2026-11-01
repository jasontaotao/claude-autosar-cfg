// FileListTab — "files" tab content for LeftPanel.
//
// Shows loaded ARXML documents as clickable items, with the [Combined]
// virtual entry at the top. In loose mode (no project), renders a
// compact header with New / Open buttons above the file list.
//
// Clicking an ARXML file switches the active document via
// `setActiveDocument` and (if currently in combined mode) flips back
// to single mode. Clicking the [Combined] virtual entry at the top
// of the list switches to combined mode, where the Tree renders one
// branch per loaded file.
//
// Sprint 13+ Q5 — BSWMD section moved out of FileListTab. BSWMD
// management (list + "+" add button) now lives inside
// `ProjectPanelInfo` (the "project" tab). The "files" tab is now
// ARXML-only: pick a doc to edit, switch to combined, or — in loose
// mode — create/open a project.

import type { JSX } from 'react';

import { t } from '@shared/i18n/index.js';
import { basename } from '@shared/path';

// useProjectActions used to be destructured here for the loose-mode
// "New Project" / "Open Project" buttons. Those moved to the AppHeader
// dropdown in Q2-3; if a future feature re-adds them, re-import.
import { useArxmlStore } from '../store/useArxmlStore';
import { rowSelected } from '../styles/classes.js';

import { ImportEntry } from './ImportEntry';

function FileIcon(): JSX.Element {
  return (
    <svg
      width="12"
      height="12"
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.4"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      <path d="M4 1.75h5L13 5.5v8.75a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V2.75a1 1 0 0 1 1-1Z" />
      <path d="M9 1.75V5.5h4" />
      <path d="M5.5 9h5" />
      <path d="M5.5 11.5h3" />
    </svg>
  );
}

function CombinedIcon(): JSX.Element {
  return (
    <svg
      width="12"
      height="12"
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.4"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      <path d="M2.75 5.25 8 2.5l5.25 2.75L8 8 2.75 5.25Z" />
      <path d="m2.75 8.5 5.25 2.75 5.25-2.75" />
      <path d="m2.75 11.5 5.25 2.75 5.25-2.75" />
    </svg>
  );
}

export function FileListTab(): JSX.Element {
  const project = useArxmlStore((s) => s.project);
  const documentPaths = useArxmlStore((s) => s.documentPaths);
  const activeDocumentPath = useArxmlStore((s) => s.activeDocumentPath);
  const viewMode = useArxmlStore((s) => s.viewMode);
  const setActiveDocument = useArxmlStore((s) => s.setActiveDocument);
  const setViewMode = useArxmlStore((s) => s.setViewMode);
  const removeDocument = useArxmlStore((s) => s.removeDocument);
  const locale = useArxmlStore((s) => s.locale);
  // v1.8.0 K Stencil Task 10 — set of filePaths marked as templates
  // (any .arxml loaded via File → Open). Drives the "Template" badge
  // rendered next to each opened doc row. See useArxmlStore.addDocument
  // and the templatePaths slice in the ecuc slice.
  const templatePaths = useArxmlStore((s) => s.templatePaths);

  const isProjectOpen = project !== null;

  // ARXML paths: from project manifest when open, from store otherwise
  const arxmlPaths = isProjectOpen ? project.valueArxmlPaths : documentPaths;
  const isCombinedActive = viewMode === 'combined';

  return (
    <div className="h-full min-h-0 overflow-y-auto px-3 py-2">
      {/* Loose mode hint. Sprint 13+ Q2-3: the New Project / Open
          Project buttons used to live here, but the AppHeader already
          surfaces them through its dropdown menu. We keep only a
          short hint pointing the user to the menu so the affordance
          is discoverable without duplicating the action. */}
      {!isProjectOpen && (
        <div
          className="flex items-center gap-2 border-b border-slate-200 px-3 py-1 text-[11px]"
          data-testid="file-list-tab-loose-hint"
        >
          <span className="flex-1 italic text-slate-500">
            {t(locale, 'projectPanel.loose.text')}
          </span>
        </div>
      )}

      {/* ARXML documents */}
      <div className="mb-2 last:mb-0">
        <div className="mb-1 flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.05em] text-slate-600">
          {t(locale, 'projectPanel.arxml.title')}
          {arxmlPaths.length > 0 && (
            <span className="rounded-full bg-blue-500 px-1.5 text-[9px] font-semibold leading-[14px] text-white">
              {arxmlPaths.length}
            </span>
          )}
        </div>
        {/* Sprint 14 / T10 — ECUC ARXML Import entry point. Sits at
            the top of the ARXML list so it's discoverable alongside
            the existing "add / remove document" controls. */}
        <div>
          <ImportEntry />
        </div>
        {arxmlPaths.length === 0 ? (
          // v1.48.0 MINOR T2 -- aria-live="polite" for first-time
          // screen reader announcement (WCAG 4.1.3).
          <div
            className="py-0.5 text-[11px] italic text-slate-500"
            role="status"
            aria-live="polite"
          >
            {t(locale, 'projectPanel.arxml.empty')}
          </div>
        ) : (
          <>
            {/* Sprint 13 Stage 3.5 — Combined Tree View entry. Sits at
                the top of the ARXML list when at least one doc is
                loaded. Highlighted as the active "doc" when
                viewMode === 'combined'. */}
            <div
              className={`group flex items-center gap-1.5 rounded border-b border-dashed border-slate-300 px-1.5 py-[3px] text-xs font-semibold text-slate-900 transition-colors hover:bg-slate-200 ${
                isCombinedActive
                  ? 'bg-blue-500/[0.06] border-l-[3px] border-l-blue-500'
                  : 'bg-slate-100 border-l-[3px] border-l-transparent'
              }`}
              onClick={() => setViewMode('combined')}
              data-testid="file-list-tab-combined"
              role="button"
              tabIndex={0}
              aria-label={t(locale, 'fileList.combinedViewAria')}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  setViewMode('combined');
                }
              }}
            >
              <span className="inline-flex shrink-0 items-center justify-center text-[11px] text-slate-500 [&_svg]:block">
                <CombinedIcon />
              </span>
              <span className="flex-1 truncate">{t(locale, 'fileList.combinedView')}</span>
            </div>
            {arxmlPaths.map((p) => {
              const isActive = p === activeDocumentPath && !isCombinedActive;
              return (
                <div
                  key={p}
                  className={`group flex items-center gap-1.5 rounded px-1.5 py-[3px] text-xs text-slate-900 transition-colors hover:bg-slate-200 ${
                    isActive ? rowSelected : 'border-l-[3px] border-l-transparent'
                  }`}
                  onClick={() => {
                    // Switching to a file in the list always returns
                    // to single mode — the combined view is opt-in.
                    if (viewMode === 'combined') {
                      setViewMode('single');
                    }
                    setActiveDocument(p);
                  }}
                  data-testid={`file-list-tab-arxml-${p}`}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      if (viewMode === 'combined') {
                        setViewMode('single');
                      }
                      setActiveDocument(p);
                    }
                  }}
                >
                  <span className="inline-flex shrink-0 items-center justify-center text-[11px] text-slate-500 [&_svg]:block">
                    <FileIcon />
                  </span>
                  <span className="flex-1 truncate" title={p}>
                    {basename(p)}
                  </span>
                  {/* v1.8.0 K Stencil Task 10 — "Template" badge shown
                      next to any .arxml loaded via File → Open. Per the
                      KISS design there is no separate "template"
                      concept; every opened file IS a template, so the
                      badge is purely informational. Newly created
                      docs (Stencil Wizard output, blank docs) do NOT
                      show the badge. */}
                  {templatePaths.has(p) && (
                    <span
                      className="shrink-0 select-none rounded-full border border-blue-500 bg-blue-500 px-1.5 text-[9px] font-semibold leading-[14px] text-white"
                      data-testid={`file-list-tab-arxml-badge-template-${p}`}
                      aria-label={t(locale, 'stencil.badge.templateAria', {
                        name: basename(p),
                      })}
                      title={t(locale, 'stencil.badge.template')}
                    >
                      {t(locale, 'stencil.badge.template')}
                    </span>
                  )}
                  <button
                    type="button"
                    className="shrink-0 cursor-pointer rounded-[2px] border-0 bg-transparent px-0.5 text-[13px] leading-none text-slate-500 opacity-0 transition-opacity hover:bg-red-50 hover:text-red-700 group-hover:opacity-100"
                    aria-label={t(locale, 'projectPanel.removeArxmlAria', {
                      name: basename(p),
                    })}
                    data-testid={`file-list-tab-arxml-remove-${p}`}
                    onClick={(e) => {
                      e.stopPropagation();
                      removeDocument(p);
                    }}
                  >
                    ×
                  </button>
                </div>
              );
            })}
          </>
        )}
      </div>
    </div>
  );
}
