// src/renderer/store/__tests__/useArxmlStore.shellMode.test.ts
// UI v3 Task 19 — pin the shell mode contract:
//   - default is 'fixed'（spec §6.1）
//   - setShellMode flips the field AND persists to localStorage
//   - module-load rehydrate reads `autosarcfg.shell.mode`; invalid
//     values fall back to 'fixed'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { useArxmlStore } from '../useArxmlStore.js';

const STORAGE_KEY = 'autosarcfg.shell.mode';

describe('useArxmlStore — shellMode (UI v3 Task 19)', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  afterEach(() => {
    localStorage.clear();
  });

  it('defaults to fixed on a fresh store (no localStorage entry)', () => {
    expect(useArxmlStore.getState().shellMode).toBe('fixed');
  });

  it('setShellMode flips the in-memory field AND writes localStorage', () => {
    useArxmlStore.getState().setShellMode('dock');
    expect(useArxmlStore.getState().shellMode).toBe('dock');
    expect(localStorage.getItem(STORAGE_KEY)).toBe('dock');

    useArxmlStore.getState().setShellMode('fixed');
    expect(useArxmlStore.getState().shellMode).toBe('fixed');
    expect(localStorage.getItem(STORAGE_KEY)).toBe('fixed');
  });

  it('rehydrates dock from localStorage on module load', async () => {
    localStorage.setItem(STORAGE_KEY, 'dock');
    vi.resetModules();
    const mod = await import('../useArxmlStore.js');
    expect(mod.useArxmlStore.getState().shellMode).toBe('dock');
  });

  it('falls back to fixed for an unknown stored value', async () => {
    localStorage.setItem(STORAGE_KEY, 'garbage');
    vi.resetModules();
    const mod = await import('../useArxmlStore.js');
    expect(mod.useArxmlStore.getState().shellMode).toBe('fixed');
  });
});
