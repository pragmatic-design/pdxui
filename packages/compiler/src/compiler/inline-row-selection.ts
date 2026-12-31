// A binding that follows from `row.key === sig` alone → a selection site (core's row-selection.ts).
//
// inline-keyed-selector.ts rewrites the comparison into `__sel_sig.is(key)`, read in the binding's
// effect: a selection then re-runs two rows, but every row still holds that effect and the selector's
// signal for its key. When the rest of the effect reads nothing — `:class="row.id === selected ?
// 'danger' : ''"`, `:aria-selected="row.id === selected"`, `:class.active="tab.id === current"` — what
// it writes is a function of the element and of one boolean. That function is declared once for the
// list, the row calls core's `selectRow` with it, and the list follows the selector: the row holds
// nothing reactive for it.
//
// The proof is on the generated statement, whatever binding wrote it: an `effect(()=>{…});` whose body,
// beside the selector read, names one element and nothing else that could change — no `ctx.`, no loop
// variable, no shared read. Anything else keeps its effect.

/** What a selection site is generated from. */
export interface SelectionSiteCode {
    /** The element the binding writes. */
    el: string;
    /** The selector it read, `__sel_name`. */
    selector: string;
    /** The effect's body, the selector read replaced by `__on`. */
    body: string;
    /**
     * The body does nothing to a row just built that is not selected: it only adds classes when `__on`,
     * and inline-class-binding.ts wrote it only for classes nothing else puts on the element. Such a
     * site is not called for a row built unselected.
     */
    idle: boolean;
}

/** How a whole `effect(()=>{…});` statement opens and closes. */
const OPENS = 'effect(()=>{', CLOSES = '});';
// Match: an identifier that is not a member name — groups: none
const NAME = /(?<![\w$.])[A-Za-z_$][\w$]*/g;
// Match: an element the generator named — groups: none
const ELEMENT = /^__el\d+$/;
// Match: inline-class-binding.ts's toggles of `c ? 'a b' : ''` on the selection itself — groups: none
const ADDS_WHEN_ON = /^const __c=!!\(__on\);(?:__el\d+\.classList\.toggle\("(?:[^"\\]|\\.)*",__c\);)+$/;
/** What a body may name beside its element: the generator's own locals, and globals that read nothing. */
const INERT = new Set(['__on', '__c', 'const', 'String', 'classText', 'true', 'false', 'null', 'undefined']);

/**
 * The site `line` can be written as, or null when it must stay an effect. `key` is the row's track
 * expression in the render's form (`row().id`).
 */
export function selectionSiteOf(line: string, key: string): SelectionSiteCode | null {
    if (!key || !line.startsWith(OPENS) || !line.endsWith(CLOSES) || line.includes('`')) return null;
    // Every `__sel_name.is(key)` becomes `__on`: one selector, read with this row's key and no other
    // argument. Found by position and compared as text — the read is exactly `key)` or it is not one —
    // so no pattern has to guess where an argument ends.
    const source = line.slice(OPENS.length, -CLOSES.length);
    const SELECTOR = '__sel_';
    let selector: string | null = null;
    let body = '';
    let from = 0;
    for (let at = source.indexOf(SELECTOR); at >= 0; at = source.indexOf(SELECTOR, from)) {
        let end = at + SELECTOR.length;
        while (end < source.length && /[\w$]/.test(source[end])) end++;
        const name = source.slice(at, end);
        if (!source.startsWith(`.is(${key})`, end) || (selector !== null && selector !== name)) return null;
        selector = name;
        body += source.slice(from, at) + '__on';
        from = end + key.length + 5;
    }
    if (selector === null) return null;
    body += source.slice(from);
    let el: string | null = null;
    for (const [name] of withoutStrings(body).matchAll(NAME)) {
        if (INERT.has(name)) continue;
        if (!ELEMENT.test(name) || (el !== null && el !== name)) return null;
        el = name;
    }
    return el === null ? null : { el, selector, body, idle: ADDS_WHEN_ON.test(body) };
}

/** `code` with every quoted string emptied: a name inside one is not a name. Read by position, escapes skipped. */
function withoutStrings(code: string): string {
    let out = '';
    for (let i = 0; i < code.length; i++) {
        const quote = code[i];
        if (quote !== '"' && quote !== "'") { out += quote; continue; }
        out += '""';
        for (i++; i < code.length && code[i] !== quote; i++) if (code[i] === '\\') i++;
    }
    return out;
}
