// `:style="expr"` bound to a value, the one writer the client's paths share and the declarations the
// server writes (#1240, #1957).
//
// A string is the element's whole inline style, as `el.style = "…"` is. An object is a declaration
// per key, as the literal form `:style="{ color: c }"` is, which the compiler expands into a
// `setProperty` per key: it sets those properties and leaves the element's other declarations, its
// static `style` among them. The compiler sees only a literal; a call, a ternary or a member reaches
// here as an object, and was written as `String(value)`, "[object Object]", which no browser keeps.

/** The declarations of a style object: camelCase keys in kebab-case, `--custom` ones as written, a null, undefined or false value none. */
export function styleDeclarations(value: object): [name: string, value: string][] {
    const out: [string, string][] = [];
    for (const [key, v] of Object.entries(value)) {
        if (v == null || v === false) continue;
        out.push([key.startsWith('--') ? key : key.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`), String(v)]);
    }
    return out;
}

/** The properties an object last wrote on each element: the ones a later object without them removes. */
const objectProperties = new WeakMap<Element, readonly string[]>();

/**
 * `value` as the element's inline style. Written through `style.cssText` and `setProperty`, never by
 * assigning `el.style`: that relies on the browser forwarding it ([PutForwards=cssText]) and throws
 * where `style` is a bare getter — happy-dom, for SVG.
 */
export function writeInlineStyle(el: Element, value: unknown): void {
    const style = (el as HTMLElement).style;
    const before = objectProperties.get(el);
    if (value !== null && typeof value === 'object') {
        const declarations = styleDeclarations(value);
        const names = declarations.map(([name]) => name);
        if (before) for (const name of before) if (!names.includes(name)) style.removeProperty(name);
        for (const [name, v] of declarations) style.setProperty(name, v);
        objectProperties.set(el, names);
        return;
    }
    if (before) objectProperties.delete(el);
    style.cssText = value == null ? '' : String(value);
}
