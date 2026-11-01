// BswmdChip — Sprint 13+ Stage 3.4.
//
// A single toggleable chip for the BSWMD multi-select row inside
// `NewProjectDialog`. The chip is a real `<button type="button">`
// so it is keyboard-focusable out of the box; it announces the
// toggle state via `aria-pressed` so screen readers can hear the
// on/off transition.
//
// Presentational only — owns no state. The parent (`BswmdChipRow`)
// owns the selected-set and decides what to do when the user
// toggles a chip. This keeps the chip trivially testable (just
// feed it a `label` + `selected` + `onToggle` and assert behavior)
// and lets the parent batch updates if it ever needs to.
//
// Why a button and not a checkbox? The visual is closer to a
// "material chip" than a checkbox, and the chip sits inside a
// dialog body next to template cards (also buttons). Using a
// button keeps the keyboard tab order consistent.

interface BswmdChipProps {
  readonly label: string;
  readonly selected: boolean;
  readonly onToggle: () => void;
}

export function BswmdChip({ label, selected, onToggle }: BswmdChipProps): JSX.Element {
  // 选中态只换边框色与底色的 tint（原 `.bswmd-chip--selected`）。
  const className = `cursor-pointer rounded-[14px] border px-3 py-1 text-xs text-slate-900 transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-500 ${
    selected ? 'border-blue-500 bg-blue-500/[0.12]' : 'border-slate-300 bg-white'
  }`;

  return (
    <button
      type="button"
      className={className}
      aria-pressed={selected}
      data-testid={`bswmd-chip-${label}`}
      onClick={onToggle}
    >
      {label}
    </button>
  );
}
