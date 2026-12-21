// A list's style (#1856): the marker a bullet list or a numbered list draws. In the model it is the
// CSS name, `listStyle`, and only when it is not the kind's default (disc, decimal), so a plain list's
// JSON is what it was. In HTML it is the `type` attribute, which every browser draws without a
// stylesheet: `<ul type="circle">`, `<ol type="a">`.

/** Each kind's styles, its default first. */
export const LIST_STYLES: Readonly<Record<string, readonly string[]>> = {
  bulletList: ['disc', 'circle', 'square'],
  orderedList: ['decimal', 'lower-alpha', 'upper-alpha', 'lower-roman', 'upper-roman'],
};

/** A style as the `type` attribute writes it. The defaults have none: they write nothing. */
const TYPE_OF: Readonly<Record<string, string>> = {
  circle: 'circle', square: 'square',
  'lower-alpha': 'a', 'upper-alpha': 'A', 'lower-roman': 'i', 'upper-roman': 'I',
};

/** `list-style-type` names that are another name for one of ours. */
const CSS_ALIAS: Readonly<Record<string, string>> = { 'lower-latin': 'lower-alpha', 'upper-latin': 'upper-alpha' };

/** `value` as a style of a list of `kind` that is not its default, or undefined. */
export function storedListStyle(kind: string, value: unknown): string | undefined {
  const styles = LIST_STYLES[kind];
  return styles && typeof value === 'string' && styles.indexOf(value) > 0 ? value : undefined;
}

/** The style of a list of `kind`: its stored one, or the kind's default. */
export function listStyleOf(kind: string, attrs: Readonly<Record<string, unknown>>): string {
  return storedListStyle(kind, attrs.listStyle) ?? LIST_STYLES[kind]?.[0] ?? '';
}

/** A list's style as the attribute the HTML writes, with its leading space; '' for the default. */
export function listTypeAttr(kind: string, attrs: Readonly<Record<string, unknown>>): string {
  const style = storedListStyle(kind, attrs.listStyle);
  return style ? ` type="${TYPE_OF[style]}"` : '';
}

/**
 * The style a `type` attribute names on a list of `kind`. A bullet list's names are matched without
 * case, as HTML does; a numbered list's letters are the case they draw (`a` and `A`).
 */
export function listStyleOfType(kind: string, type: string | null): string | undefined {
  if (!type) return undefined;
  const value = kind === 'bulletList' ? type.toLowerCase() : type;
  return storedListStyle(kind, Object.keys(TYPE_OF).find((style) => TYPE_OF[style] === value));
}

/** The `type` attribute that draws a CSS `list-style-type` on a list of `kind`, or undefined. */
export function listTypeOfCss(kind: string, css: string): string | undefined {
  const name = css.trim().toLowerCase();
  const style = storedListStyle(kind, CSS_ALIAS[name] ?? name);
  return style ? TYPE_OF[style] : undefined;
}

/** The `type` attribute of a style, for the HTML a paste is rewritten into. */
export function listTypeOfStyle(style: string): string | undefined {
  return TYPE_OF[style];
}
