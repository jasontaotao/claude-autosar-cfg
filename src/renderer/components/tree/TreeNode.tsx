// TreeNode: recursive ARIA treeitem with chevron + label + keyboard nav.
// Implements T9 keyboard accessibility:
//   ArrowRight → expand (or move to first child if already expanded)
//   ArrowLeft  → collapse (or move to parent if already collapsed)
//   ArrowDown  → focus next visible treeitem
//   ArrowUp    → focus previous visible treeitem
//   Enter / Space → select + toggle expand
//   Home / End → focus first / last visible treeitem
//   F2 → onRenameRequest(path), container rows only
//   Delete → onDeleteRequest(path), container rows only (module rows delete
//            through the BSWMD context menu; reference rows have their own
//            delete-reference action)
//   <single char> → first-letter jump (wrap-around; '?' stays with help)
// Visible nodes = the set of treeitems currently in the DOM (collapsed
// subtrees are not rendered, so a simple `querySelectorAll('[role=treeitem]')`
// at the tree root gives us the visible list — no separate bookkeeping).
//
// Sprint 17 P3 T3.2 — module-kind right-click re-route. When the
// node's `kind === 'module'`, the right-click is forwarded to the
// module-level ContextMenu via `openContextMenu` with
// `kind: 'bswmd'` and the BSWMD path that owns this module (looked
// up from `useArxmlStore` via the document's `sourceBswmdPath`).
// The host's `onContextMenu` is bypassed for module-kind nodes —
// see App.tsx `handleContextMenuAction` for the host-side routing.

import { useCallback, type KeyboardEvent, type MouseEvent, type ReactNode } from 'react';

import { findByPathMultiDoc } from '@core/arxml/path.js';
import { t } from '@shared/i18n/index.js';
import type { Locale } from '@shared/i18n/index.js';
import { basename } from '@shared/path';

import { useArxmlStore } from '../../store/useArxmlStore';
import {
  rowSelected,
  textMuted,
  textPrimary,
  textStrong,
  treeRowFocusRing,
} from '../../styles/classes.js';
import { openContextMenu } from '../ContextMenu';

import { KindIndicator } from './KindIndicator.js';

/** Discriminator for the visual kind indicator (replaces the previous
 *  text subtitle on element rows). Packages use the text "package" badge
 *  instead — they do not have a `kind` field. Sprint 17 P3 T3.2 adds
 *  `'bswmd'` so the Tree module-kind right-click can route through
 *  the same ContextMenu plumbing (the kind is recomputed in the host
 *  before forwarding to `openContextMenu`). */
type TreeKind = 'module' | 'container' | 'reference' | 'bswmd';

interface TreeNodeProps {
  label: string;
  /** Text badge shown after the label (used for packages: "package").
   *  Optional — element rows render a colored `kind` dot instead and omit
   *  the text badge. Sprint 9 #4.x dropped the literal kind text; this prop
   *  is now reserved for the package "package" badge. */
  subtitle?: string;
  /** Optional kind indicator — renders a localized type icon before the label. */
  kind?: TreeKind;
  /** Localized singular label for the optional kind icon. */
  kindLabel?: string;
  /** Localized schema/element details shown as the row tooltip. */
  tooltip?: string;
  path: string;
  depth: number;
  isLeaf: boolean;
  isExpanded: boolean;
  isSelected: boolean;
  onToggle: (path: string) => void;
  onSelect: (path: string) => void;
  // Sprint 15 / Phase 3.4 — right-click handler. The host (Tree, and
  // eventually App.tsx) wires this to the global ContextMenu.open() so
  // the user gets an Add/Delete menu on a node they right-click. The
  // handler receives the node's path and kind so the menu can pick
  // the right item set.
  // Sprint A X2 — added the 3rd `e: React.MouseEvent` arg so the
  // host can read clientX / clientY for menu positioning.
  readonly onContextMenu?: (path: string, kind: TreeKind, e: MouseEvent) => void;
  /** Task 12 — locale for the inline action button tooltips. */
  readonly locale: Locale;
  /** Task 11 — F2 on the focused row asks the host to open its rename flow. */
  readonly onRenameRequest?: (path: string) => void;
  /** Task 11 — Delete on the focused row asks the host to open its delete flow. */
  readonly onDeleteRequest?: (path: string) => void;
  children?: ReactNode;
}

export function TreeNode({
  label,
  subtitle,
  kind,
  kindLabel,
  tooltip,
  path,
  depth,
  isLeaf,
  isExpanded,
  isSelected,
  onToggle,
  onSelect,
  onContextMenu,
  locale,
  onRenameRequest,
  onDeleteRequest,
  children,
}: TreeNodeProps): JSX.Element {
  const handleToggle = useCallback((): void => {
    if (isLeaf) return;
    onToggle(path);
  }, [isLeaf, onToggle, path]);

  const handleClick = useCallback((): void => {
    // Label / row click selects but does NOT toggle. The chevron is
    // the sole click-driven way to expand / collapse — matches the
    // standard file-tree pattern (VSCode, Finder, Windows Explorer)
    // and avoids the trap where clicking a node to inspect it in
    // the right pane also collapses it. Keyboard Enter/Space still
    // toggles (see handleKeyDown) — that is the standard keyboard
    // pattern and is intentionally different from mouse click.
    onSelect(path);
  }, [onSelect, path]);

  // Task 12 — single source of truth for "open this row's menu". The
  // right-click handler, the Shift+F10 / ContextMenu keyboard entry,
  // and the inline hover buttons all funnel through here so the three
  // entry points can never drift apart.
  //
  // Sprint 15 / Phase 3.4 — right-click on a tree row opens the
  // mutation context menu. We always preventDefault so the browser's
  // native context menu does not also appear; the host's onContextMenu
  // decides whether to actually open a menu (it may no-op if the
  // kind/path is not supported).
  //
  // Sprint 17 P3 T3.2 — module-kind re-route. When the user opens the
  // menu on a `kind: 'module'` node whose parent document has
  // `sourceBswmdPath` set (i.e. it was generated by the
  // BSWMD-to-ECUC skeleton flow), we open the ContextMenu with
  // `kind: 'bswmd'` and the BSWMD file path. This bypasses the host's
  // `onContextMenu` callback for module-kind nodes — the host doesn't
  // need to know about BSWMD-to-ECUC provenance. Falls back to the
  // legacy host forwarding when the document has no `sourceBswmdPath`
  // (legacy ECUC, or module not generated from a BSWMD).
  //
  // Sprint A+ — also carry the module path so the menu can offer
  // "Delete ECUC module" alongside "Remove BSWMD". `path` is the
  // canonical post-fold module path (e.g. `/Adc/Adc` for the package
  // shortName == module shortName shape) — exactly the path
  // `findByPath` resolves.
  //
  // Bug fix (Sprint A+ T-fix): the BSWMD path must come from the
  // row's OWNING document, not the active doc. In a multi-doc session
  // (combined view, Adc + JWQ3399 loaded), opening the menu on the Adc
  // row while active=JWQ3399 used to leak JWQ3399's sourceBswmdPath.
  // Resolve the row's owning doc via `findByPathMultiDoc` against the
  // current tree path, then read its `sourceBswmdPath`. Falls back to
  // the legacy host forwarding when:
  //   - the path doesn't resolve (e.g. outside combined mode)
  //   - the owning doc has no `sourceBswmdPath` (legacy ECUC)
  const openRowContextMenu = useCallback(
    (e: MouseEvent): void => {
      e.preventDefault();
      e.stopPropagation();
      if (kind === 'module') {
        const state = useArxmlStore.getState();
        const owning = findByPathMultiDoc(state.documents, state.documentPaths, path);
        const owningDoc = owning?.doc ?? null;
        const bswmdPath = owningDoc?.sourceBswmdPath;
        if (bswmdPath !== undefined) {
          openContextMenu(
            {
              path: bswmdPath,
              kind: 'bswmd',
              shortName: basename(bswmdPath),
              modulePath: path,
            },
            e.clientX,
            e.clientY,
          );
          return;
        }
      }
      onContextMenu?.(path, kind ?? 'container', e);
    },
    [kind, onContextMenu, path],
  );

  // Task 12 — inline hover button handler. Buttons are pointer-only
  // affordances; they reuse the row's menu entry so the keyboard path
  // (Shift+F10) and the mouse path stay identical.
  const handleInlineMenuClick = useCallback(
    (event: MouseEvent<HTMLButtonElement>): void => {
      event.stopPropagation();
      onSelect(path);
      openRowContextMenu(menuEventFrom(event.currentTarget));
    },
    [onSelect, openRowContextMenu, path],
  );

  // Only container rows get the "add below" shortcut. Module rows are
  // managed entirely by the BSWMD menu (which has no "Add *" items), so
  // showing a create button there opened a purely destructive menu —
  // removed in Task 12 review round. The underlying menu stays the
  // single action surface — the + button only saves a right-click.
  const canCreate = kind === 'container';

  const handleKeyDown = useCallback(
    (e: KeyboardEvent<HTMLDivElement>): void => {
      // Task 11 fix (I-1) — only handle keys whose event actually
      // originated on THIS treeitem. CollectionHeader and
      // OptionalAddPlaceholder render inside this node's role="group",
      // and they contain focusable buttons. Without this guard a key
      // pressed on those buttons bubbles up and runs the handler with
      // the PARENT container's path — e.g. Delete on a collection row
      // would request deletion of the parent container. Buttons that
      // belong to this row (chevron / label) resolve to currentTarget
      // and still work.
      const origin = (e.target as HTMLElement).closest('[role="treeitem"]');
      if (origin !== e.currentTarget) return;
      const tree = e.currentTarget.closest('[role="tree"]') as HTMLElement | null;
      if (tree === null) return;
      const allItems = Array.from(tree.querySelectorAll<HTMLElement>('[role="treeitem"]'));
      const myIdx = allItems.indexOf(e.currentTarget);
      // Task 11 fix (I-2/I-3) — rows that can actually receive focus().
      // A `tabindex` attribute (including `-1`) makes focus() work, so
      // those are included; rows without any tabindex cannot be focused.
      // `aria-disabled="true"` rows (OptionalAddPlaceholder pseudo-rows)
      // are excluded so Home/End/typeahead never land on a placeholder.
      const focusable = allItems.filter(
        (el) => el.hasAttribute('tabindex') && el.getAttribute('aria-disabled') !== 'true',
      );

      switch (e.key) {
        case 'ArrowRight': {
          e.preventDefault();
          if (isLeaf) return;
          if (!isExpanded) {
            onToggle(path);
            return;
          }
          // Already expanded: move to first child if present.
          const child = allItems[myIdx + 1];
          if (child !== undefined) child.focus();
          return;
        }
        case 'ArrowLeft': {
          e.preventDefault();
          if (isExpanded && !isLeaf) {
            onToggle(path);
            return;
          }
          // Collapsed (or leaf): move focus to parent treeitem, if any.
          // Parent is the previous treeitem whose depth < ours; we walk back
          // until we find one. Since depth is rendered as inline padding, we
          // also carry it on the data-depth attribute on the row.
          const myDepth = Number(e.currentTarget.dataset.depth ?? '0');
          for (let i = myIdx - 1; i >= 0; i--) {
            const item = allItems[i];
            if (item === undefined) break;
            const d = Number(item.dataset.depth ?? '0');
            if (d < myDepth) {
              item.focus();
              return;
            }
          }
          return;
        }
        case 'ArrowDown': {
          e.preventDefault();
          const next = allItems[myIdx + 1];
          if (next !== undefined) next.focus();
          return;
        }
        case 'ArrowUp': {
          e.preventDefault();
          const prev = allItems[myIdx - 1];
          if (prev !== undefined) prev.focus();
          return;
        }
        case 'Enter':
        case ' ': {
          e.preventDefault();
          onSelect(path);
          if (!isLeaf) onToggle(path);
          return;
        }
        case 'Home': {
          // Task 11 — jump focus to the first visible focusable treeitem.
          e.preventDefault();
          const first = focusable[0];
          if (first !== undefined) first.focus();
          return;
        }
        case 'End': {
          // Task 11 — jump focus to the last visible focusable treeitem.
          e.preventDefault();
          const last = focusable[focusable.length - 1];
          if (last !== undefined) last.focus();
          return;
        }
        case 'F2': {
          // Task 12 review (R-22) — only container rows are renamable.
          // Module rows are managed through the BSWMD menu, package
          // rows have no mutation flow; firing the rename request there
          // opened a prompt that could only fail afterwards. No handler
          // → leave the event alone so we don't swallow F2 in hosts
          // that have not wired rename.
          if (onRenameRequest === undefined || kind !== 'container') return;
          e.preventDefault();
          onRenameRequest(path);
          return;
        }
        case 'Delete': {
          // Task 12 review (R-25) — temporarily restrict the shortcut
          // to container rows. Module rows are deleted through the
          // BSWMD menu (right-click → Delete ECUC module); the host's
          // `handleDeleteRequest` only routes `delete-container`, and
          // `removeContainer` rejects paths shorter than 3 segments,
          // so a module path (/pkg/module) always ended in a bogus
          // path-not-found error. Re-enable `module` here once the
          // host grows a `delete-module` route.
          if (onDeleteRequest === undefined || kind !== 'container') return;
          e.preventDefault();
          onDeleteRequest(path);
          return;
        }
        case 'F10': {
          // Task 12 — Shift+F10 is the keyboard twin of right-click.
          // Plain F10 belongs to host menu-bar accelerators, so leave
          // it untouched when Shift is not held.
          if (!e.shiftKey) return;
          e.preventDefault();
          openRowContextMenu(menuEventFrom(e.currentTarget));
          return;
        }
        case 'ContextMenu': {
          // Task 12 — the dedicated "menu" key (Windows keyboard).
          e.preventDefault();
          openRowContextMenu(menuEventFrom(e.currentTarget));
          return;
        }
        default: {
          // Task 11 — first-letter jump (typeahead). Only plain printable
          // characters count: no modifiers, exactly one char, and '?' is
          // reserved for help.showCheatSheet. Search forward from the
          // current node, then wrap to the beginning.
          if (e.ctrlKey || e.metaKey || e.altKey) return;
          if (e.key.length !== 1 || e.key === '?') return;
          const target = e.key.toLowerCase();
          // Task 11 fix (I-2/I-3) — only search focusable rows. Use the
          // focusable list's own index for wrap-around so the slice stays
          // aligned when non-focusable rows were filtered out.
          const myFocusableIdx = focusable.indexOf(e.currentTarget);
          if (myFocusableIdx === -1) return;
          const ordered = [
            ...focusable.slice(myFocusableIdx + 1),
            ...focusable.slice(0, myFocusableIdx + 1),
          ];
          const match = ordered.find((item) =>
            (item.getAttribute('aria-label') ?? '').toLowerCase().startsWith(target),
          );
          if (match !== undefined) {
            e.preventDefault();
            match.focus();
          }
          return;
        }
      }
    },
    [
      isExpanded,
      isLeaf,
      kind,
      onDeleteRequest,
      onRenameRequest,
      onSelect,
      onToggle,
      openRowContextMenu,
      path,
    ],
  );

  const chevronLabel = isLeaf ? label : `Toggle ${label}`;

  return (
    <div
      role="treeitem"
      aria-expanded={isLeaf ? undefined : isExpanded}
      aria-selected={isSelected}
      aria-label={label}
      tabIndex={0}
      data-depth={depth}
      data-path={path}
      data-testid={`treeitem-${path}`}
      onKeyDown={handleKeyDown}
      onContextMenu={openRowContextMenu}
      onClick={(e) => {
        // Stop the click from bubbling to ancestor treeitems — each
        // <div role="treeitem"> has its own handleClick, and without
        // this guard a click on a deep child would also fire
        // handleClick on every ancestor (toggling their expand state
        // and overwriting selectedPath with the outermost path).
        e.stopPropagation();
        handleClick();
      }}
      className={`group/treeitem flex cursor-pointer flex-col items-stretch rounded text-sm outline-none ${textPrimary}`}
      style={{ cursor: 'context-menu' }}
    >
      <div
        className={`tree-item-row group flex items-center gap-1 rounded border-l-[3px] px-1.5 py-[3px] transition-colors ${treeRowFocusRing} ${
          isSelected ? `${rowSelected} ${textStrong}` : 'border-transparent hover:bg-slate-200'
        }`}
        style={{ paddingLeft: `${depth * 16}px` }}
        data-row-for={path}
      >
        {!isLeaf && (
          <button
            type="button"
            aria-label={chevronLabel}
            onClick={(e) => {
              e.stopPropagation();
              handleToggle();
            }}
            className={`inline-flex h-4 w-4 shrink-0 cursor-pointer items-center justify-center rounded text-[9px] leading-none select-none transition-colors hover:bg-slate-200 hover:text-slate-900 ${textMuted}`}
            data-testid={`chevron-${path}`}
          >
            {isExpanded ? '▼' : '▶'}
          </button>
        )}
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            handleClick();
          }}
          className="min-w-0 cursor-pointer"
          data-testid={`label-${path}`}
          title={tooltip}
        >
          {kind !== undefined && (
            <span
              className="inline-flex flex-none items-center justify-center"
              data-testid={`kind-dot-${path}`}
            >
              <KindIndicator kind={kind} label={kindLabel ?? kind} />
            </span>
          )}
          <span>{label}</span>
          {subtitle && <span>{subtitle}</span>}
        </button>
        {/* Task 12 — 行内快捷入口：鼠标用户不必先右键。动作与右键菜单完全同源。
            Shift+F10 / ContextMenu 键已提供键盘入口，因此这里对读屏隐藏
            （aria-hidden + tabIndex=-1）是安全的。 */}
        <div
          className="ml-auto flex shrink-0 items-center gap-0.5 opacity-0 group-hover:opacity-100 focus-within:opacity-100"
          aria-hidden="true"
        >
          {canCreate && (
            <button
              type="button"
              tabIndex={-1}
              className="inline-flex h-6 w-6 cursor-pointer items-center justify-center rounded text-xs leading-none text-slate-500 hover:bg-slate-200"
              title={t(locale, 'tree.addBelow')}
              data-testid={`tree-add:${path}`}
              onClick={handleInlineMenuClick}
            >
              +
            </button>
          )}
          <button
            type="button"
            tabIndex={-1}
            className="inline-flex h-6 w-6 cursor-pointer items-center justify-center rounded text-xs leading-none text-slate-500 hover:bg-slate-200"
            title={t(locale, 'tree.moreActions')}
            data-testid={`tree-menu:${path}`}
            onClick={handleInlineMenuClick}
          >
            …
          </button>
        </div>
      </div>
      {isExpanded && (
        // role="group" holds the child treeitems as a vertical stack
        // *below* the current row (column flex parent). Without this
        // wrapper the children sit beside the label as flex items.
        <div role="group" className="tree-children block">
          {children}
        </div>
      )}
    </div>
  );
}

/**
 * Task 12 — synthesize the MouseEvent shape the host's ContextMenu
 * reads. Keyboard activation (Shift+F10 / ContextMenu key) and the
 * inline hover buttons have no native MouseEvent to forward, but the
 * host only needs `clientX` / `clientY` for positioning plus the
 * `preventDefault` / `stopPropagation` methods the shared row handler
 * calls. Coordinates come from the focused element so the menu opens
 * just below the row.
 */
function menuEventFrom(element: HTMLElement): MouseEvent {
  const rect = element.getBoundingClientRect();
  return {
    clientX: rect.left,
    clientY: rect.bottom,
    preventDefault: () => undefined,
    stopPropagation: () => undefined,
  } as unknown as MouseEvent;
}
