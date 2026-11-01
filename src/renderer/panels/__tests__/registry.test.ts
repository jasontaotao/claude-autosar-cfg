import { describe, it, expect } from 'vitest';

import { PANEL_REGISTRY, getPanelDef } from '../registry';

describe('PanelRegistry', () => {
  it('registers exactly 7 non-viewer panels with stable ids', () => {
    const ids = PANEL_REGISTRY.map((p) => p.id);
    expect(ids).toEqual([
      'project',
      'files',
      'validation',
      'arxml-tree',
      'param-editor',
      'script-panel',
      'diagnostics',
    ]);
  });

  it('every panel has a component, titleKey, and defaultGroup', () => {
    for (const p of PANEL_REGISTRY) {
      expect(p.component).toBeDefined();
      expect(typeof p.titleKey).toBe('string');
      expect(['left', 'center', 'bottom']).toContain(p.defaultGroup);
    }
  });

  // UI v3 Task 19 — viewer 组是全窗模态，统一走 App 根级模态。
  it('viewer group is removed from the registry', () => {
    expect(getPanelDef('dbc-viewer')).toBeUndefined();
    expect(getPanelDef('odx-viewer')).toBeUndefined();
  });

  it('getPanelDef returns undefined for unknown ids', () => {
    expect(getPanelDef('nonexistent')).toBeUndefined();
    expect(getPanelDef('arxml-tree')).toBeDefined();
  });

  it('left-panel id is retired (not in registry)', () => {
    expect(getPanelDef('left-panel')).toBeUndefined();
  });
});
