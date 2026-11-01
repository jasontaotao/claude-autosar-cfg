// CollectionHeader.tsx — synthetic Tree row representing a group of
// same-shortName siblings.
//
// Renders above real <TreeNode> siblings when ≥2 share the same base
// shortName. See:
//   docs/superpowers/specs/2026-07-13-multi-instance-tree-ui-design.md

import { t } from '@shared/i18n/index.js';

import { useArxmlStore } from '../../store/useArxmlStore.js';
import {
  rowSelectedSurface,
  textMuted,
  textPrimary,
  textStrong,
  treeSelfFocusRing,
} from '../../styles/classes.js';

import { KindIndicator } from './KindIndicator.js';

export interface CollectionHeaderProps {
  /** Base shortName (without trailing `_<digits>`). */
  readonly shortName: string;
  /** Number of real siblings in this collection. */
  readonly count: number;
  /** BSWMD upper bound. `'infinite'` for `0..*`. */
  readonly upperMultiplicity: number | 'infinite';
  /** Whether the collection is currently expanded. */
  readonly isExpanded: boolean;
  /** Toggle expanded/collapsed. */
  readonly onToggle: () => void;
  /** Add a new sibling to this collection (calls store.addContainer). */
  readonly onAdd: () => void;
  /**
   * Select the collection itself (drives the right-pane collection table
   * view). Wired by Tree to `store.select(collectionKey)`; the chevron and
   * `+1` buttons stop propagation so they never trigger this.
   */
  readonly onSelect: () => void;
  /** Whether the collection's own key is the store's selectedPath. */
  readonly isSelected: boolean;
  /** Tree depth for indentation. */
  readonly depth: number;
}

export function CollectionHeader(props: CollectionHeaderProps): JSX.Element {
  const {
    shortName,
    count,
    upperMultiplicity,
    isExpanded,
    onToggle,
    onAdd,
    onSelect,
    isSelected,
    depth,
  } = props;
  const atMax = upperMultiplicity !== 'infinite' && count >= upperMultiplicity;
  const testKey = shortName;
  // Phase P1 T4 — locale-aware affordance strings. The 4 keys are
  // declared in `EditorMessages` (src/shared/i18n/editor.ts) and
  // localised in src/shared/i18n.{en,zh-CN}/editor.ts.
  const locale = useArxmlStore((s) => s.locale);
  const expandLabel = t(locale, 'tree.expandCollection');
  const collapseLabel = t(locale, 'tree.collapseCollection');
  const addLabel = t(locale, 'tree.collectionAdd');
  const atMaxLabel = t(locale, 'tree.collectionAtMax');

  return (
    <div
      role="treeitem"
      aria-expanded={isExpanded}
      aria-selected={isSelected}
      tabIndex={-1}
      data-kind="collection"
      data-testid={`treeitem-collection-${testKey}`}
      className={`flex cursor-pointer flex-row flex-nowrap items-center gap-[0.5em] rounded border-l-2 text-sm outline-none ${treeSelfFocusRing} ${
        isSelected
          ? `${rowSelectedSurface} ${textStrong}`
          : `border-sky-400 bg-white/10 ${textPrimary}`
      }`}
      /* Padding-left must use the same `depth * 16px` formula as TreeNode
         (TreeNode.tsx:239) so a collection header at depth=1 visually
         aligns with sibling TreeNodes at the same depth. The previous
         `depth * 1.25rem` (= 20px at depth=1) caused a 4px right-shift
         that the user noticed in screenshot #9. */
      style={{ paddingLeft: `${depth * 16}px` }}
    >
      <button
        type="button"
        className={`inline-flex h-4 w-4 shrink-0 cursor-pointer items-center justify-center rounded text-[9px] leading-none select-none transition-colors hover:bg-slate-200 hover:text-slate-900 ${textMuted}`}
        data-testid={`chevron-collection-${testKey}`}
        /* stopPropagation: without it the click bubbles to the ancestor
           TreeNode's row onClick and selects the PARENT container —
           pre-existing leak that also affected the +1 button. */
        onClick={(e) => {
          e.stopPropagation();
          onToggle();
        }}
        aria-label={isExpanded ? collapseLabel : expandLabel}
      >
        {isExpanded ? '▼' : '▶'}
      </button>
      <span className="inline-flex flex-none items-center justify-center">
        <KindIndicator kind="collection" label={t(locale, 'tree.kind.collection')} />
      </span>
      {/* Label = select affordance (opens the collection table view in the
          right pane). A real <button> so it's keyboard-focusable; the
          chevron / +1 buttons stop propagation and never fire onSelect. */}
      <button
        type="button"
        className="flex min-w-0 flex-auto cursor-pointer items-center gap-[0.4em] rounded text-left hover:bg-slate-200"
        data-testid={`collection-label-${testKey}`}
        onClick={(e) => {
          e.stopPropagation();
          onSelect();
        }}
      >
        <span>{shortName}</span>
        <span
          className="ml-[0.5em] rounded bg-blue-50 px-[0.4em] text-[0.85em] font-semibold text-sky-400"
          data-testid={`count-collection-${testKey}`}
        >
          ×{count}
        </span>
      </button>
      <button
        type="button"
        className="ml-auto shrink-0 cursor-pointer rounded bg-sky-400 px-[0.6em] text-[0.85em] text-slate-100 disabled:cursor-not-allowed disabled:bg-slate-600"
        data-testid={`add-collection-${testKey}`}
        onClick={(e) => {
          e.stopPropagation();
          onAdd();
        }}
        disabled={atMax}
        aria-label={atMax ? atMaxLabel : addLabel}
        title={atMax ? atMaxLabel : addLabel}
      >
        + 1
      </button>
    </div>
  );
}
