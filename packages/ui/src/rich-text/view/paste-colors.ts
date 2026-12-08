// ── Pasted colours ────────────────────────────────────────────────
// Which colour on a pasted or loaded span is one someone chose (#1696). The toolbar's text and
// highlight colours are written as a style and read back from it; text pasted from another editor
// carries colours nobody chose, and those must not become marks.

/**
 * The colours pasted text carries whether or not anyone chose them: Google Docs writes `color:#000000`
 * and `background-color:transparent` on every run, Word `windowtext`. Keeping them would put a colour
 * on all of it. Black text and a white background are the page's own, not a choice.
 */
const UNCHOSEN: Record<'text' | 'background', ReadonlySet<string>> = {
  text: new Set(['black', '#000', '#000000', 'rgb(0, 0, 0)', 'windowtext']),
  background: new Set(['white', '#fff', '#ffffff', 'rgb(255, 255, 255)', 'window', 'rgba(0, 0, 0, 0)']),
};
const NO_COLOUR = new Set(['', 'transparent', 'inherit', 'initial', 'unset', 'revert', 'currentcolor', 'auto']);

/** A colour someone chose, or null for none, a keyword or the page's default. */
export function chosenColor(value: string, kind: 'text' | 'background'): string | null {
  const v = value.trim().toLowerCase();
  if (NO_COLOUR.has(v) || UNCHOSEN[kind].has(v)) return null;
  return value.trim();
}
