// GENERATED from packages/compiler/src/compiler/html-entities.ts by packages/compiler/scripts/gen-html-entities.mjs
// — edit that file, then run the script. The server renderer decodes as the compiler does (#1540).

// HTML character references, decoded as a browser's parser decodes them (#1497).
//
// The template path handed its markup to `html```, which core parsed with innerHTML, so the BROWSER
// decoded `&lt;`, `&times;` and `&#64;`. The inline path builds the DOM itself, with `createTextNode`
// and `setAttribute`, which decode nothing: the compiler decodes instead, and has to decode what the
// browser would — every name of the standard (html-entities.generated.ts), not a handful. With six
// names, `&times;` reached the page as the text "times;".

import { HTML_ENTITIES, LEGACY_ENTITIES } from './html-entities.generated';

/** The longest legacy name (`&middot`, `&curren`…): no name past it needs looking up. */
const LEGACY_MAX = Math.max(...Object.keys(LEGACY_ENTITIES).map((n) => n.length));

const own = (table: Readonly<Record<string, string>>, name: string): string | undefined =>
    Object.prototype.hasOwnProperty.call(table, name) ? table[name] : undefined;

// Match: &name;?  &#NN;  &#xHH;   Groups: [1]=name [2]=';' after the name [3]=decimal [4]=hex
const REFERENCE = /&(?:([a-zA-Z][a-zA-Z0-9]*)(;?)|#(\d+);|#[xX]([0-9a-fA-F]+);)/g;

/**
 * Decode the character references in `s`, text or (with `inAttribute`) an attribute value.
 *
 * As the parser's named-reference state does: a name with its `;` that the standard has is decoded; a
 * name without it decodes the longest legacy name it starts with (`&notit;` is `¬` then `it;`); in an
 * attribute value, a legacy name followed by `=` or a letter or digit is left as written, so a query
 * string's `?a=1&copy=2` keeps its parameter. Anything else stays as written.
 *
 * `&amp;` is decoded in the same single pass as the rest, never by rescanning: the text `&amp;lt;` is
 * `&lt;`, not `<` — the double decode every hand-rolled unescaper gets wrong.
 */
export function decodeEntities(s: string, inAttribute = false): string {
    return s.replace(REFERENCE, (whole, name: string | undefined, semi: string, dec: string | undefined, hex: string | undefined, at: number) => {
        if (dec) return String.fromCodePoint(Number(dec));
        if (hex) return String.fromCodePoint(parseInt(hex, 16));
        const full = semi ? own(HTML_ENTITIES, name!) : undefined;
        if (full !== undefined) return full;
        for (let len = Math.min(name!.length, LEGACY_MAX); len > 0; len--) {
            const legacy = own(LEGACY_ENTITIES, name!.slice(0, len));
            if (legacy === undefined) continue;
            const rest = name!.slice(len) + semi;
            const next = rest ? rest[0] : s[at + whole.length] ?? '';
            if (inAttribute && /[=A-Za-z0-9]/.test(next)) return whole;
            return legacy + rest;
        }
        return whole;
    });
}

/**
 * The references in `s` that name nothing the standard has, `&tims;`, with their offsets: what a
 * browser leaves as written, and what is almost always a typo. Only the `&name;` form counts — a bare
 * `&` or `&&` is ordinary text.
 */
export function unknownEntities(s: string): { text: string; index: number }[] {
    const found: { text: string; index: number }[] = [];
    // Match: &name;   Groups: [1]=name
    const re = /&([a-zA-Z][a-zA-Z0-9]*);/g;
    let m: RegExpExecArray | null;
    while ((m = re.exec(s)) !== null) {
        if (own(HTML_ENTITIES, m[1]) !== undefined) continue;
        // A name that starts with a legacy one is decoded in part (`&notit;`): the browser says nothing.
        let legacy = false;
        for (let len = Math.min(m[1].length, LEGACY_MAX); len > 0 && !legacy; len--) legacy = own(LEGACY_ENTITIES, m[1].slice(0, len)) !== undefined;
        if (!legacy) found.push({ text: m[0], index: m.index });
    }
    return found;
}
