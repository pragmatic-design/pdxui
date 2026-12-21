// ── Pasted formatting written as styles ───────────────────────────
// What a source writes as an inline style or a class rule becomes the element the parser reads (#1846).
//
// The shared whitelist keeps only colours and alignment of a `style`, so a `font-weight` read after it
// was never there: Google Docs' bold (`<span style="font-weight:700">`), a Google Sheets cell's
// (`<td style="font-weight:bold">`) and Excel's, which is not even on the cell but in a class rule of the
// `<style>` the cleanup drops (`.xl65 { font-weight:700 }`), all pasted as plain text. These passes run
// on the parsed paste before the whitelist, and turn that formatting into `strong`, `em`, `u`, `s`,
// `sup` and `sub` around the text it covers.

/** Where a paste comes from: the source selects the passes only it needs. */
export type PasteSource = 'word' | 'excel' | 'google-docs' | 'google-sheets' | 'libreoffice' | 'web';

/** The formatting a style can carry and an element can say. */
type Format = 'bold' | 'italic' | 'underline' | 'strike' | 'superscript' | 'subscript';

const FORMAT_TAG: Record<Format, string> = {
  bold: 'strong', italic: 'em', underline: 'u', strike: 's', superscript: 'sup', subscript: 'sub',
};

/** The properties a class rule hands to the elements that carry the class: formatting and colour only. */
const INLINED_PROPERTIES = new Set([
  'font-weight', 'font-style', 'text-decoration', 'text-decoration-line', 'vertical-align', 'color', 'background-color',
]);

/** Recognise the source of a pasted document from the markers each writes. */
export function pasteSource(doc: Document): PasteSource {
  const root = doc.documentElement;
  // Excel and Word write their Office namespaces on <html>; Excel's is `x`, Word's `w`.
  if (root.hasAttribute('xmlns:x')) return 'excel';
  if (root.hasAttribute('xmlns:w')) return 'word';
  if (doc.querySelector('google-sheets-html-origin, [data-sheets-root]')) return 'google-sheets';
  if (doc.querySelector('[id^="docs-internal-guid-"]')) return 'google-docs';
  // ASSUMPTION: LibreOffice names itself in a generator meta, as its HTML export does; no clipboard
  // capture from it is in the fixtures yet.
  const generator = doc.querySelector('meta[name="generator" i]')?.getAttribute('content') ?? '';
  if (/libreoffice|openoffice/i.test(generator)) return 'libreoffice';
  // Word without its namespaces still writes its Mso classes and mso- styles.
  if (doc.querySelector('[class^="Mso"], [style*="mso-"]')) return 'word';
  return 'web';
}

/**
 * Excel puts a cell's formatting in class rules of the paste's `<style>`, which the cleanup drops as
 * not content: copy the formatting of each `.class` rule onto the elements carrying the class, before
 * their own style, which wins.
 */
export function inlineClassRules(doc: Document): void {
  const rules = new Map<string, string[]>();
  for (const style of Array.from(doc.querySelectorAll('style'))) {
    // CSS comments may sit between the rules.
    const text = (style.textContent ?? '').replace(/\/\*[\s\S]*?\*\//g, '');
    // Match: selector list { declarations } — no nesting in a paste's stylesheet.
    for (const [, selectors, body] of text.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
      const kept = declarations(body).filter(([name]) => INLINED_PROPERTIES.has(name)).map(([n, v]) => `${n}:${v}`);
      if (kept.length === 0) continue;
      for (const selector of selectors.split(',')) {
        // Only a bare class (`.xl65`): a type or descendant rule is the sheet's look, not a cell's choice.
        // Excel wraps the rules in `<!-- … -->` for old browsers: CSS reads those as tokens to ignore,
        // so one may stand before the first selector.
        const name = /^\s*(?:<!--|-->)?\s*\.([\w-]+)\s*$/.exec(selector)?.[1];
        if (name) rules.set(name, [...(rules.get(name) ?? []), ...kept]);
      }
    }
  }
  if (rules.size === 0) return;
  for (const el of Array.from(doc.body.querySelectorAll('[class]'))) {
    const from = el.getAttribute('class')!.split(/\s+/).flatMap((c) => rules.get(c) ?? []);
    if (from.length === 0) continue;
    const own = el.getAttribute('style');
    el.setAttribute('style', from.join(';') + (own ? ';' + own : ''));
  }
}

/**
 * Turn the formatting written as styles in `root`'s subtree into elements around the text it covers.
 * A `b` or `strong` whose weight is normal is not bold, and loses its tag; inside a heading, a weight
 * is the heading's look, not a mark. Word's `background:` with one colour is its highlight, which the
 * whitelist keeps only as `background-color`.
 */
export function stylesToElements(root: Element): void {
  walk(root, new Set(), false);
}

function walk(el: Element, inherited: ReadonlySet<Format>, inHeading: boolean): void {
  const heading = inHeading || /^h[1-6]$/i.test(el.tagName);
  const formats = new Set(inherited);
  const style = el.getAttribute('style');
  if (style !== null) applyStyle(el, style, formats, heading);

  for (const child of Array.from(el.childNodes)) {
    if (child.nodeType === Node.ELEMENT_NODE) walk(child as Element, formats, heading);
    else if (child.nodeType === Node.TEXT_NODE && formats.size > 0 && child.textContent!.trim() !== '') wrap(child, formats);
  }

  // A <b> or <strong> made not bold by its own style: a wrapper, not bold.
  const tag = el.tagName.toLowerCase();
  if ((tag === 'b' || tag === 'strong') && style !== null && hasNormalWeight(style)) {
    while (el.firstChild) el.before(el.firstChild);
    el.remove();
  }
}

/** Read `style`'s formatting into `formats` (a weight of 400 ends an inherited bold), and normalise its highlight. */
function applyStyle(el: Element, style: string, formats: Set<Format>, inHeading: boolean): void {
  let rewritten = false;
  const out: string[] = [];
  for (const [name, value] of declarations(style)) {
    const v = value.toLowerCase();
    if (name === 'font-weight') {
      const weight = v === 'bold' || v === 'bolder' ? 700 : v === 'normal' || v === 'lighter' ? 400 : parseInt(v, 10);
      if (weight >= 600 && !inHeading) formats.add('bold');
      else if (weight < 600) formats.delete('bold');
    } else if (name === 'font-style') {
      if (v === 'italic' || v.startsWith('oblique')) formats.add('italic');
      else if (v === 'normal') formats.delete('italic');
    } else if (name === 'text-decoration' || name === 'text-decoration-line') {
      if (v.includes('underline')) formats.add('underline');
      if (v.includes('line-through')) formats.add('strike');
      if (v === 'none') { formats.delete('underline'); formats.delete('strike'); }
    } else if (name === 'vertical-align') {
      if (v === 'super') formats.add('superscript');
      else if (v === 'sub') formats.add('subscript');
    } else if (name === 'background' && /^\S+$/.test(value)) {
      // One token, a colour (`background:yellow`): the highlight, said as the property the whitelist keeps.
      out.push(`background-color:${value}`);
      rewritten = true;
      continue;
    }
    out.push(`${name}:${value}`);
  }
  if (rewritten) el.setAttribute('style', out.join(';'));
}

/** Put `text` inside one element per format, outermost first. */
function wrap(text: ChildNode, formats: ReadonlySet<Format>): void {
  const doc = text.ownerDocument!;
  let outer: Element | null = null;
  let inner: Element | null = null;
  for (const format of formats) {
    const next = doc.createElement(FORMAT_TAG[format]);
    if (inner) inner.appendChild(next);
    else outer = next;
    inner = next;
  }
  text.replaceWith(outer!);
  inner!.appendChild(text);
}

/**
 * Whether `style` sets `font-weight` itself to normal. A regex over the string also matched Word's
 * `mso-bidi-font-weight:normal`, which Word writes on every bold: each pasted bold was dropped.
 */
export function hasNormalWeight(style: string): boolean {
  return declarations(style).some(([name, value]) => name === 'font-weight' && /^(normal|400|lighter)$/i.test(value));
}

/** A style's declarations as `[name, value]`, names lowercase. */
export function declarations(style: string): Array<[string, string]> {
  const out: Array<[string, string]> = [];
  for (const part of style.split(';')) {
    const colon = part.indexOf(':');
    if (colon < 0) continue;
    const name = part.slice(0, colon).trim().toLowerCase();
    const value = part.slice(colon + 1).trim();
    if (name && value) out.push([name, value]);
  }
  return out;
}
