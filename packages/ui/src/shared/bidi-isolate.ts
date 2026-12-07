// The inserted values of a right-to-left language, each in its own direction (#1687).
//
// In Arabic or Hebrew text a placeholder filled with a number or a Latin name joins the bidi run around
// it, so «{from}–{to} من {total}» can lay the numbers out in the wrong order. FSI (U+2068) and PDI
// (U+2069) around the placeholder make the value one unit, laid out by its own direction. A module
// writes its strings plainly and passes them through here: the marks are invisible, and a string a
// reviewer has to read should not carry them by hand.

import type { ComponentStrings } from '@pdxui/core';

const FSI = '⁨';
const PDI = '⁩';

// Match: a `{name}` placeholder, not the `{name, plural,` that opens an ICU block, and not one already
// between FSI and PDI. Groups: [1]=the placeholder
const BARE_PLACEHOLDER = /(?<!⁨)(\{\w+\})(?!⁩)/g;

/** One message with every placeholder between FSI and PDI. */
export function isolateMessage(message: string): string {
    return message.replace(BARE_PLACEHOLDER, `${FSI}$1${PDI}`);
}

/** Every message of a language module with its placeholders isolated. */
export function isolatePlaceholders<T extends Record<string, ComponentStrings>>(strings: T): T {
    return Object.fromEntries(
        Object.entries(strings).map(([component, keys]) => [
            component,
            Object.fromEntries(Object.entries(keys).map(([key, message]) => [key, isolateMessage(message)])),
        ]),
    ) as T;
}
