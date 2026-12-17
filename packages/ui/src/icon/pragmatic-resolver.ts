// The «pragmatic» resolver: an icon the page has is drawn at once; a name that is not loaded yet — one
// that arrived through data, which no compiler can see — imports its own module, one small chunk, and
// is drawn when it arrives, a frame later. The load is cached per name, so a list of a hundred rows
// with the same icon asks once. A name outside the set draws nothing; pdx-icon says so in development,
// once per name, as it does for any set (#1017).
//
// The table of where each icon is, 365 loaders, is itself loaded the first time such a name is drawn
// (#1975). A name a template writes is imported by the compiler and one a component draws by the
// component, so a page that draws only those never asks for it; it travelled with pdx-icon, about 6 KB
// gzip on every route that draws an icon. A name from data pays one more round trip, once per page.

import { registerIconSet } from '@pdxui/core';
import { defineIcon, definedIcon } from './icon-map';

type Loaders = Record<string, () => Promise<{ default: string }>>;

const loading = new Map<string, Promise<string>>();
let table: Promise<Loaders> | undefined;

/** The loader table, imported once; a failed import (the network) is forgotten, so the next name asks again. */
function loaders(): Promise<Loaders> {
    table ??= import('./pragmatic-loaders').then((m) => m.PRAGMATIC_LOADERS, (err: unknown) => { table = undefined; throw err; });
    return table;
}

/** The SVG of a «pragmatic» icon: now when the page has it, as a promise when it has to load first. */
export function pragmaticIcon(name: string): string | Promise<string> {
    const svg = definedIcon(name);
    if (svg !== undefined) return svg;
    let pending = loading.get(name);
    if (!pending) {
        pending = loaders().then((all) => {
            // Not an icon of the set: nothing to draw. pdx-icon says so, once per name, for every set (#1017).
            const load = Object.hasOwn(all, name) ? all[name] : undefined;
            if (!load) return '';
            return load().then((m) => { defineIcon(name, m.default); return m.default; });
        });
        // A load that failed (the network) is forgotten, so the next draw of the name asks again.
        pending.catch(() => loading.delete(name));
        loading.set(name, pending);
    }
    return pending;
}

/** Register the «pragmatic» set as an icon set, over the icons the page has and loads. */
export function registerPragmaticResolver(): void {
    registerIconSet('pragmatic', pragmaticIcon);
}
