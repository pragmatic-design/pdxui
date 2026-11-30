// The showcase sidebar's entries are links to their pages (#1534).
//
// pdx-nav-menu draws an entry with an `href` as an <a>, `aria-current="page"` on the current one, and
// one without as a button. The sidebar passed keys only, so every entry was a button: none opened in a
// new tab or copied as a link, the current page was not announced, and the reference app taught the
// button form. The entries are in nav-items.ts; each leaf has its route as its href, and the route is
// one a page declares. That the menu draws an href as a link is its own contract (its tests).

import { describe, it, expect } from 'vitest';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { designItems, componentItems, type NavItem } from '../demo/showcase-new/nav-items';

const SHOWCASE = join(__dirname, '..', 'demo', 'showcase-new');

/** Every `.pdx` under `dir`, subfolders included. */
function pdxFiles(dir: string, out: string[] = []): string[] {
    for (const name of readdirSync(dir)) {
        const full = join(dir, name);
        if (statSync(full).isDirectory()) pdxFiles(full, out);
        else if (name.endsWith('.pdx')) out.push(full);
    }
    return out;
}

// Match: `@page '/a/route'` (or with double quotes). Groups: [1]=the route
const PAGE = /@page\s+['"]([^'"]+)['"]/;

const routes = new Set(pdxFiles(SHOWCASE).map((f) => PAGE.exec(readFileSync(f, 'utf8'))?.[1]).filter(Boolean));

function leaves(items: NavItem[]): NavItem[] {
    return items.flatMap((i) => (i.children ? leaves(i.children) : [i]));
}

describe('the showcase sidebar links to its pages (#1534)', () => {
    const all = [...leaves(designItems), ...leaves(componentItems)];

    it('found the entries and the pages', () => {
        expect(all.length).toBeGreaterThan(100);
        expect(routes.size).toBeGreaterThan(100);
    });

    it('every entry has an href, its route', () => {
        expect(all.filter((i) => !i.href).map((i) => i.key)).toEqual([]);
        expect(all.filter((i) => i.href !== i.key).map((i) => i.key)).toEqual([]);
    });

    it('every href is a route a page declares', () => {
        expect(all.filter((i) => !routes.has(i.href!)).map((i) => i.href)).toEqual([]);
    });
});
