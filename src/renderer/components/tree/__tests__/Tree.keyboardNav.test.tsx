// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';

// Task 11 — tree keyboard navigation additions.
// Covers: Home / End, first-letter jump (excluding '?'), F2 (rename),
// Delete (delete), and automatic ancestor expansion on selection.
// The four legacy arrow-key tests live in Tree.test.tsx and must stay green.

import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { parseArxml } from '@core/arxml/parser.js';
import type { ArxmlDocument, ArxmlElement } from '@core/arxml/types.js';
import type { BswModuleDef, BswmdDocument, ContainerDef } from '@core/project/bswmd.js';
import type { Locale } from '@shared/i18n/index.js';

import { Tree } from '../Tree.js';
import type { ArxmlStoreApi } from '../Tree.js';

// Two top-level packages (EAS / Com), each with one module/container.
// Mirrors the fixture in Tree.test.tsx so the visible treeitem order is
// deterministic: [EAS, Com] while collapsed.
const XML = `<?xml version="1.0"?>
<AUTOSAR xmlns="http://autosar.org/schema/r4.6"><AR-PACKAGES>
  <AR-PACKAGE><SHORT-NAME>EAS</SHORT-NAME><ELEMENTS>
    <ECUC-MODULE-CONFIGURATION-VALUES><SHORT-NAME>EcuC</SHORT-NAME>
      <CONTAINERS>
        <ECUC-CONTAINER-VALUE><SHORT-NAME>EcuCGeneral</SHORT-NAME>
          <PARAMETER-VALUES>
            <ECUC-NUMERICAL-PARAM-VALUE>
              <DEFINITION-REF DEST="ECUC-INTEGER-PARAM-DEF">/EAS/EcuC/EcuCGeneral/ConfigConsistencyRequired</DEFINITION-REF>
              <VALUE>1</VALUE>
            </ECUC-NUMERICAL-PARAM-VALUE>
          </PARAMETER-VALUES>
        </ECUC-CONTAINER-VALUE>
      </CONTAINERS>
    </ECUC-MODULE-CONFIGURATION-VALUES>
  </ELEMENTS></AR-PACKAGE>
  <AR-PACKAGE><SHORT-NAME>Com</SHORT-NAME><ELEMENTS>
    <ECUC-MODULE-CONFIGURATION-VALUES><SHORT-NAME>Com</SHORT-NAME>
      <CONTAINERS>
        <ECUC-CONTAINER-VALUE><SHORT-NAME>ComConfig</SHORT-NAME>
          <PARAMETER-VALUES>
            <ECUC-NUMERICAL-PARAM-VALUE>
              <DEFINITION-REF DEST="ECUC-INTEGER-PARAM-DEF">/Com/Com/ComConfig/ComIPduCount</DEFINITION-REF>
              <VALUE>3</VALUE>
            </ECUC-NUMERICAL-PARAM-VALUE>
          </PARAMETER-VALUES>
        </ECUC-CONTAINER-VALUE>
      </CONTAINERS>
    </ECUC-MODULE-CONFIGURATION-VALUES>
  </ELEMENTS></AR-PACKAGE>
</AR-PACKAGES></AUTOSAR>`;

function makeDoc(): ArxmlDocument {
  const r = parseArxml(XML);
  if (!r.ok) throw new Error(`fixture parse failed: ${r.error}`);
  return r.value;
}

interface MockState {
  doc: ArxmlDocument | null;
  displayDoc: ArxmlDocument | null;
  filePath: string | null;
  selectedPath: string | null;
  dirtyPaths: ReadonlySet<string>;
  activeDocumentPath: string | null;
  setDoc: ReturnType<typeof vi.fn>;
  select: ReturnType<typeof vi.fn>;
  updateParam: ReturnType<typeof vi.fn>;
  markSaved: ReturnType<typeof vi.fn>;
  clear: ReturnType<typeof vi.fn>;
  locale: Locale;
  bswmdSchemas: readonly BswmdDocument[];
  addContainer?: ReturnType<typeof vi.fn>;
}

function makeStoreApi(initial: Partial<MockState> = {}): {
  api: ArxmlStoreApi;
  state: MockState;
} {
  const merged: MockState = {
    doc: null,
    displayDoc: null,
    filePath: null,
    selectedPath: null,
    dirtyPaths: new Set<string>(),
    activeDocumentPath: null,
    setDoc: vi.fn(),
    select: vi.fn(),
    updateParam: vi.fn(),
    markSaved: vi.fn(),
    clear: vi.fn(),
    locale: 'en',
    bswmdSchemas: [],
    ...initial,
  };
  if (merged.displayDoc === null) {
    merged.displayDoc = merged.doc;
  }
  const state = merged;
  const api: ArxmlStoreApi = {
    getState: () => state,
    subscribe: () => () => undefined,
  };
  return { api, state };
}

describe('Tree keyboard navigation — Home / End', () => {
  let doc: ArxmlDocument;

  beforeEach(() => {
    doc = makeDoc();
  });

  it('Home focuses the first visible treeitem', () => {
    const { api } = makeStoreApi({ doc });
    render(<Tree store={api} />);

    const tree = screen.getByRole('tree');
    const eas = within(tree).getByRole('treeitem', { name: /EAS/ });
    const com = within(tree).getByRole('treeitem', { name: /Com/ });

    com.focus();
    fireEvent.keyDown(com, { key: 'Home' });
    expect(eas).toHaveFocus();
  });

  it('End focuses the last visible treeitem', () => {
    const { api } = makeStoreApi({ doc });
    render(<Tree store={api} />);

    const tree = screen.getByRole('tree');
    const eas = within(tree).getByRole('treeitem', { name: /EAS/ });
    const com = within(tree).getByRole('treeitem', { name: /Com/ });

    eas.focus();
    fireEvent.keyDown(eas, { key: 'End' });
    expect(com).toHaveFocus();
  });
});

describe('Tree keyboard navigation — F2 / Delete', () => {
  let doc: ArxmlDocument;

  beforeEach(() => {
    doc = makeDoc();
  });

  it('F2 invokes onRenameRequest with the focused container path', () => {
    const onRenameRequest = vi.fn();
    const { api } = makeStoreApi({ doc });
    render(<Tree store={api} onRenameRequest={onRenameRequest} />);

    fireEvent.click(screen.getByTestId('chevron-/EAS'));
    fireEvent.click(screen.getByTestId('chevron-/EAS/EcuC'));
    const general = screen.getByTestId('treeitem-/EAS/EcuC/EcuCGeneral');
    general.focus();
    fireEvent.keyDown(general, { key: 'F2' });

    expect(onRenameRequest).toHaveBeenCalledWith('/EAS/EcuC/EcuCGeneral');
  });

  it('F2 on a package row does not request a rename', () => {
    const onRenameRequest = vi.fn();
    const { api } = makeStoreApi({ doc });
    render(<Tree store={api} onRenameRequest={onRenameRequest} />);

    const eas = screen.getByTestId('treeitem-/EAS');
    eas.focus();
    fireEvent.keyDown(eas, { key: 'F2' });

    expect(onRenameRequest).not.toHaveBeenCalled();
    expect(eas).toHaveFocus();
  });

  it('F2 on a module row does not request a rename', () => {
    const onRenameRequest = vi.fn();
    const { api } = makeStoreApi({ doc });
    render(<Tree store={api} onRenameRequest={onRenameRequest} />);

    fireEvent.click(screen.getByTestId('chevron-/EAS'));
    const moduleRow = screen.getByTestId('treeitem-/EAS/EcuC');
    moduleRow.focus();
    fireEvent.keyDown(moduleRow, { key: 'F2' });

    expect(onRenameRequest).not.toHaveBeenCalled();
    expect(moduleRow).toHaveFocus();
  });

  it('Delete invokes onDeleteRequest with the focused container path', () => {
    const onDeleteRequest = vi.fn();
    const { api } = makeStoreApi({ doc });
    render(<Tree store={api} onDeleteRequest={onDeleteRequest} />);

    fireEvent.click(screen.getByTestId('chevron-/EAS'));
    fireEvent.click(screen.getByTestId('chevron-/EAS/EcuC'));
    const general = screen.getByTestId('treeitem-/EAS/EcuC/EcuCGeneral');
    general.focus();
    fireEvent.keyDown(general, { key: 'Delete' });

    expect(onDeleteRequest).toHaveBeenCalledWith('/EAS/EcuC/EcuCGeneral');
  });

  it('Delete on a module row does not request a delete', () => {
    // Task 12 review (R-25) — module deletion goes through the BSWMD
    // menu; the Delete shortcut only routes container rows.
    const onDeleteRequest = vi.fn();
    const { api } = makeStoreApi({ doc });
    render(<Tree store={api} onDeleteRequest={onDeleteRequest} />);

    fireEvent.click(screen.getByTestId('chevron-/EAS'));
    const moduleRow = screen.getByTestId('treeitem-/EAS/EcuC');
    moduleRow.focus();
    fireEvent.keyDown(moduleRow, { key: 'Delete' });

    expect(onDeleteRequest).not.toHaveBeenCalled();
    expect(moduleRow).toHaveFocus();
  });

  it('Delete on a package row does not request a delete', () => {
    const onDeleteRequest = vi.fn();
    const { api } = makeStoreApi({ doc });
    render(<Tree store={api} onDeleteRequest={onDeleteRequest} />);

    const eas = screen.getByTestId('treeitem-/EAS');
    eas.focus();
    fireEvent.keyDown(eas, { key: 'Delete' });

    expect(onDeleteRequest).not.toHaveBeenCalled();
    expect(eas).toHaveFocus();
  });

  it('F2 / Delete are no-ops when the host did not wire the handlers', () => {
    const { api } = makeStoreApi({ doc });
    render(<Tree store={api} />);

    fireEvent.click(screen.getByTestId('chevron-/EAS'));
    fireEvent.click(screen.getByTestId('chevron-/EAS/EcuC'));
    const general = screen.getByTestId('treeitem-/EAS/EcuC/EcuCGeneral');
    general.focus();

    expect(() => fireEvent.keyDown(general, { key: 'F2' })).not.toThrow();
    expect(() => fireEvent.keyDown(general, { key: 'Delete' })).not.toThrow();
    expect(general).toHaveFocus();
  });
});

describe('Tree keyboard navigation — first-letter jump', () => {
  let doc: ArxmlDocument;

  beforeEach(() => {
    doc = makeDoc();
  });

  it('jumps forward to the next node whose label starts with the typed letter', () => {
    const { api } = makeStoreApi({ doc });
    render(<Tree store={api} />);

    const tree = screen.getByRole('tree');
    const eas = within(tree).getByRole('treeitem', { name: /EAS/ });
    const com = within(tree).getByRole('treeitem', { name: /Com/ });

    eas.focus();
    fireEvent.keyDown(eas, { key: 'c' });
    expect(com).toHaveFocus();
  });

  it('wraps around to the beginning when no match exists after the current node', () => {
    const { api } = makeStoreApi({ doc });
    render(<Tree store={api} />);

    const tree = screen.getByRole('tree');
    const eas = within(tree).getByRole('treeitem', { name: /EAS/ });
    const com = within(tree).getByRole('treeitem', { name: /Com/ });

    com.focus();
    fireEvent.keyDown(com, { key: 'e' });
    expect(eas).toHaveFocus();
  });

  it('does not hijack the "?" cheat-sheet shortcut', () => {
    const { api } = makeStoreApi({ doc });
    render(<Tree store={api} />);

    const tree = screen.getByRole('tree');
    const eas = within(tree).getByRole('treeitem', { name: /EAS/ });
    eas.focus();
    fireEvent.keyDown(eas, { key: '?' });
    expect(eas).toHaveFocus();
  });

  it('ignores single characters combined with a modifier key', () => {
    const { api } = makeStoreApi({ doc });
    render(<Tree store={api} />);

    const tree = screen.getByRole('tree');
    const eas = within(tree).getByRole('treeitem', { name: /EAS/ });
    eas.focus();
    fireEvent.keyDown(eas, { key: 'c', ctrlKey: true });
    expect(eas).toHaveFocus();
  });
});

// Store with a real subscription so a test can simulate `select()` from
// elsewhere in the app (search hit, validation jump, rename …).
function makeSubscribableStoreApi(initial: Partial<MockState> = {}): {
  api: ArxmlStoreApi;
  state: MockState;
  notify: () => void;
} {
  const { state } = makeStoreApi(initial);
  let listener: (() => void) | null = null;
  const api: ArxmlStoreApi = {
    getState: () => state,
    subscribe: (l) => {
      listener = l;
      return () => {
        listener = null;
      };
    },
  };
  const notify = (): void => {
    listener?.();
  };
  return { api, state, notify };
}

describe('Tree — selected node ancestors auto-expand', () => {
  it('expands every ancestor of the newly selected path', () => {
    const doc = makeDoc();
    const { api, state, notify } = makeSubscribableStoreApi({ doc });
    render(<Tree store={api} />);

    const tree = screen.getByRole('tree');
    // Tree starts collapsed (historic default).
    expect(within(tree).getByRole('treeitem', { name: /EAS/ })).toHaveAttribute(
      'aria-expanded',
      'false',
    );

    act(() => {
      state.selectedPath = '/EAS/EcuC/EcuCGeneral';
      notify();
    });

    // /EAS and /EAS/EcuC are ancestors of the selected deep node.
    expect(within(tree).getByRole('treeitem', { name: /EAS/ })).toHaveAttribute(
      'aria-expanded',
      'true',
    );
    expect(within(tree).getByRole('treeitem', { name: 'EcuC' })).toHaveAttribute(
      'aria-expanded',
      'true',
    );
    expect(within(tree).getByRole('treeitem', { name: /EcuCGeneral/ })).toBeInTheDocument();
    // The unrelated package stays collapsed.
    expect(within(tree).getByRole('treeitem', { name: /Com/ })).toHaveAttribute(
      'aria-expanded',
      'false',
    );
  });

  it('does not expand anything for a top-level selected path', () => {
    const doc = makeDoc();
    const { api, state, notify } = makeSubscribableStoreApi({ doc });
    render(<Tree store={api} />);

    const tree = screen.getByRole('tree');
    act(() => {
      state.selectedPath = '/Com';
      notify();
    });

    expect(within(tree).getByRole('treeitem', { name: /Com/ })).toHaveAttribute(
      'aria-expanded',
      'false',
    );
    expect(within(tree).getByRole('treeitem', { name: /EAS/ })).toHaveAttribute(
      'aria-expanded',
      'false',
    );
  });

  it('leaves the tree collapsed on mount even when a deep path is pre-selected', () => {
    // Regression guard: ancestor expansion applies to selection CHANGES,
    // not the initial render. Legacy tests (and the historic UX) assume a
    // freshly mounted tree only shows top-level packages.
    const doc = makeDoc();
    const { api } = makeStoreApi({ doc, selectedPath: '/EAS/EcuC/EcuCGeneral' });
    render(<Tree store={api} />);

    const tree = screen.getByRole('tree');
    expect(within(tree).getByRole('treeitem', { name: /EAS/ })).toHaveAttribute(
      'aria-expanded',
      'false',
    );
    expect(within(tree).queryByRole('treeitem', { name: 'EcuC' })).toBeNull();
  });
});

// ---------------------------------------------------------------------------
// Review fixes I-1 / I-2 / I-3
// ---------------------------------------------------------------------------
//
// I-1: CollectionHeader / OptionalAddPlaceholder render INSIDE the parent
//      TreeNode's role="group". Keys pressed on their internal buttons
//      bubble to the parent handler with the PARENT's path. The origin
//      guard must ignore them (and still honour the node's own buttons).
// I-2: Home / End / typeahead must only consider rows that can actually
//      receive focus() (rows carrying a tabindex attribute); pseudo-rows
//      without one are skipped.
// I-3: OptionalAddPlaceholder rows are `aria-disabled="true"` and must be
//      excluded from typeahead even when their accessible name matches.

const makeChildEl = (shortName: string, definitionRef?: string): ArxmlElement => ({
  kind: 'container',
  tagName: 'ECUC-CONTAINER-VALUE',
  shortName,
  ...(definitionRef === undefined ? {} : { definitionRef }),
  params: {},
  children: [],
});

/** EAS > JWQ3399 > JWQ3399ConfigSet with two `Cell` siblings (→ collection). */
function makeCollectionDoc(): ArxmlDocument {
  return {
    path: '/fake/JWQ3399.ecuc.arxml',
    version: '4.6',
    sourceBswmdPath: '/fake/JWQ3399.arxml',
    packages: [
      {
        shortName: 'EAS',
        path: '/EAS',
        elements: [
          {
            kind: 'module',
            tagName: 'ECUC-MODULE-CONFIGURATION-VALUES',
            shortName: 'JWQ3399',
            params: {},
            children: [
              {
                kind: 'container',
                tagName: 'ECUC-CONTAINER-VALUE',
                shortName: 'JWQ3399ConfigSet',
                params: {},
                children: [
                  makeChildEl('Cell_1', '/EAS/JWQ3399/JWQ3399ConfigSet/Cell'),
                  makeChildEl('Cell_2', '/EAS/JWQ3399/JWQ3399ConfigSet/Cell'),
                ],
              },
            ],
            references: [],
          },
        ],
      },
    ],
  };
}

function makeCollectionBswmd(): BswmdDocument {
  const cellDef: ContainerDef = {
    shortName: 'Cell',
    path: '/EAS/JWQ3399/JWQ3399ConfigSet/Cell',
    lowerMultiplicity: 0,
    upperMultiplicity: 'infinite',
    subContainers: [],
    parameters: [],
    references: [],
    choices: [],
  };
  const configSetDef: ContainerDef = {
    shortName: 'JWQ3399ConfigSet',
    path: '/EAS/JWQ3399/JWQ3399ConfigSet',
    lowerMultiplicity: 1,
    upperMultiplicity: 1,
    subContainers: [cellDef],
    parameters: [],
    references: [],
    choices: [],
  };
  const moduleDef: BswModuleDef = {
    shortName: 'JWQ3399',
    path: '/EAS/JWQ3399',
    dialect: 'ecuc-module-def',
    moduleId: null,
    containers: [configSetDef],
    providedEntries: [],
    lowerMultiplicity: 1,
    upperMultiplicity: 1,
  };
  return { version: '4.6', modules: [moduleDef], warnings: [] };
}

/** EAS > EcuC > EcuCGeneral (no children) + BSWMD missing optional child. */
function makeOptionalDoc(): ArxmlDocument {
  return {
    path: '/fake/EcuC.ecuc.arxml',
    version: '4.6',
    sourceBswmdPath: '/fake/EcuC.arxml',
    packages: [
      {
        shortName: 'EAS',
        path: '/EAS',
        elements: [
          {
            kind: 'module',
            tagName: 'ECUC-MODULE-CONFIGURATION-VALUES',
            shortName: 'EcuC',
            params: {},
            children: [
              {
                kind: 'container',
                tagName: 'ECUC-CONTAINER-VALUE',
                shortName: 'EcuCGeneral',
                params: {},
                children: [],
              },
            ],
            references: [],
          },
        ],
      },
    ],
  };
}

function makeOptionalBswmd(): BswmdDocument {
  const missingDef: ContainerDef = {
    shortName: 'MissingOptional',
    path: '/EAS/EcuC/EcuCGeneral/MissingOptional',
    lowerMultiplicity: 0,
    upperMultiplicity: 'infinite',
    subContainers: [],
    parameters: [],
    references: [],
    choices: [],
  };
  const generalDef: ContainerDef = {
    shortName: 'EcuCGeneral',
    path: '/EAS/EcuC/EcuCGeneral',
    lowerMultiplicity: 1,
    upperMultiplicity: 1,
    subContainers: [missingDef],
    parameters: [],
    references: [],
    choices: [],
  };
  const moduleDef: BswModuleDef = {
    shortName: 'EcuC',
    path: '/EAS/EcuC',
    dialect: 'ecuc-module-def',
    moduleId: null,
    containers: [generalDef],
    providedEntries: [],
    lowerMultiplicity: 1,
    upperMultiplicity: 1,
  };
  return { version: '4.6', modules: [moduleDef], warnings: [] };
}

describe('Tree keyboard navigation — event-origin guard (I-1)', () => {
  it('Delete on a collection row does not request deletion of the parent container', () => {
    const onDeleteRequest = vi.fn();
    const doc = makeCollectionDoc();
    const { api } = makeStoreApi({ doc, bswmdSchemas: [makeCollectionBswmd()] });
    render(<Tree store={api} onDeleteRequest={onDeleteRequest} />);

    fireEvent.click(screen.getByTestId('chevron-/EAS'));
    fireEvent.click(screen.getByTestId('chevron-/EAS/JWQ3399'));
    fireEvent.click(screen.getByTestId('chevron-/EAS/JWQ3399/JWQ3399ConfigSet'));

    const header = screen.getByTestId('treeitem-collection-Cell');
    const collectionLabel = within(header).getByTestId('collection-label-Cell');
    collectionLabel.focus();
    fireEvent.keyDown(collectionLabel, { key: 'Delete' });

    // Before the fix this bubbled to the parent TreeNode and requested
    // deletion of `/EAS/JWQ3399/JWQ3399ConfigSet`.
    expect(onDeleteRequest).not.toHaveBeenCalled();

    // Guard must NOT swallow keys from the node's own buttons.
    const ownLabel = screen.getByTestId('label-/EAS/JWQ3399/JWQ3399ConfigSet');
    fireEvent.keyDown(ownLabel, { key: 'Delete' });
    expect(onDeleteRequest).toHaveBeenCalledWith('/EAS/JWQ3399/JWQ3399ConfigSet');
  });
});

describe('Tree keyboard navigation — Home / End skip non-focusable rows (I-2)', () => {
  it('ignores treeitems without a tabindex attribute', () => {
    const doc = makeDoc();
    const { api } = makeStoreApi({ doc });
    render(<Tree store={api} />);

    const tree = screen.getByRole('tree');
    const eas = within(tree).getByRole('treeitem', { name: /EAS/ });
    const com = within(tree).getByRole('treeitem', { name: /Com/ });

    // Simulate rendered treeitem rows that cannot receive focus: no
    // tabindex attribute at all, so element.focus() is a no-op.
    const noFocusFirst = document.createElement('div');
    noFocusFirst.setAttribute('role', 'treeitem');
    noFocusFirst.setAttribute('aria-label', 'Aardvark');
    tree.insertBefore(noFocusFirst, tree.firstChild);

    const noFocusLast = document.createElement('div');
    noFocusLast.setAttribute('role', 'treeitem');
    noFocusLast.setAttribute('aria-label', 'Zebra');
    tree.appendChild(noFocusLast);

    eas.focus();
    fireEvent.keyDown(eas, { key: 'End' });
    // Would be `noFocusLast` (a focus no-op) without the filter.
    expect(com).toHaveFocus();

    com.focus();
    fireEvent.keyDown(com, { key: 'Home' });
    // Would be `noFocusFirst` (a focus no-op) without the filter.
    expect(eas).toHaveFocus();
  });
});

describe('Tree keyboard navigation — typeahead skips aria-disabled rows (I-3)', () => {
  it('does not land on an OptionalAddPlaceholder whose name starts with the typed letter', () => {
    const doc = makeOptionalDoc();
    const { api } = makeStoreApi({ doc, bswmdSchemas: [makeOptionalBswmd()] });
    render(<Tree store={api} />);

    fireEvent.click(screen.getByTestId('chevron-/EAS'));
    fireEvent.click(screen.getByTestId('chevron-/EAS/EcuC'));
    fireEvent.click(screen.getByTestId('chevron-/EAS/EcuC/EcuCGeneral'));

    const general = screen.getByTestId('treeitem-/EAS/EcuC/EcuCGeneral');
    const placeholder = screen.getByRole('treeitem', { name: /Add MissingOptional/ });
    // Accessible name starts with "A" ("Add MissingOptional").
    expect(placeholder).toHaveAttribute('aria-disabled', 'true');
    expect(placeholder.getAttribute('aria-label')?.toLowerCase().startsWith('a')).toBe(true);

    general.focus();
    fireEvent.keyDown(general, { key: 'a' });
    // Placeholder is aria-disabled → filtered out; no other row starts
    // with "a", so focus stays put.
    expect(placeholder).not.toHaveFocus();
    expect(general).toHaveFocus();
  });
});

// ---------------------------------------------------------------------------
// Task 12 — Shift+F10 / ContextMenu key + inline hover buttons
// ---------------------------------------------------------------------------
//
// The inline buttons are pointer-only affordances (`aria-hidden="true"`,
// `tabIndex={-1}`). Hiding them from assistive tech is only safe because
// the SAME menu is reachable from the keyboard via Shift+F10 / the
// ContextMenu key — pinned here BEFORE the buttons themselves.

describe('Tree keyboard navigation — Shift+F10 / ContextMenu key (Task 12)', () => {
  it('Shift+F10 opens the context menu for the focused row', () => {
    const onContextMenu = vi.fn();
    const doc = makeDoc();
    const { api } = makeStoreApi({ doc });
    render(<Tree store={api} onContextMenu={onContextMenu} />);

    const eas = screen.getByRole('treeitem', { name: /EAS/ });
    eas.focus();
    fireEvent.keyDown(eas, { key: 'F10', shiftKey: true });

    expect(onContextMenu).toHaveBeenCalledTimes(1);
    const [pathArg, kindArg, eventArg] = onContextMenu.mock.calls[0] ?? [];
    expect(pathArg).toBe('/EAS');
    // Package rows have no kind — the host receives the container fallback.
    expect(kindArg).toBe('container');
    // The host's ContextMenu reads clientX / clientY for positioning, so
    // the synthetic event must carry real viewport coordinates.
    expect(typeof (eventArg as MouseEvent | undefined)?.clientX).toBe('number');
    expect(typeof (eventArg as MouseEvent | undefined)?.clientY).toBe('number');
  });

  it('the ContextMenu key opens the same menu', () => {
    const onContextMenu = vi.fn();
    const doc = makeDoc();
    const { api } = makeStoreApi({ doc });
    render(<Tree store={api} onContextMenu={onContextMenu} />);

    const com = screen.getByRole('treeitem', { name: /Com/ });
    com.focus();
    fireEvent.keyDown(com, { key: 'ContextMenu' });

    expect(onContextMenu).toHaveBeenCalledTimes(1);
    expect(onContextMenu.mock.calls[0]?.[0]).toBe('/Com');
  });

  it('plain F10 is left alone so global shortcuts still see it', () => {
    const onContextMenu = vi.fn();
    const doc = makeDoc();
    const { api } = makeStoreApi({ doc });
    render(<Tree store={api} onContextMenu={onContextMenu} />);

    const eas = screen.getByRole('treeitem', { name: /EAS/ });
    eas.focus();
    fireEvent.keyDown(eas, { key: 'F10' });

    expect(onContextMenu).not.toHaveBeenCalled();
  });
});

describe('Tree — inline hover buttons (Task 12)', () => {
  it('renders container rows with aria-hidden, non-tabbable action buttons', () => {
    const doc = makeDoc();
    const { api } = makeStoreApi({ doc });
    render(<Tree store={api} />);

    // EAS is a package (no kind) → only the "more" button.
    expect(screen.queryByTestId('tree-add:/EAS')).toBeNull();
    expect(screen.getByTestId('tree-menu:/EAS').closest('[aria-hidden="true"]')).not.toBeNull();

    fireEvent.click(screen.getByTestId('chevron-/EAS'));

    // EcuC is a module → managed by the BSWMD menu, so no create
    // shortcut (its menu has no "Add *" items).
    expect(screen.queryByTestId('tree-add:/EAS/EcuC')).toBeNull();
    expect(screen.getByTestId('tree-menu:/EAS/EcuC')).toBeInTheDocument();

    fireEvent.click(screen.getByTestId('chevron-/EAS/EcuC'));

    // EcuCGeneral is a container → both the add shortcut and the more-menu button.
    const addBtn = screen.getByTestId('tree-add:/EAS/EcuC/EcuCGeneral');
    const menuBtn = screen.getByTestId('tree-menu:/EAS/EcuC/EcuCGeneral');
    expect(addBtn.closest('[aria-hidden="true"]')).not.toBeNull();
    expect(menuBtn.closest('[aria-hidden="true"]')).not.toBeNull();
    expect(addBtn).toHaveAttribute('tabindex', '-1');
    expect(menuBtn).toHaveAttribute('tabindex', '-1');
    // 24px hit target (SC 2.5.8) — Tailwind h-6 w-6, glyph centered.
    expect(addBtn.className).toContain('h-6');
    expect(addBtn.className).toContain('w-6');
    expect(addBtn.className).toContain('inline-flex');
    expect(addBtn.className).toContain('items-center');
    expect(addBtn.className).toContain('justify-center');
  });

  it('clicking the inline menu button opens the row context menu at the button position', () => {
    const onContextMenu = vi.fn();
    const doc = makeDoc();
    const { api, state } = makeStoreApi({ doc });
    render(<Tree store={api} onContextMenu={onContextMenu} />);

    fireEvent.click(screen.getByTestId('chevron-/EAS'));
    fireEvent.click(screen.getByTestId('tree-menu:/EAS/EcuC'));

    // Clicking the affordance selects the row (same as label click) …
    expect(state.select).toHaveBeenCalledWith('/EAS/EcuC');
    // … and opens the SAME menu the right-click path opens.
    expect(onContextMenu).toHaveBeenCalledTimes(1);
    expect(onContextMenu.mock.calls[0]?.[0]).toBe('/EAS/EcuC');
    expect(onContextMenu.mock.calls[0]?.[1]).toBe('module');
    expect(typeof (onContextMenu.mock.calls[0]?.[2] as MouseEvent | undefined)?.clientX).toBe(
      'number',
    );
  });
});
