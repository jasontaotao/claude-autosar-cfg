// @vitest-environment jsdom
//
// BswmdPickerDialog (Sprint 15 / Phase 3.2):
//   - BSWMD-driven picker for adding sub-containers / parameters / references.
//   - State lives in the zustand store (`useArxmlStore.bswmdPicker`); the
//     dialog root reads it via a selector and the `openBswmdPicker` /
//     `closeBswmdPicker` actions flip the flag.
//   - The dialog renders a search input + per-element rows grouped by
//     kind. Single-pick + Done model: clicking a row highlights it,
//     clicking Done calls the corresponding store action
//     (`addContainer` / `addParameter`) and closes the dialog.
//   - Disabled rows (at-max multiplicity) are greyed and cannot be picked.
//
// Tests pin (10):
//   1.  Renders nothing when bswmdPicker.open === false
//   2.  Renders title + parent path when open
//   3.  Lists sub-containers from listAllowedSubElements
//   4.  Single-pick: clicking a row highlights it (Done is the commit step)
//   5.  Done button calls the right store action
//   6.  Cancel closes the dialog without calling any action
//   7.  Search input filters the list (case-insensitive substring on shortName)
//   8.  Disabled (at-max) row cannot be picked
//   9.  Empty state when all options are at-max
//  10.  Title changes when locale is switched (zh-CN / en)

import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { ArxmlContainer, ArxmlDocument, ArxmlModule } from '@core/arxml/types';
import type { BswModuleDef, BswmdDocument, ContainerDef, ParamDef } from '@core/project/bswmd.js';

import { useArxmlStore } from '../../store/useArxmlStore.js';
import { BswmdPickerRoot } from '../BswmdPickerDialog.js';

// ---------------------------------------------------------------------------
// Test fixture builders
// ---------------------------------------------------------------------------

/**
 * Build a minimal ArxmlDocument with a single module under one root package.
 * Mirrors the fixture shape used in useArxmlStore.mutation.test.ts so the
 * combined-mode paths in the store action line up.
 */
function makeDoc(
  filePath: string,
  moduleShortName: string,
  containerShortName: string,
): ArxmlDocument {
  const container: ArxmlContainer = {
    kind: 'container',
    tagName: 'ECUC-CONTAINER-VALUE',
    shortName: containerShortName,
    params: {},
    children: [],
  };
  const moduleEl: ArxmlModule = {
    kind: 'module',
    tagName: 'ECUC-MODULE-CONFIGURATION-VALUES',
    shortName: moduleShortName,
    params: {},
    children: [container],
    references: [],
  };
  return {
    path: filePath,
    version: '4.6',
    packages: [
      {
        shortName: 'EAS',
        path: '/EAS',
        elements: [moduleEl],
      },
    ],
  };
}

function makeParam(shortName: string, kind: ParamDef['kind'] = 'integer'): ParamDef {
  return {
    shortName,
    path: `/EAS/Test/Test/${shortName}`,
    kind,
    defaultValue: kind === 'integer' ? 0 : kind === 'boolean' ? false : '',
    minValue: null,
    maxValue: null,
    minLength: null,
    maxLength: null,
    enumerationLiterals: [],
  };
}

function makeSubContainer(
  parentPath: string,
  shortName: string,
  upperMultiplicity: number | 'infinite' = 'infinite',
): ContainerDef {
  return {
    shortName,
    path: `${parentPath}/${shortName}`,
    lowerMultiplicity: 0,
    upperMultiplicity,
    subContainers: [],
    parameters: [],
    references: [],
    choices: [],
  };
}

/**
 * Build a BswModuleDef for the picker. The `subContainers` end up under
 * the parent (CanIfInitCfg) so `listAllowedSubElements` will surface them
 * when the picker opens on `/EAS/CanIf/CanIfInitCfg`.
 */
function makeBswModule(
  moduleShortName: string,
  parentContainerShortName: string,
  subContainerShortNames: readonly string[],
  paramShortNames: readonly string[],
  upperMultiplicityBySub: Readonly<Record<string, number | 'infinite'>> = {},
): BswModuleDef {
  const subContainers: ContainerDef[] = subContainerShortNames.map((sn) =>
    makeSubContainer(
      `/EAS/${moduleShortName}/${parentContainerShortName}`,
      sn,
      upperMultiplicityBySub[sn] ?? 'infinite',
    ),
  );
  const parameters: ParamDef[] = paramShortNames.map((sn) => makeParam(sn));
  const parentContainer: ContainerDef = {
    shortName: parentContainerShortName,
    path: `/EAS/${moduleShortName}/${parentContainerShortName}`,
    lowerMultiplicity: 0,
    upperMultiplicity: 1,
    subContainers,
    parameters,
    references: [],
    choices: [],
  };
  return {
    shortName: moduleShortName,
    path: `/EAS/${moduleShortName}`,
    dialect: 'ecuc-module-def',
    moduleId: 0,
    containers: [parentContainer],
    providedEntries: [],
    lowerMultiplicity: 0,
    upperMultiplicity: 1,
  };
}

function makeBswmd(mod: BswModuleDef): BswmdDocument {
  return { version: '4.6', modules: [mod], warnings: [] };
}

// ---------------------------------------------------------------------------
// Store seeding
// ---------------------------------------------------------------------------

/**
 * Seed the store with a doc + bswmd so the picker can resolve its
 * parent element. Returns the parent path that openBswmdPicker should
 * be called with.
 */
function seedStore(args: {
  readonly moduleShortName: string;
  readonly parentContainerShortName: string;
  readonly subContainerShortNames: readonly string[];
  readonly paramShortNames?: readonly string[];
  readonly upperMultiplicityBySub?: Readonly<Record<string, number | 'infinite'>>;
  readonly docPath?: string;
  readonly bswmdPath?: string;
}): string {
  const {
    moduleShortName,
    parentContainerShortName,
    subContainerShortNames,
    paramShortNames = [],
    upperMultiplicityBySub = {},
    docPath = `/tmp/${moduleShortName}.arxml`,
    bswmdPath = `/schemas/${moduleShortName}.bswmd.arxml`,
  } = args;

  const doc = makeDoc(docPath, moduleShortName, parentContainerShortName);
  useArxmlStore.getState().addDocument(doc, docPath);
  const bswmd = makeBswmd(
    makeBswModule(
      moduleShortName,
      parentContainerShortName,
      subContainerShortNames,
      paramShortNames,
      upperMultiplicityBySub,
    ),
  );
  useArxmlStore.setState({
    bswmdSchemas: [bswmd],
    bswmdPaths: [bswmdPath],
  });
  return `/EAS/${moduleShortName}/${parentContainerShortName}`;
}

// ---------------------------------------------------------------------------
// Mount helper
// ---------------------------------------------------------------------------

function mountPicker(): void {
  render(<BswmdPickerRoot />);
}

afterEach(() => {
  cleanup();
  // Reset the store between tests so module state from one test
  // doesn't leak into the next.
  useArxmlStore.getState().clear();
});

beforeEach(() => {
  useArxmlStore.getState().clear();
});

// ---------------------------------------------------------------------------
// 1. Renders nothing when bswmdPicker.open === false
// ---------------------------------------------------------------------------

describe('BswmdPickerDialog (Sprint 15 / Phase 3.2)', () => {
  it('renders nothing when bswmdPicker.open === false', () => {
    mountPicker();
    // Default state is closed.
    expect(screen.queryByTestId('bspd-overlay')).toBeNull();
  });

  // -----------------------------------------------------------------------
  // 2. Renders title + parent path when open
  // -----------------------------------------------------------------------
  it('renders title and parent path when open', () => {
    const parentPath = seedStore({
      moduleShortName: 'CanIf',
      parentContainerShortName: 'CanIfInitCfg',
      subContainerShortNames: ['CanIfBufferCfg'],
    });
    useArxmlStore.setState({ locale: 'en' });
    useArxmlStore.getState().openBswmdPicker({ parentPath, kind: 'container' });
    mountPicker();

    // Title text uses mutation.action.addContainer (Add sub-container).
    const title = screen.getByTestId('bspd-title');
    expect(title).toHaveTextContent('Add sub-container');
    // Parent path is rendered as a breadcrumb.
    const breadcrumb = screen.getByTestId('bspd-parent');
    expect(breadcrumb).toHaveTextContent(parentPath);
  });

  // -----------------------------------------------------------------------
  // 3. Lists sub-containers from listAllowedSubElements
  // -----------------------------------------------------------------------
  it('lists sub-containers from listAllowedSubElements', () => {
    const parentPath = seedStore({
      moduleShortName: 'CanIf',
      parentContainerShortName: 'CanIfInitCfg',
      subContainerShortNames: ['CanIfBufferCfg', 'CanIfRxPduCfg', 'CanIfTxPduCfg'],
    });
    useArxmlStore.getState().openBswmdPicker({ parentPath, kind: 'container' });
    mountPicker();

    // 3 rows rendered, one per sub-container.
    expect(screen.getByTestId('bspd-row-CanIfBufferCfg')).toBeInTheDocument();
    expect(screen.getByTestId('bspd-row-CanIfRxPduCfg')).toBeInTheDocument();
    expect(screen.getByTestId('bspd-row-CanIfTxPduCfg')).toBeInTheDocument();
  });

  // -----------------------------------------------------------------------
  // 4. Single-pick: clicking a row highlights it
  // -----------------------------------------------------------------------
  it('single-pick: clicking a row highlights it (Done is the commit step)', () => {
    const parentPath = seedStore({
      moduleShortName: 'CanIf',
      parentContainerShortName: 'CanIfInitCfg',
      subContainerShortNames: ['CanIfBufferCfg', 'CanIfRxPduCfg'],
    });
    useArxmlStore.getState().openBswmdPicker({ parentPath, kind: 'container' });
    mountPicker();

    const bufRow = screen.getByTestId('bspd-row-CanIfBufferCfg');
    // Initial: not selected.
    expect(bufRow).toHaveAttribute('aria-selected', 'false');
    // Click — should become selected.
    fireEvent.click(bufRow);
    expect(bufRow).toHaveAttribute('aria-selected', 'true');
    // Other row is NOT selected.
    const rxRow = screen.getByTestId('bspd-row-CanIfRxPduCfg');
    expect(rxRow).toHaveAttribute('aria-selected', 'false');
  });

  // -----------------------------------------------------------------------
  // 5. Done button calls the right store action
  // -----------------------------------------------------------------------
  it('Done button calls addContainer with the selected shortName and closes the dialog', () => {
    const parentPath = seedStore({
      moduleShortName: 'CanIf',
      parentContainerShortName: 'CanIfInitCfg',
      subContainerShortNames: ['CanIfBufferCfg', 'CanIfRxPduCfg'],
    });
    useArxmlStore.getState().openBswmdPicker({ parentPath, kind: 'container' });
    mountPicker();

    // Spy on the store action so we can assert call args.
    const addSpy = vi.spyOn(useArxmlStore.getState(), 'addContainer');
    const closeSpy = vi.spyOn(useArxmlStore.getState(), 'closeBswmdPicker');

    // Pick a row.
    fireEvent.click(screen.getByTestId('bspd-row-CanIfBufferCfg'));
    // Click Done.
    fireEvent.click(screen.getByTestId('bspd-done'));

    expect(addSpy).toHaveBeenCalledTimes(1);
    expect(addSpy).toHaveBeenCalledWith(parentPath, 'CanIfBufferCfg');
    expect(closeSpy).toHaveBeenCalledTimes(1);
  });

  // -----------------------------------------------------------------------
  // 6. Cancel closes the dialog without calling any action
  // -----------------------------------------------------------------------
  it('Cancel closes the dialog without calling the add action', () => {
    const parentPath = seedStore({
      moduleShortName: 'CanIf',
      parentContainerShortName: 'CanIfInitCfg',
      subContainerShortNames: ['CanIfBufferCfg'],
    });
    useArxmlStore.getState().openBswmdPicker({ parentPath, kind: 'container' });
    mountPicker();

    const addSpy = vi.spyOn(useArxmlStore.getState(), 'addContainer');

    // Click Cancel.
    fireEvent.click(screen.getByTestId('bspd-cancel'));

    expect(addSpy).not.toHaveBeenCalled();
    // bswmdPicker.open should now be false.
    expect(useArxmlStore.getState().bswmdPicker.open).toBe(false);
  });

  // -----------------------------------------------------------------------
  // 7. Search input filters the list (case-insensitive substring)
  // -----------------------------------------------------------------------
  it('search input filters the list (case-insensitive substring on shortName)', () => {
    const parentPath = seedStore({
      moduleShortName: 'CanIf',
      parentContainerShortName: 'CanIfInitCfg',
      subContainerShortNames: ['CanIfBufferCfg', 'CanIfRxPduCfg', 'CanIfTxPduCfg'],
    });
    useArxmlStore.getState().openBswmdPicker({ parentPath, kind: 'container' });
    mountPicker();

    const search = screen.getByTestId('bspd-search');
    // Type "rx" — should leave only CanIfRxPduCfg.
    fireEvent.change(search, { target: { value: 'rx' } });
    expect(screen.getByTestId('bspd-row-CanIfRxPduCfg')).toBeInTheDocument();
    expect(screen.queryByTestId('bspd-row-CanIfBufferCfg')).toBeNull();
    expect(screen.queryByTestId('bspd-row-CanIfTxPduCfg')).toBeNull();
    // Type "Rx" (uppercase R) — same hit, case-insensitive.
    fireEvent.change(search, { target: { value: 'Rx' } });
    expect(screen.getByTestId('bspd-row-CanIfRxPduCfg')).toBeInTheDocument();
    // Type something that doesn't match — empty result, no rows.
    fireEvent.change(search, { target: { value: 'nomatch-zzz' } });
    expect(screen.queryByTestId('bspd-row-CanIfBufferCfg')).toBeNull();
    expect(screen.queryByTestId('bspd-row-CanIfRxPduCfg')).toBeNull();
    expect(screen.queryByTestId('bspd-row-CanIfTxPduCfg')).toBeNull();
  });

  // -----------------------------------------------------------------------
  // 8. Disabled (at-max) row cannot be picked
  // -----------------------------------------------------------------------
  it('disabled (at-max) row cannot be picked', () => {
    const parentPath = seedStore({
      moduleShortName: 'CanIf',
      parentContainerShortName: 'CanIfInitCfg',
      subContainerShortNames: ['CanIfBufferCfg', 'CanIfRxPduCfg'],
      upperMultiplicityBySub: { CanIfRxPduCfg: 0 }, // 0 == at-max: no more can be added
    });
    useArxmlStore.getState().openBswmdPicker({ parentPath, kind: 'container' });
    mountPicker();

    // CanIfRxPduCfg is at-max (current=0, upper=0 → atMax=true).
    const rxRow = screen.getByTestId('bspd-row-CanIfRxPduCfg');
    expect(rxRow).toHaveAttribute('aria-disabled', 'true');
    // Clicking should not select.
    fireEvent.click(rxRow);
    expect(rxRow).not.toHaveAttribute('aria-selected', 'true');
  });

  // -----------------------------------------------------------------------
  // 9. Empty state when all options are at-max
  // -----------------------------------------------------------------------
  it('shows empty state when all options are at-max', () => {
    const parentPath = seedStore({
      moduleShortName: 'CanIf',
      parentContainerShortName: 'CanIfInitCfg',
      subContainerShortNames: ['CanIfBufferCfg', 'CanIfRxPduCfg'],
      upperMultiplicityBySub: { CanIfBufferCfg: 0, CanIfRxPduCfg: 0 },
    });
    useArxmlStore.getState().openBswmdPicker({ parentPath, kind: 'container' });
    mountPicker();

    // No enabled rows — all at-max so all are disabled.
    expect(screen.getByTestId('bspd-row-CanIfBufferCfg')).toHaveAttribute('aria-disabled', 'true');
    expect(screen.getByTestId('bspd-row-CanIfRxPduCfg')).toHaveAttribute('aria-disabled', 'true');
    // Done button is disabled when no enabled row is selected.
    expect(screen.getByTestId('bspd-done')).toBeDisabled();
  });

  // -----------------------------------------------------------------------
  // 10. Title changes when locale is switched
  // -----------------------------------------------------------------------
  it('title changes when locale is switched (zh-CN / en)', () => {
    const parentPath = seedStore({
      moduleShortName: 'CanIf',
      parentContainerShortName: 'CanIfInitCfg',
      subContainerShortNames: ['CanIfBufferCfg'],
    });
    useArxmlStore.getState().setLocale('zh-CN');
    useArxmlStore.getState().openBswmdPicker({ parentPath, kind: 'container' });
    mountPicker();

    // zh-CN: 添加子容器
    const titleZh = screen.getByTestId('bspd-title');
    expect(titleZh.textContent).toMatch(/添加/);

    // Switch to en; the component subscribes to locale, so the title
    // re-renders.
    act(() => {
      useArxmlStore.getState().setLocale('en');
    });
    const titleEn = screen.getByTestId('bspd-title');
    expect(titleEn.textContent).toMatch(/Add/);
  });

  // -----------------------------------------------------------------------
  // 11. Sprint 17c T9 — stale-seed invalidation
  //
  // The picker memoizes its `resolution` (source doc + allowed
  // elements) via `useMemo`. The memo's deps were
  // `[picker.open, picker.parentPath, picker.kind]` — they did NOT
  // include `documents` / `documentPaths`. The component itself
  // subscribes only to `bswmdPicker`, `locale`, and the four
  // action callbacks. So a store update that changes ONLY
  // `documents` (e.g. `addDocument`) did not trigger a re-render
  // and the memo's cached resolution stayed stale.
  //
  // The bug surfaces when a 2nd doc is loaded while the picker is
  // open. `addDocument` also makes the new doc the ACTIVE doc, so
  // the resolution's source shifts from the original doc to the
  // new doc. With the bug the resolution still uses the old
  // (cached) source — meaning the body keeps showing the old
  // allowed list. With the fix the body re-resolves against the
  // new active doc and the body updates.
  //
  // We assert the fix by loading a 2nd doc with a DIFFERENT module
  // shortName. The new active doc's path tree doesn't contain
  // the picker parent path → `locateParentElement` returns null
  // → the body shows a `path-not-found` error. With the bug the
  // body still shows the original row (cached resolution).
  // -----------------------------------------------------------------------
  it('re-resolves when a 2nd document is loaded while the picker is open (stale-seed fix)', () => {
    // Seed 1: doc with 1 module + 1 sub-container.
    const parentPath = seedStore({
      moduleShortName: 'CanIf',
      parentContainerShortName: 'CanIfInitCfg',
      subContainerShortNames: ['CanIfBufferCfg'],
    });
    useArxmlStore.getState().openBswmdPicker({ parentPath, kind: 'container' });

    render(<BswmdPickerRoot />);
    // Sanity: the initial resolution succeeded.
    expect(screen.getByTestId('bspd-row-CanIfBufferCfg')).toBeInTheDocument();

    // Load a 2nd doc with a DIFFERENT module. addDocument makes
    // it the active doc, so the resolution's source shifts. The
    // new active doc has no `CanIf` module → `locateParentElement`
    // returns null → the body shows the `path-not-found` error.
    act(() => {
      const doc2 = makeDoc('/tmp/Adc.arxml', 'Adc', 'AdcConfig');
      useArxmlStore.getState().addDocument(doc2, '/tmp/Adc.arxml');
    });

    const state = useArxmlStore.getState();
    expect(state.bswmdPicker.open).toBe(true);
    expect(state.documents.length).toBe(2);
    expect(state.activeDocumentPath).toBe('/tmp/Adc.arxml');

    // With the fix: the body re-resolved against the new active
    // doc, the resolution returned a `path-not-found` error, and
    // the body shows the error message.
    expect(screen.getByTestId('bspd-error')).toBeInTheDocument();
    // The original row is gone (the new resolution did not find
    // the CanIf parent in the Adc doc).
    expect(screen.queryByTestId('bspd-row-CanIfBufferCfg')).toBeNull();
  });
});

// ---------------------------------------------------------------------------
// Regression — definitionRef-driven picker resolution
//
// The legacy picker resolver rebuilt the BSWMD path from short-name
// segments. Paths with namespace wrappers such as
// `/AUTOSAR_R22/EcucDefs/Com/...` could therefore fail even though the
// selected ECUC container carried an exact, authoritative DEFINITION-REF.
// ---------------------------------------------------------------------------
describe('BswmdPickerDialog — definitionRef resolution', () => {
  it('resolves parameters by the selected container definitionRef', () => {
    const definitionRef = '/AUTOSAR_R22/EcucDefs/Com/ComConfig/ComIPdu';
    const parentPath = '/AUTOSAR_R22/EcucDefs/Com/ComConfig/Can_Uds_PhyReqRIn_Rx';

    const ipdu: ArxmlContainer = {
      kind: 'container',
      tagName: 'ECUC-CONTAINER-VALUE',
      shortName: 'Can_Uds_PhyReqRIn_Rx',
      params: {},
      children: [],
      definitionRef,
    };
    const comConfig: ArxmlContainer = {
      kind: 'container',
      tagName: 'ECUC-CONTAINER-VALUE',
      shortName: 'ComConfig',
      params: {},
      children: [ipdu],
      definitionRef: '/AUTOSAR_R22/EcucDefs/Com/ComConfig',
    };
    const comModule: ArxmlModule = {
      kind: 'module',
      tagName: 'ECUC-MODULE-CONFIGURATION-VALUES',
      shortName: 'Com',
      params: {},
      children: [comConfig],
      references: [],
    };
    const doc: ArxmlDocument = {
      path: '/tmp/Com_EcucValues.arxml',
      version: '4.6',
      packages: [
        {
          shortName: 'AUTOSAR_R22',
          elements: [],
          path: '/AUTOSAR_R22',
          packages: [
            {
              shortName: 'EcucDefs',
              path: '/AUTOSAR_R22/EcucDefs',
              elements: [comModule],
            },
          ],
        },
      ],
    };

    const comIpduDef: ContainerDef = {
      shortName: 'ComIPdu',
      path: definitionRef,
      lowerMultiplicity: 0,
      upperMultiplicity: 'infinite',
      subContainers: [],
      parameters: [
        {
          shortName: 'ComIPduDirection',
          path: `${definitionRef}/ComIPduDirection`,
          kind: 'enumeration',
          defaultValue: '',
          minValue: null,
          maxValue: null,
          minLength: null,
          maxLength: null,
          enumerationLiterals: ['RX', 'TX'],
        },
      ],
      references: [],
      choices: [],
    };
    const comConfigDef: ContainerDef = {
      shortName: 'ComConfig',
      path: '/AUTOSAR_R22/EcucDefs/Com/ComConfig',
      lowerMultiplicity: 1,
      upperMultiplicity: 1,
      subContainers: [comIpduDef],
      parameters: [],
      references: [],
      choices: [],
    };
    const comBswmd: BswmdDocument = {
      version: '4.6',
      modules: [
        {
          shortName: 'Com',
          path: '/AUTOSAR_R22/EcucDefs/Com',
          dialect: 'ecuc-module-def',
          moduleId: 1,
          containers: [comConfigDef],
          providedEntries: [],
          lowerMultiplicity: 0,
          upperMultiplicity: 1,
        },
      ],
      warnings: [],
    };

    useArxmlStore.getState().addDocument(doc, doc.path);
    useArxmlStore.setState({ bswmdSchemas: [comBswmd], bswmdPaths: ['/tmp/Com_bswmd.arxml'] });
    useArxmlStore.getState().openBswmdPicker({ parentPath, kind: 'parameter' });

    render(<BswmdPickerRoot />);
    expect(screen.queryByTestId('bspd-error')).toBeNull();
    expect(screen.getByTestId('bspd-row-ComIPduDirection')).toBeInTheDocument();
  });
});
