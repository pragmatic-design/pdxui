// ── Pasted sizes and families ─────────────────────────────────────
// A paste's font sizes and families mapped to the editor's closed lists (#1863), before the whitelist
// drops every `font-size` and `font-family` of a style.
//
// A size is read against the paste's own normal, the size most of its text is in: a document in 11pt
// with a phrase at 14pt has that phrase large, whatever the pixels. At 1.2× that size or more it is
// `large`, at 0.85× or less `small`, and anything between is the content's size. A family is kept only
// when it is a monospace one, as `mono`; `heading` is never inferred. A heading's size is the heading's
// look, and a subscript's or superscript's the script's (Google Docs writes `font-size:0.6em` on each):
// neither is a mark, nor counts toward the normal.


import { declarations } from './paste-clean.js';

/** At or above this ratio to the paste's normal size, text is large; at or below the second, small. */
const LARGE_RATIO = 1.2;
const SMALL_RATIO = 0.85;
/** A size with no unit of its own, and text with none at all: CSS's `medium`. */
const MEDIUM_PX = 16;
/** CSS's absolute size keywords, in pixels. */
const KEYWORD_PX: Readonly<Record<string, number>> = {
  'xx-small': 9, 'x-small': 10, small: 13, medium: 16, large: 18, 'x-large': 24, 'xx-large': 32, 'xxx-large': 48,
};
/** A family list naming a monospace font. */
const MONOSPACE = /(^|[\s,"'])(monospace|courier|consolas|menlo|monaco)\b|mono\b/i;

/** A text and how it is drawn; `sized` is false where its size is not text's own (a heading, a script). */
interface Run { readonly text: Text; readonly px: number; readonly mono: boolean; readonly sized: boolean }

/** Map the sizes and families in `root`'s subtree to `data-pdx-size` and `data-pdx-font` around their text. */
export function fontsToMarks(root: Element): void {
  const runs: Run[] = [];
  collect(root, MEDIUM_PX, false, true, runs);
  const normal = normalSize(runs.filter((r) => r.sized));
  for (const run of runs) {
    const ratio = run.px / normal;
    const size = !run.sized ? undefined : ratio >= LARGE_RATIO ? 'large' : ratio <= SMALL_RATIO ? 'small' : undefined;
    if (!size && !run.mono) continue;
    const span = run.text.ownerDocument.createElement('span');
    if (size) span.setAttribute('data-pdx-size', size);
    if (run.mono) span.setAttribute('data-pdx-font', 'mono');
    run.text.replaceWith(span);
    span.appendChild(run.text);
  }
}

/** The text of `el`'s subtree, with the size and family it is drawn in. */
function collect(el: Element, inheritedPx: number, inheritedMono: boolean, inheritedSized: boolean, runs: Run[]): void {
  const tag = el.tagName.toLowerCase();
  let sized = inheritedSized && !/^(h[1-6]|sub|sup)$/.test(tag);
  let px = inheritedPx;
  let mono = inheritedMono;
  const face = tag === 'font' ? el.getAttribute('face') : null;
  if (face !== null) mono = MONOSPACE.test(face);
  for (const [name, value] of declarations(el.getAttribute('style') ?? '')) {
    if (name === 'font-size') px = sizeInPx(value, px) ?? px;
    else if (name === 'font-family') mono = MONOSPACE.test(value);
    else if (name === 'vertical-align' && /^(sub|super)$/i.test(value)) sized = false;
  }
  for (const child of Array.from(el.childNodes)) {
    if (child.nodeType === Node.ELEMENT_NODE) collect(child as Element, px, mono, sized, runs);
    else if (child.nodeType === Node.TEXT_NODE && child.textContent!.trim() !== '') runs.push({ text: child as Text, px, mono, sized });
  }
}

/** The size most of the text is in, by its length. */
function normalSize(runs: readonly Run[]): number {
  const weight = new Map<number, number>();
  for (const run of runs) weight.set(run.px, (weight.get(run.px) ?? 0) + run.text.textContent!.trim().length);
  let normal = MEDIUM_PX;
  let most = 0;
  for (const [px, w] of weight) if (w > most) { most = w; normal = px; }
  return normal;
}

/** A CSS `font-size` in pixels, relative ones against `parentPx`; undefined for one that is not read. */
function sizeInPx(value: string, parentPx: number): number | undefined {
  const v = value.trim().toLowerCase();
  if (v in KEYWORD_PX) return KEYWORD_PX[v];
  if (v === 'smaller') return parentPx / 1.2;
  if (v === 'larger') return parentPx * 1.2;
  const match = /^(\d*\.?\d+)(px|pt|em|rem|%)$/.exec(v);
  if (!match) return undefined;
  const n = parseFloat(match[1]);
  switch (match[2]) {
    case 'px': return n;
    case 'pt': return n * 4 / 3;
    case 'em': return n * parentPx;
    case 'rem': return n * MEDIUM_PX;
    default: return n / 100 * parentPx;
  }
}
