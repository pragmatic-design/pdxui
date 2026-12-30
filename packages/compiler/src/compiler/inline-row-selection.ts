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
}

// Match: a whole `effect(()=>{…});` statement. Groups: [1]=its body
const EFFECT = /^effect\(\(\)=>\{([\s\S]*)\}\);$/;
// Match: a quoted string with its escapes — groups: none
const STRING = /"(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'/g;
// Match: an identifier that is not a member name — groups: none
const NAME = /(?<![\w$.])[A-Za-z_$][\w$]*/g;
// Match: an element the generator named — groups: none
const ELEMENT = /^__el\d+$/;
/** What a body may name beside its element: the generator's own locals, and globals that read nothing. */
const INERT = new Set(['__on', '__c', 'const', 'String', 'classText', 'true', 'false', 'null', 'undefined']);

/**
 * The site `line` can be written as, or null when it must stay an effect. `key` is the row's track
 * expression in the render's form (`row().id`).
 */
export function selectionSiteOf(line: string, key: string): SelectionSiteCode | null {
    const effect = EFFECT.exec(line);
    if (!effect || !key || line.includes('`')) return null;
    // Match: the keyed selector read of this row's key. Groups: [1]=the selector
    const read = /(__sel_[A-Za-z_$][\w$]*)\.is\(([^()]*(?:\(\))?[^()]*)\)/g;
    let selector: string | null = null;
    let other = false;
    const body = effect[1].replace(read, (whole: string, name: string, arg: string) => {
        if (arg !== key || (selector !== null && selector !== name)) { other = true; return whole; }
        selector = name;
        return '__on';
    });
    if (other || selector === null || body.includes('__sel_')) return null;
    let el: string | null = null;
    for (const [name] of body.replace(STRING, '""').matchAll(NAME)) {
        if (INERT.has(name)) continue;
        if (!ELEMENT.test(name) || (el !== null && el !== name)) return null;
        el = name;
    }
    return el === null ? null : { el, selector, body };
}
