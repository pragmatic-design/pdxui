// ── What a source leaves around a paste ───────────────────────────
// The seams and the legacy tags a source adds to what was copied, taken off the parsed paste (#1848):
// Safari's interchange newline and Google Docs' closing `<br>`, the empty paragraphs Word writes as
// `<p><o:p>&nbsp;</o:p></p>`, `<font>` and `<center>`, which the whitelist would unwrap with their
// colour and their alignment.

/** Elements that sit on their own line: whitespace beside them is the source's layout. */
export const BLOCK_TAGS: ReadonlySet<string> = new Set([
  'p', 'div', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'blockquote', 'pre', 'ul', 'ol', 'li', 'hr',
  'table', 'thead', 'tbody', 'tfoot', 'tr', 'td', 'th', 'figure', 'figcaption', 'section', 'article',
  'header', 'footer', 'aside', 'nav', 'main', 'dl', 'dt', 'dd', 'address', 'details', 'summary',
]);

/** Wrappers a paste's edge is looked for inside: they hold blocks, they are not one. */
const EDGE_WRAPPERS = new Set(['div', 'section', 'article', 'main']);

/** Text with no ASCII whitespace in it: a non-breaking space is content, and counts. */
const NOT_ASCII_SPACE = /[^ \t\n\r\f]/;

/** Take the leftovers off `root`, a cleaned paste. */
export function dropLeftovers(root: HTMLElement): void {
  for (const br of Array.from(root.querySelectorAll('br'))) {
    if (br.classList.contains('Apple-interchange-newline') || isSeam(br)) br.remove();
  }
  for (const p of Array.from(root.querySelectorAll('p'))) {
    if (!p.isConnected || !isEmptyParagraph(p)) continue;
    // A run of empty paragraphs is one blank line: the first of the run stays, emptied of the
    // `&nbsp;` a source writes to keep it from collapsing.
    if (isEmptyParagraph(siblingElement(p, false))) p.remove();
    else p.replaceChildren();
  }
  trimEdge(root, true);
  trimEdge(root, false);
}

/** `<font color>` is a coloured span; `<center>` a centred paragraph, or centres the blocks it holds. */
export function legacyTags(root: HTMLElement): void {
  for (const font of Array.from(root.querySelectorAll('font'))) {
    const span = font.ownerDocument.createElement('span');
    const color = font.getAttribute('color');
    if (color) span.style.color = color;
    span.append(...Array.from(font.childNodes));
    font.replaceWith(span);
  }
  for (const center of Array.from(root.querySelectorAll('center'))) {
    const blocks = Array.from(center.children).filter((c) => BLOCK_TAGS.has(c.tagName.toLowerCase()));
    if (blocks.length === 0) {
      const p = center.ownerDocument.createElement('p');
      p.style.textAlign = 'center';
      p.append(...Array.from(center.childNodes));
      center.replaceWith(p);
      continue;
    }
    for (const block of blocks as HTMLElement[]) {
      if (!block.style.textAlign) block.style.textAlign = 'center';
    }
    center.replaceWith(...Array.from(center.childNodes));
  }
}

/** A `<br>` between two blocks, or after the last of them: where blocks already break the line. */
function isSeam(br: Element): boolean {
  const before = siblingElement(br, false);
  const after = siblingElement(br, true);
  const isBlock = (el: Element | null) => el !== null && BLOCK_TAGS.has(el.tagName.toLowerCase());
  if (hasTextBeside(br, false) || hasTextBeside(br, true)) return false;
  return isBlock(before) && (after === null || isBlock(after));
}

/** A paragraph with no text but whitespace or `&nbsp;`, and nothing else in it a paragraph shows. */
function isEmptyParagraph(el: Element | null): boolean {
  if (!el || el.tagName.toLowerCase() !== 'p') return false;
  if ((el.textContent ?? '').replace(/\u00a0/g, ' ').trim()) return false;
  return !el.querySelector('img, br, hr, input, svg');
}

/** Drop the empty paragraphs and the breaks at one edge of the paste, inside the wrappers it is in. */
function trimEdge(root: Element, first: boolean): void {
  for (;;) {
    let edge = edgeElement(root, first);
    while (edge && EDGE_WRAPPERS.has(edge.tagName.toLowerCase())) edge = edgeElement(edge, first);
    if (!edge || !(isEmptyParagraph(edge) || edge.tagName.toLowerCase() === 'br')) return;
    edge.remove();
  }
}

/** The first or last element of `parent`, when no text comes before or after it. */
function edgeElement(parent: Element, first: boolean): Element | null {
  const nodes = Array.from(parent.childNodes);
  if (!first) nodes.reverse();
  for (const node of nodes) {
    if (node.nodeType === Node.ELEMENT_NODE) return node as Element;
    if (node.nodeType === Node.TEXT_NODE && NOT_ASCII_SPACE.test(node.textContent ?? '')) return null;
  }
  return null;
}

/** The nearest sibling element in one direction, skipping text and comments. */
export function siblingElement(node: Node, next: boolean): Element | null {
  let s = next ? node.nextSibling : node.previousSibling;
  while (s && s.nodeType !== Node.ELEMENT_NODE) s = next ? s.nextSibling : s.previousSibling;
  return s as Element | null;
}

/** Whether text other than ASCII whitespace sits between `node` and its nearest sibling element. */
function hasTextBeside(node: Node, next: boolean): boolean {
  for (let s = next ? node.nextSibling : node.previousSibling; s && s.nodeType !== Node.ELEMENT_NODE; s = next ? s.nextSibling : s.previousSibling) {
    if (s.nodeType === Node.TEXT_NODE && NOT_ASCII_SPACE.test(s.textContent ?? '')) return true;
  }
  return false;
}
