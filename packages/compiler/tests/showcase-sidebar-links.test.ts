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
import { galleryAliases, galleryExtensions, galleryPlayground } from '../demo/showcase-new/gallery-aliases';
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

    it('every group and link has a shipped icon, including blocks and services', () => {
        const icons = new Set(readdirSync(join(SHOWCASE, '../../../ui/src/icon/pragmatic')));
        function missing(items: NavItem[]): string[] {
            return items.flatMap(item => [
                ...(!item.icon || !icons.has(item.icon + '.ts') ? [item.key] : []),
                ...missing(item.children ?? []),
            ]);
        }
        expect(missing([...designItems, ...componentItems])).toEqual([]);
    });

    it('found the entries and the pages', () => {
        expect(all.length).toBeGreaterThan(100);
        expect(routes.size).toBeGreaterThan(100);
    });

    it('every component has a link to its own or its shared gallery', () => {
        const manifest = JSON.parse(readFileSync(join(SHOWCASE, '../../../ui/custom-elements.json'), 'utf8'));
        const tags: string[] = manifest.modules.flatMap((m: { declarations: { tagName?: string }[] }) =>
            m.declarations.flatMap(d => d.tagName ? [d.tagName.slice(4)] : []));
        const links = new Set(leaves(componentItems).map(item => item.href));
        expect(tags.length).toBeGreaterThan(100);
        // Calendar has a dedicated site demo. In the showcase the standalone
        // calendar is part of the DatePicker page.
        const destinations: Record<string, string> = { ...galleryAliases, calendar: 'date-picker' };
        expect(tags.filter(tag => !links.has('/components/' + (destinations[tag] ?? tag)))).toEqual([]);
    });

    it('each interactive gallery has a registered playground target, including feature pages', () => {
        const manifest = JSON.parse(readFileSync(join(SHOWCASE, '../../../ui/custom-elements.json'), 'utf8'));
        const tags = new Set<string>(manifest.modules.flatMap((m: { declarations: { tagName?: string }[] }) =>
            m.declarations.map(d => d.tagName).filter(Boolean)));
        const providers = new Set(['provide', 'data-source', 'overlay-outlet']);
        const pages = Array.from(routes).filter((path): path is string => !!path?.startsWith('/components/'))
            .map(path => path.slice('/components/'.length));
        expect(pages.length).toBeGreaterThan(140);
        expect(pages.filter(name => providers.has(name)
            ? !!galleryPlayground(name)
            : !tags.has(galleryPlayground(name) ?? ''))).toEqual([]);
    });

    it('every entry has an href, its route', () => {
        expect(all.filter((i) => !i.href).map((i) => i.key)).toEqual([]);
        expect(all.filter((i) => i.href !== i.key).map((i) => i.key)).toEqual([]);
    });

    it('every showcase gallery is reachable directly or through its parent gallery', () => {
        const links = new Set(all.map(item => item.href));
        for (const [extension, parent] of Object.entries(galleryExtensions)) {
            const route = '/components/' + extension;
            expect(links.has('/components/' + parent)).toBe(true);
            expect(routes.has(route)).toBe(true);
            expect(links.has(route)).toBe(false);
            links.add(route);
        }
        expect([...routes].filter(route => route && /^\/(components|infra|design|blocks)\//.test(route) && !links.has(route))).toEqual([]);
    });

    it('every href is a route a page declares', () => {
        expect(all.filter((i) => !routes.has(i.href!)).map((i) => i.href)).toEqual([]);
    });
});
