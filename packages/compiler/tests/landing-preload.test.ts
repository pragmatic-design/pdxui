// The inline script that preloads the route a visitor lands on (#1975): run here against a fake
// `location` and `document`, it must pick the route the router would, and name that route's files.

import { describe, it, expect } from 'vitest';
import { landingPreloadScript, scriptHash } from '../src/landing-preload';
import type { BundleChunk, ScannedRoute } from '../src/plugin-utils';

/** A chunk built for one page, with its static imports and stylesheets. */
function chunk(fileName: string, page: string | null, imports: string[] = [], css: string[] = []): BundleChunk {
    return { type: 'chunk', fileName, facadeModuleId: page, imports, viteMetadata: { importedCss: new Set(css) } };
}

const BUNDLE: Record<string, BundleChunk> = {
    entry: { ...chunk('index.js', '/src/main.ts'), isEntry: true } as BundleChunk,
    home: chunk('home.js', '/src/home.pdx', ['shell.js'], ['home.css']),
    shell: chunk('shell.js', null, [], ['shell.css']),
    import: chunk('import.js', '/src/import.pdx', ['shell.js']),
    customer: chunk('customer.js', '/src/customer.pdx', ['shell.js', 'grid.js']),
    customerTab: chunk('customer-tab.js', '/src/customer-tab.pdx'),
    ticket: chunk('ticket.js', '/src/ticket.pdx', [], ['ticket.css']),
    docs: chunk('docs.js', '/src/docs.pdx'),
    files: chunk('files.js', '/src/files.pdx'),
    grid: chunk('grid.js', null),
};

const ROUTES: ScannedRoute[] = [
    { path: '/', file: '/src/home.pdx', tag: 'app-home' },
    { path: '/customers/import', file: '/src/import.pdx', tag: 'app-import' },
    { path: '/customers/:id', file: '/src/customer.pdx', tag: 'app-customer', hasOutlet: true },
    { path: '/customers/:id/orders', file: '/src/customer-tab.pdx', tag: 'app-customer-tab' },
    { path: '/tickets/:id(number)', file: '/src/ticket.pdx', tag: 'app-ticket' },
    { path: '/docs/*', file: '/src/docs.pdx', tag: 'app-docs' },
    { path: '/files/:name.:ext', file: '/src/files.pdx', tag: 'app-files' },
    { path: '/old', file: '', tag: '', redirect: '/' },
];

/** The hrefs and rels the script appends to the head when the page is at `pathname`. */
function run(script: string, pathname: string): { rel: string; as?: string; href: string; crossOrigin?: string }[] {
    const appended: { rel: string; as?: string; href: string; crossOrigin?: string }[] = [];
    const document = {
        createElement: () => ({} as { rel: string; as?: string; href: string; crossOrigin?: string }),
        head: { appendChild: (l: { rel: string; as?: string; href: string; crossOrigin?: string }) => { appended.push({ ...l }); } },
    };
    new Function('location', 'document', script)({ pathname }, document);
    return appended;
}

const hrefs = (script: string, pathname: string) => run(script, pathname).map((l) => l.href);

describe('the landing preload script', () => {
    // What the head already names for `/`: home's chunk, the shell and their stylesheets.
    const named = new Set(['home.js', 'shell.js', 'home.css', 'shell.css']);
    const script = landingPreloadScript(BUNDLE, ROUTES, named, '/app/');

    it('names a static route\'s files under the base, scripts as modulepreload and stylesheets as style preloads', () => {
        // Its own chunk; the shell it imports is named already.
        expect(run(script, '/customers/import')).toEqual([{ rel: 'modulepreload', href: '/app/import.js', crossOrigin: '' }]);
        expect(run(script, '/')).toEqual([]);   // the landing route: the head names all of it
        expect(run(script, '/tickets/12')).toEqual([
            { rel: 'modulepreload', href: '/app/ticket.js', crossOrigin: '' },
            { rel: 'preload', as: 'style', href: '/app/ticket.css', crossOrigin: '' },
        ]);
        expect(run(script, '/customers/7')).toEqual([
            { rel: 'modulepreload', href: '/app/customer.js', crossOrigin: '' },
            { rel: 'modulepreload', href: '/app/grid.js', crossOrigin: '' },
        ]);
    });

    it('prefers a static path over a dynamic one, as the router does', () => {
        // `/customers/import` also matches `/customers/:id`; the static route wins and adds nothing.
        expect(hrefs(script, '/customers/import')).not.toContain('/app/customer.js');
    });

    it('names the files of the routes a nested route renders inside', () => {
        expect(hrefs(script, '/customers/7/orders')).toEqual(['/app/customer.js', '/app/grid.js', '/app/customer-tab.js']);
    });

    it('holds a param to its constraint', () => {
        expect(hrefs(script, '/tickets/12')).toEqual(['/app/ticket.js', '/app/ticket.css']);
        expect(hrefs(script, '/tickets/abc')).toEqual([]);
    });

    it('lets a trailing * take one or more segments, and not none', () => {
        expect(hrefs(script, '/docs/a/b')).toEqual(['/app/docs.js']);
        expect(hrefs(script, '/docs')).toEqual([]);
    });

    it('reads a trailing slash as the route without it', () => {
        expect(hrefs(script, '/tickets/12/')).toEqual(['/app/ticket.js', '/app/ticket.css']);
    });

    it('leaves a pattern that is not made of whole segments, and an address no route matches, as they were', () => {
        expect(hrefs(script, '/files/a.txt')).toEqual([]);
        expect(hrefs(script, '/nowhere')).toEqual([]);
    });

    it('is empty when no route adds a file to what the head names', () => {
        const all = new Set(Object.values(BUNDLE).map((c) => c.fileName!).concat(['home.css', 'shell.css', 'ticket.css']));
        expect(landingPreloadScript(BUNDLE, ROUTES, all, '/')).toBe('');
    });

    it('gives the CSP source that allows it', () => {
        expect(scriptHash(script)).toMatch(/^'sha256-[A-Za-z0-9+/]+=*'$/);
    });
});
