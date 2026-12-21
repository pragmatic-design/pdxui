// ── Font format ───────────────────────────────────────────────────
// Text's size and family and a block's line height (#1863): a closed list each, tied to the theme's
// tokens, never a free CSS value. A value names which token draws it; the theme decides what it is.
// The one place that knows the lists: the HTML, the parser, the view and the commands all read them.

/** A text size beside the content's own: `--pdx-text-sm` and `--pdx-text-lg`. None is the content's size. */
export const FONT_SIZES = ['small', 'large'] as const;
export type FontSize = (typeof FONT_SIZES)[number];

/** A family beside the content's `--pdx-font-sans`: `--pdx-font-heading` and `--pdx-font-mono`. */
export const FONT_FAMILIES = ['heading', 'mono'] as const;
export type FontFamily = (typeof FONT_FAMILIES)[number];

/** A paragraph's or heading's line height: the `--pdx-rt-leading-*` tokens. None is the content's own. */
export const LINE_HEIGHTS = ['tight', 'normal', 'loose'] as const;
export type LineHeight = (typeof LINE_HEIGHTS)[number];

const oneOf = <T extends string>(list: readonly T[], value: unknown): T | undefined =>
  (list as readonly unknown[]).includes(value) ? value as T : undefined;

/** A size from the list, or undefined for anything else. */
export const storedFontSize = (value: unknown): FontSize | undefined => oneOf(FONT_SIZES, value);
/** A family from the list, or undefined for anything else. */
export const storedFontFamily = (value: unknown): FontFamily | undefined => oneOf(FONT_FAMILIES, value);
/** A line height from the list, or undefined for anything else. */
export const storedLineHeight = (value: unknown): LineHeight | undefined => oneOf(LINE_HEIGHTS, value);
