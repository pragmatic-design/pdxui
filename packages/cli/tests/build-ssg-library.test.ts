// Library components a generated page holds render on the server (#160).
//
// `pdx build --ssg` stops when a component reads the browser while it renders. Generating pdxui.com, five
// of the library's did: pdx-bottom-sheet (its cleanup reached `document`), pdx-sparkline (a
// MutationObserver on <html> made in its setup), pdx-command (its hotkey effect listened on `document`),
// pdx-page-header (its title was built with document.createElement) and pdx-signature-pad (a value
// shown made an `Image`). An app with any of them on a page could not be generated.

import { describe, it, expect, afterAll } from 'vitest';
import { mkdirSync, writeFileSync, readFileSync } from 'fs';
import { join } from 'path';
import { tmpdir } from 'os';
import { buildSsg } from '../src/commands/build-ssg';
import { resolveConfig } from '../src/config/loader';
import { removeTree, REMOVE_TREE_HOOK_TIMEOUT } from './remove-tree';

const INDEX = '<!doctype html><html><head><title>Library</title></head><body>'
    + '<pdx-router-outlet></pdx-router-outlet><script type="module" src="/src/main.js"></script></body></html>';

// A 1×1 transparent PNG: a signature value the pad shows.
const PNG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=';

const PAGE = `<template>
  <pdx-page-header title="Orders" heading-level="2"></pdx-page-header>
  <pdx-sparkline data="1,3,2,5" label="Sales"></pdx-sparkline>
  <pdx-command placeholder="Search"></pdx-command>
  <pdx-bottom-sheet><p>Sheet</p></pdx-bottom-sheet>
  <pdx-signature-pad label="Signature" value="${PNG}"></pdx-signature-pad>
</template>
<script>
@page '/';
</script>
`;

let root = '';
afterAll(() => { if (root) removeTree(root); }, REMOVE_TREE_HOOK_TIMEOUT);

describe('a generated page with library components', () => {
    it('renders pdx-page-header, pdx-sparkline, pdx-command, pdx-bottom-sheet and pdx-signature-pad', async () => {
        root = join(tmpdir(), `pdx-ssg-library-${Date.now()}-${Math.floor(Math.random() * 1e6)}`);
        mkdirSync(join(root, 'src'), { recursive: true });
        writeFileSync(join(root, 'index.html'), INDEX);
        writeFileSync(join(root, 'src', 'main.js'), "import '@pdxui/router';\n");
        writeFileSync(join(root, 'src', 'home.pdx'), PAGE);
        const nodeEnv = process.env.NODE_ENV;
        process.env.NODE_ENV = 'production';
        let report;
        try {
            report = await buildSsg(root, resolveConfig({}, root), join(root, 'dist'), false);
        } finally {
            process.env.NODE_ENV = nodeEnv;
        }
        expect(report.pages.map((p) => p.file)).toEqual(['index.html']);
        expect(report.pages[0].skipped, 'a component was written as an empty host').toEqual([]);
        const html = readFileSync(join(root, 'dist', 'index.html'), 'utf-8');
        // The page header's title, at the level it asks for, in the page.
        expect(html).toMatch(/<h2 class="pdx-page-header-title" data-part="title">(<!--pdx-->)?Orders/);
        for (const tag of ['pdx-sparkline', 'pdx-command', 'pdx-bottom-sheet', 'pdx-signature-pad']) {
            expect(html, `${tag} is not in the page`).toMatch(new RegExp(`<${tag}\\b[^>]*data-pdx-ssr=`));
        }
    }, 180_000);
});
