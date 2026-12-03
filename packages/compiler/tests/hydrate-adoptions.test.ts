// A module compiled to hydrate registers the adoption of the blocks its template calls, and no other
// (#1595): the app's bundle then holds only those blocks' code. A module compiled for the client as it
// always is, or for the server, registers none.

import { describe, it, expect } from 'vitest';
import { compile } from '../src/plugin';

const TEMPLATE = '<div>@if (open) { <p>open</p> }</div><ul>@for (rows as r; track r.id) { <li>{{ r.name }}</li> }</ul>';
const SCRIPT = "let open = $signal(true); let rows = $signal([{ id: 1, name: 'a' }]);";

function compiled(options: { hydrate?: boolean; ssr?: boolean }, template = TEMPLATE): string {
    const src = `<template>${template}</template>\n<script>\n${SCRIPT}\n</script>\n`;
    return compile(src, 'blocks.pdx', [], undefined, { production: true, ...options }).code;
}

describe('the adoptions a module compiled to hydrate registers', () => {
    it('registers the kinds of block its template calls, at module level, imported from core\'s hydrate entry', () => {
        const code = compiled({ hydrate: true });
        expect(code).toMatch(/^useAdoption\(adoptList,adoptWhen\);$/m);
        expect(code).toContain("import { useAdoption, adoptList, adoptWhen } from '@pdxui/core/hydrate';");
        // Not from the barrel: there it changed how a bundler splits core for an app that never hydrates.
        const barrel = /import \{([^}]*)\} from '@pdxui\/core';/.exec(code)?.[1] ?? '';
        expect(barrel).not.toMatch(/\b(useAdoption|adoptList|adoptWhen)\b/);
    });

    it('registers no kind its template does not call', () => {
        const code = compiled({ hydrate: true });
        for (const name of ['adoptVirtualList', 'adoptDefer', 'adoptAwait', 'adoptBoundary', 'adoptDynamic', 'adoptMatch']) {
            expect(code).not.toContain(name);
        }
    });

    it('registers nothing for a template with no block', () => {
        expect(compiled({ hydrate: true }, '<p>static</p>')).not.toContain('useAdoption');
    });

    it('registers nothing when not compiled to hydrate, nor for the server', () => {
        expect(compiled({})).not.toContain('useAdoption');
        expect(compiled({ ssr: true })).not.toContain('useAdoption');
    });
});
