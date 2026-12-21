// `:class="expr"` bound to a value, as the client's paths and the server write it (#1996).
//
// A string is its classes, as written. An object is a class per key whose value is truthy, as the
// literal form `:class="{ active: on }"` is, which the compiler expands into a `:class.x` per key. The
// compiler sees only a literal: a call, a ternary or a member reaches here as an object, and was
// written as `String(value)`, the classes `[object` and `Object]`. null, undefined and false are no
// class, as they are no text (`interpolationText`).

/** The class text of a bound value: a string as it is, an object its truthy keys, null, undefined and false none. */
export function classText(value: unknown): string {
    if (value == null || value === false) return '';
    if (typeof value === 'object') {
        let out = '';
        for (const key in value) if ((value as Record<string, unknown>)[key]) out += out ? ` ${key}` : key;
        return out;
    }
    return String(value);
}
