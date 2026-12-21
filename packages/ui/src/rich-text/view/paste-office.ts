/**
 * Lists in a paste (#1847).
 *
 * Word writes no list markup: every item is a paragraph marked `mso-list:lN levelM lfoK`, with its
 * bullet or number as text in a span marked `mso-list:Ignore`. Google Docs writes real lists, but a
 * nested one straight inside its parent list rather than inside an item. Both become the `ul`/`ol`/
 * `li` the parser reads. The algorithm follows Quill's Word normalizer, rewritten on our tree.
 *
 * A list's style (#1856) is written as the `type` attribute the parser reads: from Word's marker text
 * (`a.`, `I.`, `o`, `§`), and from the `list-style-type` Google Docs writes on each item.
 */

import { listTypeOfCss, listTypeOfStyle } from '../model/list-style.js';

type ListKind = 'bullet' | 'ordered';

interface WordItem {
    readonly p: HTMLElement;
    readonly id: string;
    readonly level: number;
    readonly kind: ListKind;
    /** The number of its marker, for an ordered list. */
    readonly start: number;
    /** The style its marker draws, when it is not the kind's default (#1856). */
    readonly style: string | undefined;
}

interface OpenList {
    readonly el: HTMLElement;
    readonly id: string;
    readonly level: number;
    readonly kind: ListKind;
}

const ITEM_STYLE = /mso-list:\s*(l\d+)\s+level(\d+)/i;
const MARKER_STYLE = /mso-list:\s*ignore/i;
/** `1.`, `a)`, `iv.`: a marker that numbers. Anything else is a bullet. */
const NUMBER_MARKER = /^(\d+|[a-z]{1,3})[.)]$/i;

/** Word's list paragraphs, in `doc`, as lists. Reads the list definitions of its `<style>`, so it runs before the cleanup drops it. */
export function wordLists(doc: Document): void {
    const kinds = listDefinitions(doc);
    const done = new Set<Element>();
    for (const p of Array.from(doc.body.querySelectorAll<HTMLElement>('p[style]'))) {
        if (done.has(p)) continue;
        const run: WordItem[] = [];
        for (let el: Element | null = p; el; el = nextElement(el)) {
            const item = wordItem(el, kinds);
            if (!item) break;
            run.push(item);
            done.add(el);
        }
        if (run.length > 0) buildLists(run);
    }
}

/** `@list l0:level1 { mso-level-number-format: bullet }` → `l0:1` → bullet. A level with no format is decimal. */
function listDefinitions(doc: Document): Map<string, ListKind> {
    const kinds = new Map<string, ListKind>();
    for (const style of Array.from(doc.querySelectorAll('style'))) {
        for (const [, id, level, body] of (style.textContent ?? '').matchAll(/@list\s+(l\d+):level(\d+)\s*\{([^}]*)\}/gi)) {
            const format = /mso-level-number-format:\s*([\w-]+)/i.exec(body)?.[1].toLowerCase();
            // Word leaves the format out for decimal; an image bullet is a bullet.
            kinds.set(`${id}:${level}`, format === 'bullet' || format === 'image' ? 'bullet' : 'ordered');
        }
    }
    return kinds;
}

/** The list item `el` is, its marker taken out of it; null when it is not one. */
function wordItem(el: Element, kinds: Map<string, ListKind>): WordItem | null {
    if (el.tagName.toLowerCase() !== 'p') return null;
    const match = ITEM_STYLE.exec(el.getAttribute('style') ?? '');
    if (!match) return null;
    const [, id, levelText] = match;
    const level = Number(levelText);
    const marker = takeMarker(el as HTMLElement);
    // The definition decides; without one, the marker does.
    const kind = kinds.get(`${id}:${level}`) ?? (NUMBER_MARKER.test(marker) ? 'ordered' : 'bullet');
    const { style, start } = kind === 'ordered' ? numbering(marker) : { style: BULLETS[marker], start: 1 };
    return { p: el as HTMLElement, id, level, kind, start, style };
}

/** Word's bullet characters that are not a disc: `o` in Courier New, `§` a square in Wingdings. */
const BULLETS: Readonly<Record<string, string>> = { o: 'circle', '§': 'square', '▪': 'square', '■': 'square' };

/**
 * The style and the number of an ordered marker: `3.` decimal 3, `c)` lower-alpha 3, `iv.` lower-roman 4.
 * A list is made at its first item, so a first marker `i` is a roman one (i, ii, iii); a single other
 * letter is a letter (`c.` is the third), and longer roman letters are roman numerals.
 */
function numbering(marker: string): { style: string | undefined; start: number } {
    const body = marker.replace(/[.)]$/, '');
    if (/^\d+$/.test(body)) return { style: undefined, start: Number(body) };
    const upper = body === body.toUpperCase();
    const lower = body.toLowerCase();
    if (lower === 'i' || (body.length > 1 && /^[ivxlcdm]+$/.test(lower))) {
        return { style: upper ? 'upper-roman' : 'lower-roman', start: romanValue(lower) || 1 };
    }
    if (/^[a-z]$/.test(lower)) return { style: upper ? 'upper-alpha' : 'lower-alpha', start: lower.charCodeAt(0) - 96 };
    return { style: undefined, start: 1 };
}

/** The value of a lower-case roman numeral, 0 when it is not one. */
function romanValue(roman: string): number {
    const digit: Record<string, number> = { i: 1, v: 5, x: 10, l: 50, c: 100, d: 500, m: 1000 };
    let total = 0;
    for (let i = 0; i < roman.length; i++) {
        const value = digit[roman[i]] ?? 0;
        total += value < (digit[roman[i + 1]] ?? 0) ? -value : value;
    }
    return total;
}

/** Remove `p`'s marker, with the spans that hold only it, and return its text. */
function takeMarker(p: HTMLElement): string {
    const marker = Array.from(p.querySelectorAll('span')).find((s) => MARKER_STYLE.test(s.getAttribute('style') ?? ''));
    if (!marker) return '';
    const text = (marker.textContent ?? '').replace(/\u00a0/g, ' ').trim();
    let outer: Element = marker;
    while (outer.parentElement && outer.parentElement !== p && (outer.parentElement.textContent ?? '').trim() === (marker.textContent ?? '').trim()) {
        outer = outer.parentElement;
    }
    outer.remove();
    return text.split(/\s/)[0] ?? '';
}

/** The next element after `el`, past the whitespace and comments between Word's paragraphs. */
function nextElement(el: Element): Element | null {
    for (let n = el.nextSibling; n; n = n.nextSibling) {
        if (n.nodeType === Node.ELEMENT_NODE) return n as Element;
        if (n.nodeType === Node.TEXT_NODE && (n.textContent ?? '').trim()) return null;
    }
    return null;
}

/** A run of consecutive items as nested lists: a deeper level opens a list inside the item before it. */
function buildLists(run: readonly WordItem[]): void {
    const open: OpenList[] = [];
    for (const item of run) {
        let top = open.at(-1);
        while (top && (top.level > item.level || (top.level === item.level && (top.id !== item.id || top.kind !== item.kind)))) {
            open.pop();
            top = open.at(-1);
        }
        if (!top || top.level < item.level) {
            const list = item.p.ownerDocument.createElement(item.kind === 'ordered' ? 'ol' : 'ul');
            if (item.kind === 'ordered' && item.start !== 1) list.setAttribute('start', String(item.start));
            const type = item.style && listTypeOfStyle(item.style);
            if (type) list.setAttribute('type', type);
            if (top) lastItem(top.el).append(list);
            else item.p.before(list);
            top = { el: list, id: item.id, level: item.level, kind: item.kind };
            open.push(top);
        }
        const li = item.p.ownerDocument.createElement('li');
        top.el.append(li);
        li.append(item.p);
    }
}

/** The last item of `list`, made when it has none: a list that starts a level deeper still nests. */
function lastItem(list: HTMLElement): HTMLElement {
    const last = list.lastElementChild;
    if (last && last.tagName.toLowerCase() === 'li') return last as HTMLElement;
    const li = list.ownerDocument.createElement('li');
    list.append(li);
    return li;
}

/** A list written straight inside a list, as Google Docs nests one, goes into the item before it. */
export function nestStrayLists(root: Element): void {
    for (const list of Array.from(root.querySelectorAll<HTMLElement>('ul, ol'))) {
        const parent = list.parentElement;
        if (!parent || !/^(ul|ol)$/i.test(parent.tagName)) continue;
        const before = list.previousElementSibling;
        if (before && before.tagName.toLowerCase() === 'li') before.append(list);
        else {
            const li = list.ownerDocument.createElement('li');
            list.before(li);
            li.append(list);
        }
    }
}

/**
 * A list's `list-style-type` as the `type` attribute the parser reads (#1856), before the whitelist drops
 * the style: the list's own, or its first item's, which is where Google Docs writes it. A `type` the
 * list already has is kept.
 */
export function listStylesToType(root: Element): void {
    for (const list of Array.from(root.querySelectorAll<HTMLElement>('ul, ol'))) {
        if (list.hasAttribute('type')) continue;
        const kind = list.tagName.toLowerCase() === 'ol' ? 'orderedList' : 'bulletList';
        const item = Array.from(list.children).find((c) => c.tagName.toLowerCase() === 'li') as HTMLElement | undefined;
        const css = list.style.listStyleType || item?.style.listStyleType || '';
        const type = css && listTypeOfCss(kind, css);
        if (type) list.setAttribute('type', type);
    }
}
