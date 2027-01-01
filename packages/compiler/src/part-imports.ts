// The parts of a component that the markup says it will draw, as imports.
//
// A component can leave a part of itself out of its own module and load it when it is needed: the
// calendar a date picker opens, the time picker only some of its modes draw. That is right for a part a
// gesture opens, and wrong for one the page shows at once: `<pdx-date-picker inline>` draws its calendar
// as content, and a calendar that arrives a request later is painted late.
//
// The markup says which it is, so the compiler reads it. A component package lists, beside its manifest,
// the attributes that make a part certain (`parts.json`), and a template that writes one gets the part's
// import with the component's: it is in the page's own graph, and there when the component mounts. A
// template that does not — the attribute is bound to something the compiler cannot read, or is not
// there — gets nothing, and the component loads the part itself, as it does in an app with no compiler.
// The import is never what makes the part work; it is what makes it arrive in time.
//
// Read in the same markup the tag imports are: comments out, `@defer` blocks out (a part only a defer
// draws loads with it).

import { existsSync, readFileSync } from 'fs';
import { dirname, join } from 'path';
import { openingTagTexts } from './text-scan';

/** One part of a component: the attribute that makes it certain, and what to import for it. */
export interface MarkupPart {
    /** The attribute as a template writes it (`inline`, `show-time`, `mode`). */
    attribute: string;
    /** The values that ask for the part. None: the attribute is a boolean, and being there asks for it. */
    values?: readonly string[];
    /** The module that registers the part (`@pdxui/ui/calendar`). */
    import: string;
}

/** Each tag of a component package with parts, and its parts. */
export type MarkupParts = ReadonlyMap<string, readonly MarkupPart[]>;

/**
 * The parts a component package declares: `parts.json` beside its manifest, `{ "parts": { "<tag>":
 * [{ "attribute", "values"?, "import" }] } }`. Null when it has none, or one that cannot be read: the
 * package's components then load their parts themselves, which they do anyway.
 */
export function loadMarkupParts(manifestPath: string): MarkupParts | null {
    const file = join(dirname(manifestPath), 'parts.json');
    if (!existsSync(file)) return null;
    try {
        const { parts } = JSON.parse(readFileSync(file, 'utf-8')) as { parts?: Record<string, MarkupPart[]> };
        if (!parts) return null;
        const out = new Map<string, MarkupPart[]>();
        for (const [tag, list] of Object.entries(parts)) {
            const rules = list.filter((p) => typeof p.attribute === 'string' && typeof p.import === 'string');
            if (rules.length) out.set(tag.toLowerCase(), rules);
        }
        return out.size ? out : null;
    } catch { return null; } // unreadable → no part is imported, and each loads when its component asks
}

/**
 * The components a form draws each field type with, as the component package says it: `{
 * "formControls": { "<type>": ["<tag>", …] } }` in the same `parts.json`; a radio group and its radios
 * are two. A form whose schema the compiler can read is
 * imported without its controls, and with the controls of the types the schema names
 * (compiler/form-imports.ts). Null when the package says none: only text and select are known then.
 */
export function loadFormControls(manifestPath: string): ReadonlyMap<string, readonly string[]> | null {
    return typeComponents(manifestPath, 'formControls', 1);
}

/**
 * The components an inline edit draws each of its types' editor with: `{ "inlineEditors": { "<type>":
 * ["<tag>", …] } }`, an empty list for a type it edits with the browser's own input (text, a date).
 * `<pdx-inline-edit type="…">` with a type named here is imported without editors and with those.
 */
export function loadInlineEditors(manifestPath: string): ReadonlyMap<string, readonly string[]> | null {
    return typeComponents(manifestPath, 'inlineEditors', 0);
}

/** A table of parts.json from a type to the tags it needs, lower case; null when there is none. */
function typeComponents(manifestPath: string, key: string, atLeast: number): ReadonlyMap<string, readonly string[]> | null {
    const file = join(dirname(manifestPath), 'parts.json');
    if (!existsSync(file)) return null;
    try {
        const table = (JSON.parse(readFileSync(file, 'utf-8')) as Record<string, Record<string, string[]> | undefined>)[key];
        if (!table) return null;
        const out = new Map(Object.entries(table)
            .filter(([, tags]) => Array.isArray(tags) && tags.length >= atLeast && tags.every((tag) => typeof tag === 'string'))
            .map(([type, tags]) => [type, tags.map((tag) => tag.toLowerCase())]));
        return out.size ? out : null;
    } catch { return null; } // unreadable → only what the component's own entry draws is proven
}

// Match: one attribute of an opening tag. Groups: [1]=its name, with any `:` or `.` prefix,
// [2]=a double-quoted value, [3]=a single-quoted value; neither: the attribute has no value.
const ATTRIBUTE = /\s+([:@.\w-]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'))?/y;

/**
 * An attribute's name as a component observes it: lowercase, and with or without its dashes
 * (`show-time`, `showTime` and `showtime` are one attribute to a component, see core's attrForms).
 */
const observed = (name: string): string => name.toLowerCase().replace(/-/g, '');

/** What a template's attribute says, when the compiler can read it: its value, or true for a bare one. */
function staticValue(name: string, raw: string | undefined): { attribute: string; value: string | true } | null {
    if (name.startsWith('@') || name.startsWith('.')) return null;
    if (!name.startsWith(':')) return { attribute: observed(name), value: raw === undefined || raw === '' ? true : raw };
    // A binding to a literal is as certain as an attribute: `:inline="true"`, `:mode="'datetime'"`.
    const expr = (raw ?? '').trim();
    const attribute = observed(name.slice(1));
    if (expr === 'true') return { attribute, value: true };
    const quoted = /^(['`])([^'`$\\]*)\1$/.exec(expr);
    return quoted ? { attribute, value: quoted[2] } : null;
}

function asksFor(part: MarkupPart, value: string | true): boolean {
    if (part.values) return typeof value === 'string' && part.values.includes(value);
    // A boolean attribute written `x="false"` is still the attribute to HTML; a prop reads it as false.
    return value === true || (value !== 'false' && value !== '');
}

/**
 * The imports of the parts `markup` asks for, each once, in the order the markup meets them; none that
 * `header`, the module's own imports, already has. `partsOf` answers a tag's parts, or nothing for a tag
 * with none.
 */
export function partImportLines(markup: string, partsOf: (tag: string) => readonly MarkupPart[] | undefined, header: string): string[] {
    const imports: string[] = [];
    for (const text of openingTagTexts(markup)) {
        const end = text.search(/[\s/>]/);
        const parts = partsOf(text.slice(1, end).toLowerCase());
        if (!parts) continue;
        ATTRIBUTE.lastIndex = end;
        for (let match = ATTRIBUTE.exec(text); match; match = ATTRIBUTE.exec(text)) {
            const said = staticValue(match[1], match[2] ?? match[3]);
            if (!said) continue;
            for (const part of parts) {
                if (observed(part.attribute) !== said.attribute || !asksFor(part, said.value)) continue;
                const line = `import ${JSON.stringify(part.import)};`;
                const quoted = [`'${part.import}'`, `"${part.import}"`];
                if (!imports.includes(line) && !quoted.some((q) => header.includes(q))) imports.push(line);
            }
        }
    }
    return imports;
}

/**
 * A place where a component writes a class whose name it builds at run time from the bare `pdx-`
 * prefix, as its package says it (`class-producers.json`, beside the manifest): the element that takes
 * the class, and the prop or the data the name comes from.
 */
export interface ClassProducer {
    tag: string;
    sink: string;
    prop?: string;
    data?: string;
    /** The prop's own default: the class written where a template gives the prop no value. */
    default?: string;
    /** The class written when there is no value at all. */
    else?: string;
}

/** The producers a component package declares; none when it has no table, or one that cannot be read. */
export function loadClassProducers(manifestPath: string): ClassProducer[] {
    const file = join(dirname(manifestPath), 'class-producers.json');
    if (!existsSync(file)) return [];
    try {
        const { producers } = JSON.parse(readFileSync(file, 'utf-8')) as { producers?: Record<string, { writes?: Omit<ClassProducer, 'tag'>[] }> };
        return Object.entries(producers ?? {}).flatMap(([tag, entry]) =>
            (entry.writes ?? []).filter((write) => typeof write.sink === 'string').map((write) => ({ tag: tag.toLowerCase(), ...write })));
    } catch { return []; } // unreadable → nothing is known of where such a class comes from, which is what no table says too
}

/** How a markup writes one attribute on a tag: the values it writes out, and the uses it cannot read. */
export interface AttributeReadings {
    /** Each value written as a literal, once. */
    literals: string[];
    /** Uses where the attribute is bound to something the compiler cannot read. */
    unread: number;
    /** Uses that do not write the attribute: the component's default applies. */
    absent: number;
}

/** What `markup` gives `attribute` on every `<tag>` it writes. */
export function attributeReadings(markup: string, tag: string, attribute: string): AttributeReadings {
    const out: AttributeReadings = { literals: [], unread: 0, absent: 0 };
    const wanted = observed(attribute);
    for (const text of openingTagTexts(markup)) {
        const end = text.search(/[\s/>]/);
        if (text.slice(1, end).toLowerCase() !== tag) continue;
        let found = false;
        ATTRIBUTE.lastIndex = end;
        for (let match = ATTRIBUTE.exec(text); match; match = ATTRIBUTE.exec(text)) {
            // The name without the prefix of a binding (`:variant`), a property (`.variant`) or a listener.
            if (match[1].startsWith('@') || observed(match[1].replace(/^[:.]/, '')) !== wanted) continue;
            found = true;
            const said = staticValue(match[1], match[2] ?? match[3]);
            if (!said) out.unread++;
            else if (typeof said.value === 'string' && !out.literals.includes(said.value)) out.literals.push(said.value);
        }
        if (!found) out.absent++;
    }
    return out;
}
