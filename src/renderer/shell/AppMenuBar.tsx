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
//   - 「重置布局」接 App 侧 handler；「工作台模式」在 Task 19 接线后
//     只 dispatch `toggle-shell-mode`，由 App 调 store.setShellMode。
import {
  Fragment,
  useCallback,
  useEffect,
  useRef,
  useState,
  type JSX,
  type ReactNode,
} from 'react';

import { t } from '@shared/i18n/index.js';
import type { MessageKey } from '@shared/i18n/index.js';

import { PANEL_REGISTRY } from '../panels/registry.js';
import { useArxmlStore } from '../store/useArxmlStore.js';
import { focusRing, menuItem, menuPanel, textMuted, zIndex } from '../styles/classes.js';

import { SHELL_EVENTS, emit } from './events.js';

export interface MenuItemDef {
  readonly labelKey: MessageKey;
  readonly testId: string;
  readonly shortcut?: string;
  readonly disabled?: boolean;
  /** 禁用原因（hover title）。本期未实现的命令用它说明为什么点不动。 */
  readonly titleKey?: MessageKey;
  /**
   * 脏标记（渲染成 `data-dirty="true"`，无值时不输出属性）。
   * 断言清单 §1 的 R-10 义务要求 `btn-save`（CommandBar）与
   * `btn-save-all`（本菜单）都输出该属性 —— 前者 Task 6 已做，后者原先
   * 只有 disabled 没有属性契约（最终审查 #7）。
   */
  readonly dirty?: boolean;
  readonly onSelect: () => void;
  readonly separatorBefore?: boolean;
}

export interface MenuDef {
  readonly labelKey: MessageKey;
  readonly testId: string;
  readonly items: readonly MenuItemDef[];
}

export interface AppMenuBarProps {
  /**
   * `experimental.stencilWizard` 特性开关。关闭时隐藏「新建自模板」
   * 入口（legacy AppHeader 的 flag-gate 行为）。默认 true 以便单独渲染
   * 菜单栏时入口可见；App 侧传入真实开关值。
   */
  readonly stencilFlagOn?: boolean;
  /**
   * 菜单栏右端的只读状态槽（spec §4.2「顶栏右侧：项目 chip …」）。
   * Shell 传入 `<ProjectChip />`；单行菜单栏 + 右侧状态的观感。
   */
  readonly rightSlot?: ReactNode;
  /**
   * dockview 工作台是否**实际渲染**（App 侧派生值：`shellMode === 'dock'
   * && viewMode !== 'import-merged'`，见 App.tsx 的 isDockRendered）。
   *
   * R-53：面板恢复项（`menu-item-*`）与「重置布局」都只能作用于活着的
   * dock api。fixed 模式下 App 的 handleTogglePanel 会静默 return；
   * dock + import-merged 下 dockview 已被卸载、dockApiRef 被置空，
   * 「重置布局」会清掉用户布局后空转。两处判据都收在这里。
   *
   * 默认 false = 禁用（安全侧）：单独渲染菜单栏时不会出现
   * 「点了没反应」的活按钮；真实 App 显式传入。
   */
  readonly isDockRendered?: boolean;
}

export function AppMenuBar({
  stencilFlagOn = true,
  rightSlot,
  isDockRendered = false,
}: AppMenuBarProps = {}): JSX.Element {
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
          // 最终审查阻塞项：无项目时 `saveProject` 走 `canceled` 静默分支，
          // 点了什么都不发生 —— R-18「不留活按钮」。与下面的
          // `btn-project-close` 同判据。
          disabled: project === null,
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
          // 最终审查 #7 — 断言清单 §1 / R-10 要求与 CommandBar 的 btn-save
          // 同口径输出 data-dirty（原先只有 disabled，属性契约只做了一半）。
          dirty: dirtyPathsCount > 0,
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
          // I-1：无独立导入导出面板，本期禁用（不留活按钮）。
          disabled: true,
          titleKey: 'shell.notImplementedHint',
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
          // D10：通用 undo/redo 不在本期（store 无历史栈）。
          disabled: true,
          titleKey: 'shell.notImplementedHint',
          onSelect: () => {
            emit(SHELL_EVENTS.undo);
          },
        },
        {
          labelKey: 'menuBar.redo',
          testId: 'menu-redo',
          shortcut: 'Ctrl+Shift+Z',
          disabled: true,
          titleKey: 'shell.notImplementedHint',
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
        // 面板恢复/激活：沿用 legacy ViewMenu 的 `menu-item-${id}`
        // testid（dock-workbench e2e 直接点）。UI v3 Task 19 起 viewer 组
        // 已从 registry 移除，菜单直接枚举全部面板。
        // R-53：没有 dock 工作台就没有面板可恢复（fixed 下 App 的
        // handleTogglePanel 直接 return），显示为禁用而不是活按钮。
        ...PANEL_REGISTRY.map(
          (def): MenuItemDef => ({
            labelKey: def.titleKey as MessageKey,
            testId: `menu-item-${def.id}`,
            disabled: !isDockRendered,
            onSelect: () => {
              emit(SHELL_EVENTS.togglePanel, def.id);
            },
          }),
        ),
        // UI v3 Task 19 — fixed ⇄ dock 双模式切换（spec §6.1）。
        {
          labelKey: 'menuBar.toggleDockMode',
          testId: 'menu-toggle-dock-mode',
          separatorBefore: true,
          onSelect: () => {
            emit(SHELL_EVENTS.toggleShellMode);
          },
        },
        {
          labelKey: 'menuBar.resetLayout',
          testId: 'btn-reset-layout',
          // R-52 / R-53：「重置布局」只作用于活着的 dockview。fixed 与
          // dock+import-merged 两种状态下 dockApiRef 都是 null。
          disabled: !isDockRendered,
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
          // I-1：无版本/关于对话框，本期禁用（不留活按钮）。
          disabled: true,
          titleKey: 'shell.notImplementedHint',
          onSelect: () => {
            emit(SHELL_EVENTS.about);
          },
        },
      ],
    },
  ];

  // 特性开关关闭时隐藏模板向导入口（legacy flag-gate 平移）。
  const visibleMenus: readonly MenuDef[] = stencilFlagOn
    ? menus
    : menus.map((menu) =>
        menu.testId === 'btn-menu-toggle'
          ? { ...menu, items: menu.items.filter((item) => item.testId !== 'btn-stencil-new') }
          : menu,
      );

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
      {visibleMenus.map((menu, index) => (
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
            className={`h-7 shrink-0 whitespace-nowrap rounded px-2 text-xs text-slate-700 hover:bg-slate-100 ${focusRing}`}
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
                    data-dirty={item.dirty === true ? 'true' : undefined}
                    title={item.titleKey === undefined ? undefined : t(locale, item.titleKey)}
                    onClick={() => {
                      closeMenu();
                      item.onSelect();
                    }}
                    className={menuItem}
                  >
                    <span className="flex-1">{t(locale, item.labelKey)}</span>
                    {item.shortcut !== undefined && (
                      <span className={textMuted}>{item.shortcut}</span>
                    )}
                  </button>
                </Fragment>
              ))}
            </div>
          )}
        </div>
      ))}
      {rightSlot !== undefined && (
        <div className="ml-auto flex items-center gap-2 pl-2">{rightSlot}</div>
      )}
    </nav>
  );
}
