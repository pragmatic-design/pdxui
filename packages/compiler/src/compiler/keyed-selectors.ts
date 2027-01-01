// Selectors a browser can file under a key.
//
// A style engine does not try every rule on every element: it files each rule under the id, class or
// tag of its rightmost compound, and tries on an element only the rules filed under what that element
// has. A rule whose rightmost compound has no single key is tried on every element of the page. Two
// forms a stylesheet is naturally written in have none:
//
//   :is(.pdx-card, pdx-card) > header      several alternatives in the rightmost compound
//   .a, .b { &:hover { … } }               `&` is `:is(.a, .b)` to the browser
//
// Measured in Chromium on the library's whole stylesheet: 618 selectors were tried on the three
// elements of a button, and mounting 1,000 buttons took 0.64 of the time once they were keyed; a
// text input and a select 0.79. On an app's own route, with the sheets of the components it uses,
// style recalculation took 0.90.
//
// `keySelectors` rewrites both forms into selector lists, each selector with its own key, and only
// where the cascade cannot tell the difference:
//   - `:is(a, b)` is as specific as its most specific alternative, so it is written out only when
//     every alternative weighs the same; `:where(a, b)` becomes `:where(a), :where(b)`, which keeps
//     its zero and, with a single argument, is a key;
//   - a nested rule is lifted out only when every selector of its parent has the same specificity,
//     and declarations that follow it stay after it, in a rule of their own;
//   - anything it cannot read for certain is left exactly as it was written.

/** A selector's specificity, or null when it cannot be told for certain. */
type Specificity = [number, number, number] | null;

/**
 * Selectors one written selector may become; beyond it the rule is left as written. Measured on the
 * design system: a limit of 6 leaves its base 330 bytes gzip lighter (16 added against 345) and
 * mounts 1,000 buttons or inputs in 1.02 of the time. The faster one is kept.
 */
const MAX_EXPANSION = 24;

const LEGACY_ELEMENTS = new Set(['before', 'after', 'first-line', 'first-letter']);

/** An identifier written plainly, from the start of the text. */
const IDENT = /^-?[a-zA-Z_][\w-]*/;

/** The pseudo-elements read for certain: no argument, one type's weight. */
const PSEUDO_ELEMENTS = new Set([...LEGACY_ELEMENTS, 'placeholder', 'selection', 'marker', 'backdrop', 'file-selector-button']);

/** The pseudo-classes read for certain: no argument, one class's weight. A name not here is not read. */
const PSEUDO_CLASSES = new Set([
    'hover', 'focus', 'focus-visible', 'focus-within', 'active', 'visited', 'link', 'any-link', 'target',
    'disabled', 'enabled', 'checked', 'indeterminate', 'default', 'required', 'optional', 'valid', 'invalid',
    'user-valid', 'user-invalid', 'in-range', 'out-of-range', 'read-only', 'read-write', 'placeholder-shown', 'autofill',
    'first-child', 'last-child', 'only-child', 'first-of-type', 'last-of-type', 'only-of-type', 'empty', 'root',
    'defined', 'open', 'popover-open', 'modal', 'fullscreen',
]);

/** `:nth-child()` and its kin, read when their argument is a plain `an+b`. */
const NTH_CLASSES = new Set(['nth-child', 'nth-last-child', 'nth-of-type', 'nth-last-of-type']);
const NTH = /^(?:odd|even|[+-]?\d+|[+-]?\d*n(?:\s*[+-]\s*\d+)?)$/i;

/** Pseudo-classes whose argument is a word or a list of words: one class's weight. */
const ARGUMENT_CLASSES = new Set(['state', 'dir', 'lang']);

/** At-rules whose block holds rules, read as the stylesheet around them is. */
const GROUP_RULES = new Set(['media', 'supports', 'layer', 'container', 'starting-style']);

/** The index of the bracket that closes the one at `open`, strings and comments skipped; -1 when none. */
export function closing(css: string, open: number): number {
    const pairs: Record<string, string> = { '(': ')', '[': ']', '{': '}' };
    const stack: string[] = [];
    for (let i = open; i < css.length; i++) {
        const ch = css[i];
        if (ch === '\\') { i++; continue; }
        if (ch === '"' || ch === "'") {
            for (i++; i < css.length && css[i] !== ch; i++) if (css[i] === '\\') i++;
            continue;
        }
        if (ch === '/' && css[i + 1] === '*') {
            const end = css.indexOf('*/', i + 2);
            if (end < 0) return -1;
            i = end + 1;
            continue;
        }
        if (pairs[ch]) stack.push(pairs[ch]);
        else if (ch === ')' || ch === ']' || ch === '}') {
            if (stack.pop() !== ch) return -1;
            if (stack.length === 0) return i;
        }
    }
    return -1;
}

/** Split at `separator` outside brackets and strings. */
export function splitTop(text: string, separator: string): string[] {
    const out: string[] = [];
    let from = 0;
    for (let i = 0; i < text.length; i++) {
        const ch = text[i];
        if (ch === '\\') { i++; continue; }
        if (ch === '(' || ch === '[') { const end = closing(text, i); if (end < 0) return [text]; i = end; continue; }
        if (ch === '"' || ch === "'") { for (i++; i < text.length && text[i] !== ch; i++) if (text[i] === '\\') i++; continue; }
        if (ch === separator) { out.push(text.slice(from, i)); from = i + 1; }
    }
    out.push(text.slice(from));
    return out;
}

/** Where the rightmost compound of a complex selector starts: after its last combinator. */
function lastCompoundStart(selector: string): number {
    let start = 0;
    for (let i = 0; i < selector.length; i++) {
        const ch = selector[i];
        if (ch === '\\') { i++; continue; }
        if (ch === '(' || ch === '[') { const end = closing(selector, i); if (end < 0) return 0; i = end; continue; }
        if (ch === '>' || ch === '+' || ch === '~' || /\s/.test(ch)) start = i + 1;
    }
    return start;
}

const hasCombinator = (selector: string): boolean => lastCompoundStart(selector.trim()) > 0;

function add(a: Specificity, b: Specificity): Specificity {
    return a && b ? [a[0] + b[0], a[1] + b[1], a[2] + b[2]] : null;
}

function compare(a: [number, number, number], b: [number, number, number]): number {
    return a[0] - b[0] || a[1] - b[1] || a[2] - b[2];
}

/** The highest specificity of a selector list, null when one of them cannot be told. */
function highest(list: string): Specificity {
    let best: Specificity = [0, 0, 0];
    for (const selector of splitTop(list, ',')) {
        const s = specificity(selector);
        if (!s || !best) return null;
        if (compare(s, best) > 0) best = s;
    }
    return best;
}

/**
 * The specificity of one complex selector, and with it the answer to "is every part of this selector
 * one this module knows?". A list is not forgiving: one selector a browser does not know drops the
 * whole rule, where inside `:is()` it only drops its alternative. So a selector is weighed, and
 * written out of an `:is()`, only when it is made of parts named here; any other is left as written.
 */
export function specificity(selector: string): Specificity {
    let total: Specificity = [0, 0, 0];
    const text = selector.trim();
    if (text === '') return null;
    for (let i = 0; i < text.length && total; i++) {
        const ch = text[i];
        if (ch === '*' || ch === '>' || ch === '+' || ch === '~' || /\s/.test(ch)) continue;
        if (ch === '[') { const end = closing(text, i); if (end < 0) return null; total = add(total, [0, 1, 0]); i = end; continue; }
        // What introduces the name: nothing for a type, one character for an id, a class or a
        // pseudo-class, two for a pseudo-element.
        const lead = ch === ':' && text[i + 1] === ':' ? 2 : ch === '#' || ch === '.' || ch === ':' ? 1 : 0;
        // An identifier written plainly: no escape, no namespace, nothing else (`&`, a comment, a string).
        const name = IDENT.exec(text.slice(i + lead));
        if (!name) return null;
        if (ch === '#') { total = add(total, [1, 0, 0]); i += name[0].length; continue; }
        if (ch === '.') { total = add(total, [0, 1, 0]); i += name[0].length; continue; }
        if (ch !== ':') { total = add(total, [0, 0, 1]); i += name[0].length - 1; continue; }
        const pseudo = name[0].toLowerCase();
        let at = i + lead + name[0].length;
        let argument: string | undefined;
        if (text[at] === '(') {
            const end = closing(text, at);
            if (end < 0) return null;
            argument = text.slice(at + 1, end);
            at = end + 1;
        }
        i = at - 1;
        // The four pseudo-elements that may be written with one colon, and the ones with two.
        if (lead === 2 || LEGACY_ELEMENTS.has(pseudo)) {
            if (argument !== undefined || !PSEUDO_ELEMENTS.has(pseudo)) return null;
            total = add(total, [0, 0, 1]);
            continue;
        }
        if (pseudo === 'is' || pseudo === 'where' || pseudo === 'not' || pseudo === 'has') {
            if (argument === undefined) return null;
            // Only `:has()` takes a selector that starts with a combinator; elsewhere it is not one.
            if (pseudo !== 'has' && splitTop(argument, ',').some((a) => /^[>+~]/.test(a.trim()))) return null;
            const inner = highest(argument);
            if (!inner) return null;
            if (pseudo !== 'where') total = add(total, inner);
            continue;
        }
        // `:nth-child(2n of S)` weighs S too: only the plain forms are read.
        if (NTH_CLASSES.has(pseudo)) { if (!NTH.test((argument ?? '').trim())) return null; total = add(total, [0, 1, 0]); continue; }
        if (ARGUMENT_CLASSES.has(pseudo)) { if (!/^[\w\s,-]+$/.test(argument ?? '')) return null; total = add(total, [0, 1, 0]); continue; }
        if (argument !== undefined || !PSEUDO_CLASSES.has(pseudo)) return null;
        total = add(total, [0, 1, 0]);
    }
    return total;
}

/** A compound that starts with a type selector, which has to stay first in its compound. */
const startsWithType = (compound: string): boolean => /^(?:\*|-?[a-zA-Z_])/.test(compound.trim());

/** A selector with a pseudo-element, in either spelling: `&` and `:is()` never stand for one. */
const hasPseudoElement = (selector: string): boolean => /::|:(?:before|after|first-line|first-letter)(?![\w-])/i.test(selector);

/**
 * One selector, with the first `:is(…)` / `:where(…)` of its rightmost compound expanded; null when
 * there is none to expand or expanding it could change what the rule does.
 */
function expandOne(selector: string): string[] | null {
    const text = selector.trim();
    const start = lastCompoundStart(text);
    const compound = text.slice(start);
    const prefix = text.slice(0, start);
    for (let i = 0; i < compound.length; i++) {
        const ch = compound[i];
        if (ch === '\\') { i++; continue; }
        if (ch === '[') { const end = closing(compound, i); if (end < 0) return null; i = end; continue; }
        // Nothing after a pseudo-element can be expanded; what stands before it was already read.
        if (ch === ':' && compound[i + 1] === ':') return null;
        if (ch !== ':') continue;
        const name = /^:(is|where)\(/i.exec(compound.slice(i));
        if (!name) {
            const open = compound.indexOf('(', i);
            const word = /^:[\w-]+/.exec(compound.slice(i));
            if (word && open === i + word[0].length) { const end = closing(compound, open); if (end < 0) return null; i = end; }
            continue;
        }
        const open = i + name[0].length - 1;
        const end = closing(compound, open);
        if (end < 0) return null;
        const alternatives = splitTop(compound.slice(open + 1, end), ',').map((a) => a.trim());
        // One alternative is a key already.
        if (alternatives.length < 2) { i = end; continue; }
        const before = compound.slice(0, i);
        const after = compound.slice(end + 1);
        const isWhere = name[1].toLowerCase() === 'where';
        // Inside `:is()` a browser drops an alternative it does not know, or one that names a
        // pseudo-element, and keeps the others; in a list it would drop the rule, or style the
        // pseudo-element. So every alternative has to be one this module reads for certain.
        if (alternatives.some((a) => hasPseudoElement(a) || /^[>+~]/.test(a) || !specificity(a))) return null;
        // `:where()` weighs nothing whatever it holds: each alternative in one of its own, which is
        // still a key, and where an alternative with an ancestor still reads it from the element.
        if (isWhere) return alternatives.map((a) => `${prefix}${before}:where(${a})${after}`);
        // `:is()` weighs what its heaviest alternative does: written out, each alternative weighs
        // what it is, so they have to weigh the same. A lighter one could keep the weight inside
        // `:where(a):is(*, heaviest)`, which Chromium still files under a's key; measured on the
        // library's stylesheet that form cost 5.5% more CSS and no time at all, so it is not written.
        const first = specificity(alternatives[0]);
        if (!first) return null;
        for (const a of alternatives) { const w = specificity(a); if (!w || compare(w, first) !== 0) return null; }
        // An alternative with an ancestor reads it from the element; written out it would read it
        // after this selector's own prefix, which is another selector.
        if (alternatives.some(hasCombinator) && (prefix.trim() !== '' || before !== '')) return null;
        // A compound holds one type, and it goes first.
        if (startsWithType(before) && alternatives.some(startsWithType)) return null;
        return alternatives.map((a) => startsWithType(a) ? `${prefix}${a}${before}${after}` : `${prefix}${before}${a}${after}`);
    }
    return null;
}

/** A selector list with every expandable `:is()` / `:where()` of a rightmost compound written out. */
export function keySelectorList(list: string): string {
    if (list.includes('/*')) return list;
    let changed = false;
    const out: string[] = [];
    for (const written of splitTop(list, ',')) {
        let selectors = [written.trim()];
        for (let pass = 0; pass < 6; pass++) {
            let grew = false;
            const next: string[] = [];
            for (const selector of selectors) {
                const expanded = expandOne(selector);
                if (expanded) { next.push(...expanded); grew = true; } else next.push(selector);
            }
            if (!grew || next.length > MAX_EXPANSION) break;
            selectors = next;
            changed = true;
        }
        out.push(...selectors);
    }
    return changed ? out.join(',') : list;
}

/** The specificity every selector of a list shares, or null when they differ or cannot be told. */
function shared(selectors: string[]): Specificity {
    const first = specificity(selectors[0]);
    if (!first) return null;
    for (const selector of selectors) {
        const s = specificity(selector);
        if (!s || compare(s, first) !== 0) return null;
    }
    return first;
}

/**
 * A nested selector under each selector of its parent, or null when lifting it out could change what
 * it selects: `&` anywhere but at its start stands for `:is(parent)`, which reads the parent's own
 * ancestors from the element and not after the nested selector's prefix.
 */
function underParents(nested: string, parents: string[]): string[] | null {
    const out: string[] = [];
    for (const written of splitTop(nested, ',')) {
        const selector = written.trim();
        if (selector === '' || selector.includes('/*')) return null;
        const amp = selector.indexOf('&');
        if (amp > 0 || selector.indexOf('&', 1) > 0) return null;
        const rest = amp === 0 ? selector.slice(1) : ` ${selector}`;
        // What follows `&` joins the parent's last compound, so it has to start a simple selector of
        // its own or a combinator: `&-active` is not a longer class name, and `&div` is two types.
        if (amp === 0 && rest !== '' && !/^[.#[:\s>+~]/.test(rest)) return null;
        for (const parent of parents) {
            // `&` never stands for a pseudo-element: `.a::before { & { … } }` selects nothing.
            if (hasPseudoElement(parent)) return null;
            out.push(`${parent}${rest}`);
        }
    }
    return out.length > 0 && out.length <= MAX_EXPANSION ? out : null;
}

interface Piece { kind: 'text' | 'rule' | 'group'; text: string; prelude?: string; body?: string }

/** A rule's prelude: the white space and comments written before it, and the selector or at-rule itself. */
function headOf(prelude: string): { lead: string; selector: string } {
    const lead = /^(?:\s|\/\*[\s\S]*?\*\/)*/.exec(prelude)![0];
    return { lead, selector: prelude.slice(lead.length).trim() };
}

/** The declarations, rules and group rules of a block, in order. */
function pieces(css: string): Piece[] | null {
    const out: Piece[] = [];
    let from = 0;
    const text = (to: number): void => { if (to > from) out.push({ kind: 'text', text: css.slice(from, to) }); };
    for (let i = 0; i < css.length; i++) {
        const ch = css[i];
        if (ch === '\\') { i++; continue; }
        if (ch === '"' || ch === "'") { for (i++; i < css.length && css[i] !== ch; i++) if (css[i] === '\\') i++; continue; }
        // A comment stays where it is, in whatever it was written in: before a rule, among the
        // declarations, or inside a selector, which is then left as written.
        if (ch === '/' && css[i + 1] === '*') {
            const end = css.indexOf('*/', i + 2);
            if (end < 0) return null;
            i = end + 1;
            continue;
        }
        if (ch === '(' || ch === '[') { const end = closing(css, i); if (end < 0) return null; i = end; continue; }
        if (ch === ';') { text(i + 1); from = i + 1; continue; }
        if (ch === '}') return null;
        if (ch !== '{') continue;
        const end = closing(css, i);
        if (end < 0) return null;
        const prelude = css.slice(from, i);
        const body = css.slice(i + 1, end);
        const head = headOf(prelude).selector;
        // A custom property may hold a block: a declaration, as it was written.
        if (/^--[\w-]+\s*:/.test(head) || head === '') { i = end; continue; }
        const at = /^@([\w-]+)/.exec(head);
        if (at && !GROUP_RULES.has(at[1].toLowerCase())) out.push({ kind: 'text', text: css.slice(from, end + 1) });
        else out.push({ kind: at ? 'group' : 'rule', text: css.slice(from, end + 1), prelude, body });
        from = end + 1;
        i = end;
    }
    text(css.length);
    return out;
}

const blank = (text: string): boolean => text.replace(/\/\*[\s\S]*?\*\//g, '').trim() === '';

/**
 * The rules of a style rule's body lifted out under `parents`, the selectors the body belongs to: the
 * declarations in rules of their own, in the order they were written, so that one written after a
 * nested rule still comes after it. Null when a part of it has to stay nested.
 */
function flatten(body: string, parents: string[]): string | null {
    const parts = pieces(body);
    if (!parts) return null;
    let out = '';
    let declarations = '';
    const flush = (): void => {
        if (!blank(declarations)) out += `${parents.join(',')}{${declarations.trim()}}`;
        declarations = '';
    };
    for (const part of parts) {
        if (part.kind === 'text') { declarations += part.text; continue; }
        flush();
        const { lead, selector } = headOf(part.prelude!);
        if (selector.includes('/*')) return null;
        // A comment written before the rule stays before what the rule becomes.
        out += lead.trim();
        if (part.kind === 'group') {
            const inner = flatten(part.body!, parents);
            if (inner === null) return null;
            out += `${selector}{${inner}}`;
            continue;
        }
        // `&` weighs what the heaviest of its parents does: written out under each of them, a nested
        // rule keeps its weight only when they all weigh the same.
        const under = shared(parents) ? underParents(selector, parents) : null;
        if (!under) return null;
        const keyed = splitTop(keySelectorList(under.join(',')), ',');
        const inner = flatten(part.body!, keyed);
        if (inner === null) return null;
        out += inner;
    }
    flush();
    return out;
}

/** A stylesheet's rules, keyed. */
function keyRules(css: string): string {
    const parts = pieces(css);
    if (!parts) return css;
    let out = '';
    for (const part of parts) {
        if (part.kind === 'text') { out += part.text; continue; }
        if (part.kind === 'group') { out += `${part.prelude}{${keyRules(part.body!)}}`; continue; }
        const { lead, selector } = headOf(part.prelude!);
        // A comment inside the selector: the rule as it was written.
        if (selector.includes('/*')) { out += part.text; continue; }
        const keyed = keySelectorList(selector);
        const body = part.body!;
        const inner = pieces(body);
        if (!inner || inner.every((p) => p.kind === 'text')) {
            out += keyed === selector ? part.text : `${lead}${keyed}{${body}}`;
            continue;
        }
        // Nested rules: lifted out when every selector they stand under weighs the same.
        const flat = selector.includes('&') ? null : flatten(body, splitTop(keyed, ',').map((s) => s.trim()));
        out += flat === null ? part.text : `${lead}${flat}`;
    }
    return out;
}

/**
 * `css` with the selectors that had no key written as selector lists that have one, where the cascade
 * cannot tell the two apart. A stylesheet it cannot read is returned as it is.
 */
export function keySelectors(css: string): string {
    return keyRules(css);
}
