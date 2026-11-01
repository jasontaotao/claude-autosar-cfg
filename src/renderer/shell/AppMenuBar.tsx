// src/renderer/shell/AppMenuBar.tsx
// UI v3 — 自绘菜单栏（spec §4.1）。承担低频、需发现性的命令。
// 高频命令（新建模块/容器/参数、保存当前、生成）留在 CommandBar（Task 6）；
// 本菜单只放低频命令，「全部保存」（btn-save-all）是本菜单唯一的批量保存操作，
// 「保存项目」（btn-project-save）保存的是项目清单而非文档内容。
//
// 约定：
//   - 菜单项 testid 沿用 AppHeader 的 legacy 命名（控制者裁决 R-2/R-10），
//     但**交互路径变了**：legacy 的 BrandMenu 容器 `menu-project-trigger`
//     不存在，`btn-stencil-new` / `btn-ecuc-from-bswmd` 从「先点容器再点项」
//     的两级点击，`btn-scripts-toggle` 从常驻按钮，都变成「先开菜单栏对应
//     菜单，再点项」。Task 8 接线 AppHeader → AppMenuBar 时必须同步改 e2e。
//   - 菜单项只 dispatch `SHELL_EVENTS`，不直接调用业务 action；
//     唯一的例外是「新建项目」——它只翻 dialog 开关，无需业务编排。
//   - 「工作台模式」「重置布局」依赖 Task 19 的 shellMode / resetDockLayout，
//     本任务只发事件，接线在 App 侧。
import { Fragment, useCallback, useEffect, useRef, useState, type JSX } from 'react';

import { t } from '@shared/i18n/index.js';
import type { MessageKey } from '@shared/i18n/index.js';

import { useArxmlStore } from '../store/useArxmlStore.js';
import { focusRing, menuItem, menuPanel, zIndex } from '../styles/classes.js';

import { SHELL_EVENTS, type ShellEvent } from './events.js';

export interface MenuItemDef {
  readonly labelKey: MessageKey;
  readonly testId: string;
  readonly shortcut?: string;
  readonly disabled?: boolean;
  readonly onSelect: () => void;
  readonly separatorBefore?: boolean;
}

export interface MenuDef {
  readonly labelKey: MessageKey;
  readonly testId: string;
  readonly items: readonly MenuItemDef[];
}

/** 把 shell 事件名作为 CustomEvent 派发到 document（App 侧统一监听）。 */
function emit(type: ShellEvent): void {
  document.dispatchEvent(new CustomEvent(type));
}

export function AppMenuBar(): JSX.Element {
  const locale = useArxmlStore((s) => s.locale);
  const project = useArxmlStore((s) => s.project);
  const dirtyPathsCount = useArxmlStore((s) => s.dirtyPaths.size);
  const setNewProjectDialogOpen = useArxmlStore((s) => s.setNewProjectDialogOpen);
  const [openIndex, setOpenIndex] = useState<number | null>(null);
  const navRef = useRef<HTMLElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  /** 每个菜单触发按钮的 ref，关闭时用于归还焦点。 */
  const triggerRefs = useRef<Array<HTMLButtonElement | null>>([]);

  const menus: readonly MenuDef[] = [
    {
      labelKey: 'menuBar.file',
      testId: 'btn-menu-toggle',
      items: [
        {
          labelKey: 'menuBar.newProject',
          testId: 'btn-project-new',
          onSelect: () => {
            setNewProjectDialogOpen(true);
          },
        },
        {
          labelKey: 'menuBar.openProject',
          testId: 'btn-project-open',
          onSelect: () => {
            emit(SHELL_EVENTS.openProject);
          },
        },
        {
          labelKey: 'app.project.save',
          testId: 'btn-project-save',
          separatorBefore: true,
          onSelect: () => {
            emit(SHELL_EVENTS.saveProject);
          },
        },
        {
          // legacy btn-save-all = 「全部保存」（AppHeaderActionBar.tsx:138-155），
          // 与 Task 6 CommandBar 的 btn-save（保存当前文档）不是一件事。
          labelKey: 'app.saveAll',
          testId: 'btn-save-all',
          disabled: dirtyPathsCount === 0,
          onSelect: () => {
            emit(SHELL_EVENTS.saveAll);
          },
        },
        {
          labelKey: 'menuBar.closeProject',
          testId: 'btn-project-close',
          disabled: project === null,
          onSelect: () => {
            emit(SHELL_EVENTS.closeProject);
          },
        },
        {
          labelKey: 'app.open.arxml',
          testId: 'btn-open',
          separatorBefore: true,
          onSelect: () => {
            emit(SHELL_EVENTS.openArxml);
          },
        },
        {
          labelKey: 'app.open.dbc',
          testId: 'btn-open-dbc',
          onSelect: () => {
            emit(SHELL_EVENTS.openDbc);
          },
        },
        {
          labelKey: 'app.open.odx',
          testId: 'btn-open-odx',
          onSelect: () => {
            emit(SHELL_EVENTS.openOdx);
          },
        },
        {
          labelKey: 'dbc.import.menu.label',
          testId: 'btn-import-dbc-com',
          separatorBefore: true,
          onSelect: () => {
            emit(SHELL_EVENTS.openDbcImport);
          },
        },
        {
          labelKey: 'odx.import.diagnosticExtract.menu.label',
          testId: 'btn-import-odx-diagnostic-extract',
          onSelect: () => {
            emit(SHELL_EVENTS.importOdxExtract);
          },
        },
        {
          labelKey: 'odxImport.menu.label',
          testId: 'btn-import-odx-full',
          onSelect: () => {
            emit(SHELL_EVENTS.openOdxImport);
          },
        },
        {
          labelKey: 'xlsxBatch.menu.label',
          testId: 'btn-import-xlsx-batch',
          onSelect: () => {
            emit(SHELL_EVENTS.openXlsxBatch);
          },
        },
        {
          labelKey: 'app.open.dcmConfig',
          testId: 'btn-open-dcm-config',
          onSelect: () => {
            emit(SHELL_EVENTS.openDcmConfig);
          },
        },
        {
          labelKey: 'ecuc.fromBswmd.menu',
          testId: 'btn-ecuc-from-bswmd',
          separatorBefore: true,
          onSelect: () => {
            emit(SHELL_EVENTS.ecucFromBswmd);
          },
        },
        {
          labelKey: 'stencil.title',
          testId: 'btn-stencil-new',
          onSelect: () => {
            emit(SHELL_EVENTS.openStencil);
          },
        },
        {
          labelKey: 'menuBar.importExport',
          testId: 'menu-import-export',
          separatorBefore: true,
          onSelect: () => {
            emit(SHELL_EVENTS.importExport);
          },
        },
      ],
    },
    {
      labelKey: 'menuBar.edit',
      testId: 'menu-edit-trigger',
      items: [
        {
          labelKey: 'menuBar.undo',
          testId: 'menu-undo',
          shortcut: 'Ctrl+Z',
          onSelect: () => {
            emit(SHELL_EVENTS.undo);
          },
        },
        {
          labelKey: 'menuBar.redo',
          testId: 'menu-redo',
          shortcut: 'Ctrl+Shift+Z',
          onSelect: () => {
            emit(SHELL_EVENTS.redo);
          },
        },
      ],
    },
    {
      labelKey: 'menuBar.view',
      testId: 'btn-view-menu',
      items: [
        // shellMode / resetDockLayout 在 Task 19 才存在；此处只发事件，
        // 由 App 侧在 Task 19 接线。Task 5 阶段这两项点了无反应是预期的。
        {
          labelKey: 'menuBar.toggleDockMode',
          testId: 'menu-toggle-dock-mode',
          onSelect: () => {
            emit(SHELL_EVENTS.toggleShellMode);
          },
        },
        {
          labelKey: 'menuBar.resetLayout',
          testId: 'btn-reset-layout',
          onSelect: () => {
            emit(SHELL_EVENTS.resetLayout);
          },
        },
        {
          labelKey: 'panels.scriptPanel',
          testId: 'btn-scripts-toggle',
          separatorBefore: true,
          onSelect: () => {
            emit(SHELL_EVENTS.toggleScriptPanel);
          },
        },
      ],
    },
    {
      labelKey: 'menuBar.help',
      testId: 'menu-help-trigger',
      items: [
        {
          labelKey: 'menuBar.about',
          testId: 'menu-about',
          onSelect: () => {
            emit(SHELL_EVENTS.about);
          },
        },
      ],
    },
  ];

  const closeMenu = useCallback((): void => setOpenIndex(null), []);

  // Escape / 点击外部关闭时把焦点还给触发该菜单的按钮（WAI-ARIA menubar）。
  // 点菜单项关闭不走这里：焦点随命令执行落到目标处。
  const closeAndRestoreFocus = useCallback((): void => {
    if (openIndex !== null) triggerRefs.current[openIndex]?.focus();
    setOpenIndex(null);
  }, [openIndex]);

  // 打开后焦点进入面板第一个**未禁用**的菜单项（WAI-ARIA 菜单键盘可达性）。
  useEffect(() => {
    if (openIndex === null) return;
    panelRef.current?.querySelector<HTMLElement>('[role="menuitem"]:not([disabled])')?.focus();
  }, [openIndex]);

  // 打开状态下：Escape 关闭；点击菜单栏外部关闭。两条路径都归还焦点。
  useEffect(() => {
    if (openIndex === null) return;
    const onKeyDown = (e: KeyboardEvent): void => {
      if (e.key === 'Escape') closeAndRestoreFocus();
    };
    const onMouseDown = (e: MouseEvent): void => {
      if (navRef.current !== null && !navRef.current.contains(e.target as Node)) {
        closeAndRestoreFocus();
      }
    };
    document.addEventListener('keydown', onKeyDown);
    document.addEventListener('mousedown', onMouseDown);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('mousedown', onMouseDown);
    };
  }, [openIndex, closeAndRestoreFocus]);

  return (
    <nav
      ref={navRef}
      className="relative flex h-8 shrink-0 items-center gap-0.5 border-b border-slate-200 bg-white px-2"
      data-testid="app-menubar"
    >
      {menus.map((menu, index) => (
        <div key={menu.testId} className="relative">
          <button
            type="button"
            ref={(el) => {
              triggerRefs.current[index] = el;
            }}
            aria-haspopup="menu"
            aria-expanded={openIndex === index}
            data-testid={menu.testId}
            onClick={() => {
              setOpenIndex(openIndex === index ? null : index);
            }}
            className={`h-7 rounded px-2 text-xs text-slate-700 hover:bg-slate-100 ${focusRing}`}
          >
            {t(locale, menu.labelKey)}
          </button>
          {openIndex === index && (
            <div
              ref={panelRef}
              role="menu"
              className={`absolute left-0 top-full ${zIndex.menu} mt-1 min-w-[12rem] ${menuPanel}`}
            >
              {menu.items.map((item) => (
                <Fragment key={item.testId}>
                  {(item.separatorBefore ?? false) && (
                    <div role="separator" className="my-1 h-px bg-slate-200" />
                  )}
                  <button
                    type="button"
                    role="menuitem"
                    data-testid={item.testId}
                    disabled={item.disabled ?? false}
                    onClick={() => {
                      closeMenu();
                      item.onSelect();
                    }}
                    className={menuItem}
                  >
                    <span className="flex-1">{t(locale, item.labelKey)}</span>
                    {item.shortcut !== undefined && (
                      <span className="text-slate-400">{item.shortcut}</span>
                    )}
                  </button>
                </Fragment>
              ))}
            </div>
          )}
        </div>
      ))}
    </nav>
  );
}
