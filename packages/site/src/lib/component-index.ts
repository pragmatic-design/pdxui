// Build-time projection for the component cards and sidebar. The full API
// stays in the detail route, and the navigation metadata stays in Vite.
import { componentItems, type NavItem } from '../../../compiler/demo/showcase-new/nav-items';
import { galleryAliases, galleryExtensions } from '../../../compiler/demo/showcase-new/gallery-aliases';
import type { CemDecl } from './manifest';
import { summaries } from './summaries';

interface PackageManifest {
    package: string;
    manifest: { modules: { declarations: unknown[] }[] };
}

// The manifest is generated, so its entries are trusted — but "trusted" has to mean something, and
// a cast would say only that it compiles. It does not even do that: the JSON's declared element
// type is `Record<string, unknown>`, which does not overlap `CemDecl`.
//
// A predicate instead of an assertion: a declaration that lost `tagName`, `category` or `order`
// stops being one, and the count check turns that from a page quietly missing into a build that
// says which generator drifted.
function isCemDecl(d: unknown): d is Omit<CemDecl, 'package'> {
    if (!d || typeof d !== 'object') return false;
    const c = d as Partial<CemDecl>;
    return typeof c.tagName === 'string' && typeof c.category === 'string' && typeof c.order === 'number';
}

export function readDeclarations(packages: PackageManifest[]): CemDecl[] {
    const decls: CemDecl[] = [];
    for (const { package: name, manifest } of packages) {
        const rawDecls: unknown[] = manifest.modules.map(m => m.declarations[0]).filter(Boolean);
        const own = rawDecls.filter(isCemDecl);
        if (own.length !== rawDecls.length) {
            throw new Error(
                `${name}: ${rawDecls.length - own.length} of ${rawDecls.length} manifest declarations `
                + 'are missing tagName, category or order — the manifest and this reader disagree.',
            );
        }
        for (const d of own) decls.push({ ...d, package: name });
    }
    return decls.sort((a, b) => a.order - b.order);
}

// Reduce the shared navigation at build time. The site keeps its public tag URLs.
// Feature tabs have no card of their own and several tags can share one demo.
function galleryGroups() {
    const icons = new Map<string, string>();
    const groups: [string, string[]][] = [];
    function visit(items: NavItem[], path: string[]) {
        const pages: string[] = [];
        for (const item of items) {
            if (item.children) visit(item.children, [...path, item.label]);
            else if (item.key.startsWith('/components/')) {
                const name = item.key.slice('/components/'.length);
                pages.push(name);
                if (item.icon) icons.set(name, item.icon);
            }
        }
        if (pages.length) groups.push([path.join(' / '), pages]);
    }
    visit(componentItems, []);
    return { groups, icons };
}

const { groups, icons } = galleryGroups();

export function catalogIcon(tag: string): string {
    const name = tag.slice(4);
    if (name === 'link') return 'link';
    if (name === 'router-outlet') return 'layout';
    return icons.get(galleryAliases[name] || name) ?? 'box';
}

/** Follow the gallery navigation. Keep other packages and any new tags reachable. */
function byCategory(decls: CemDecl[]): { category: string; items: CemDecl[] }[] {
    const pages = new Map<string, CemDecl[]>();
    const pending = new Set(decls.filter(d => !galleryExtensions[d.tagName.slice(4)]));
    for (const d of pending) {
        const name = d.tagName.replace(/^pdx-/, '');
        const page = galleryAliases[name] || name;
        const items = pages.get(page) ?? [];
        items.push(d);
        pages.set(page, items);
    }
    const result = new Map<string, CemDecl[]>();
    for (const [category, names] of groups) {
        const items = names.flatMap(name => pages.get(name) ?? []).filter(d => pending.delete(d));
        if (items.length) result.set(category, items);
    }
    for (const d of pending) {
        const items = result.get(d.category) ?? [];
        items.push(d);
        result.set(d.category, items);
    }
    return Array.from(result, ([category, items]) => ({ category, items }));
}

export function componentIndex(decls: CemDecl[]) {
    return byCategory(decls).map(({ category, items }) => ({
        category,
        items: items.map(({ tagName, summary, description }) => {
            return { tagName, icon: catalogIcon(tagName), summary: summaries[tagName] || summary || description || '' };
        }),
    }));
}
