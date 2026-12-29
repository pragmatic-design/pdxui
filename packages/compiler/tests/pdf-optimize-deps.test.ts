// What pdx() tells the dev server about @pdxui/pdf (#1714). The behaviour it protects — no reload
// when the first PDF opens, a worker URL that still points at its file — is measured in the browser
// by packages/pdf/tests/conformance.ts, run in the dev server (project `dev`); this pins the decision on a real tree.

import { describe, it, expect, afterEach } from 'vitest';
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pdfOptimizeDeps } from '../src/optimize-deps';
import { pdx } from '../src/index';

const made: string[] = [];
function app(withPdfjs: boolean, nested = false): string {
    const root = mkdtempSync(join(tmpdir(), 'pdx-pdf-deps-'));
    made.push(root);
    writeFileSync(join(root, 'package.json'), '{"name":"app"}');
    if (withPdfjs) {
        mkdirSync(join(root, 'node_modules', 'pdfjs-dist'), { recursive: true });
        writeFileSync(join(root, 'node_modules', 'pdfjs-dist', 'package.json'), '{"name":"pdfjs-dist"}');
    }
    if (!nested) return root;
    const inner = join(root, 'apps', 'web');
    mkdirSync(inner, { recursive: true });
    return inner;
}
afterEach(() => { for (const d of made.splice(0)) rmSync(d, { recursive: true, force: true }); });

describe('pdfOptimizeDeps', () => {
    it('pre-bundles pdf.js and its worker module when the app has pdf.js', () => {
        expect(pdfOptimizeDeps(app(true)).include).toEqual(['pdfjs-dist', 'pdfjs-dist/build/pdf.worker.min.mjs']);
    });

    it('finds pdf.js in a node_modules further up, as Node would', () => {
        expect(pdfOptimizeDeps(app(true, true)).include).toContain('pdfjs-dist');
    });

    it('names nothing to pre-bundle without pdf.js: a missing dependency there fails the server', () => {
        expect(pdfOptimizeDeps(app(false)).include).toEqual([]);
    });

    it('finds the optional dependency next to a workspace PDF engine used through an alias', () => {
        const site = app(false);
        const engine = join(app(true), 'src', 'pdfjs.ts');
        expect(pdfOptimizeDeps(site, engine).alias).toMatch(/node_modules\/pdfjs-dist$/);
        expect(pdfOptimizeDeps(site, engine).include).toEqual(['pdfjs-dist', 'pdfjs-dist/build/pdf.worker.min.mjs']);
        expect(pdfOptimizeDeps(site, join(app(false), 'src', 'pdfjs.ts')).include).toEqual([]);
    });

    it('never pre-bundles @pdxui/pdf, whose worker URL is relative to its own file', () => {
        expect(pdfOptimizeDeps(app(false)).exclude).toEqual(['@pdxui/pdf']);
        expect(pdfOptimizeDeps(app(true)).exclude).toEqual(['@pdxui/pdf']);
    });
});

describe('pdx() hands it to Vite', () => {
    it('merges it into optimizeDeps, beside the .pdx.ts exclusion', () => {
        const root = app(true);
        const plugin = pdx({ autoAlias: false }).find((p) => typeof p.config === 'function');
        expect(plugin, 'no pdx() plugin has a config hook').toBeDefined();
        const config = (plugin!.config as (c: object, e: { command: string }) => { optimizeDeps?: { include?: string[]; exclude?: string[] } })({ root }, { command: 'serve' });
        expect(config.optimizeDeps?.include).toEqual(['pdfjs-dist', 'pdfjs-dist/build/pdf.worker.min.mjs']);
        expect(config.optimizeDeps?.exclude).toEqual(['*.pdx.ts', '@pdxui/pdf']);
    });
});
