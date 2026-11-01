// src/renderer/panels/registry.ts
// P4 IA 重组 — 面板注册表（spec §6）
// left-panel 退役，拆为 project/files/validation/arxml-tree/diagnostics。
// UI v3 Task 19 — viewer 组（dbc-viewer / odx-viewer）从 registry 移除：
// 它们是全窗模态（`position: fixed; inset: 0`），在 dock 里本就不可达，
// 统一走 App.tsx 根级模态（spec §6.3 隐藏耦合之 2）。
import type { ComponentType } from 'react';

import { ArxmlTreePanelWrapper } from './wrappers/ArxmlTreePanelWrapper.js';
import { DiagnosticsPanelWrapper } from './wrappers/DiagnosticsPanelWrapper.js';
import { FilesPanelWrapper } from './wrappers/FilesPanelWrapper.js';
import { ParamEditorWrapper } from './wrappers/ParamEditorWrapper.js';
import { ProjectPanelWrapper } from './wrappers/ProjectPanelWrapper.js';
import { ScriptPanelWrapper } from './wrappers/ScriptPanelWrapper.js';
import { ValidationPanelWrapper } from './wrappers/ValidationPanelWrapper.js';

/** Stable panel id — never rename (layout persistence references id). */
export type PanelId =
  | 'project'
  | 'files'
  | 'validation'
  | 'arxml-tree'
  | 'param-editor'
  | 'script-panel'
  | 'diagnostics';

/** defaultGroup：viewer 组已在 UI v3 Task 19 移除。 */
export type DefaultGroup = 'left' | 'center' | 'bottom';

export interface PanelDef {
  readonly id: PanelId;
  readonly component: ComponentType;
  readonly titleKey: string;
  readonly defaultGroup: DefaultGroup;
}

export const PANEL_REGISTRY: readonly PanelDef[] = [
  {
    id: 'project',
    component: ProjectPanelWrapper,
    titleKey: 'panels.project',
    defaultGroup: 'left',
  },
  { id: 'files', component: FilesPanelWrapper, titleKey: 'panels.files', defaultGroup: 'left' },
  {
    id: 'validation',
    component: ValidationPanelWrapper,
    titleKey: 'panels.validation',
    defaultGroup: 'left',
  },
  {
    id: 'arxml-tree',
    component: ArxmlTreePanelWrapper,
    titleKey: 'panels.arxmlTree',
    defaultGroup: 'left',
  },
  {
    id: 'param-editor',
    component: ParamEditorWrapper,
    titleKey: 'panels.paramEditor',
    defaultGroup: 'center',
  },
  {
    id: 'script-panel',
    component: ScriptPanelWrapper,
    titleKey: 'panels.scriptPanel',
    defaultGroup: 'bottom',
  },
  {
    id: 'diagnostics',
    component: DiagnosticsPanelWrapper,
    titleKey: 'panels.diagnostics',
    defaultGroup: 'bottom',
  },
] as const;

export function getPanelDef(id: string): PanelDef | undefined {
  return PANEL_REGISTRY.find((p) => p.id === id);
}
