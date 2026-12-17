// `pdx build` writes a brotli copy beside each file a browser downloads (#1975), so a server that
// sends a precompressed file as it is sends the smaller one. A copy is only worth writing when it is
// the same file: each `.br` is decompressed here and compared byte for byte with what it stands for.

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { mkdirSync, writeFileSync, readFileSync, readdirSync, existsSync } from 'fs';
import { join, extname } from 'path';
import { tmpdir } from 'os';
import { brotliDecompressSync } from 'zlib';
import buildCmd from '../src/commands/build';
import { removeTree, REMOVE_TREE_HOOK_TIMEOUT } from './remove-tree';

/** Enough text that brotli has something to save on the module and on the page. */
const SOURCE = Array.from({ length: 40 }, (_, i) =>
    `export function handler${i}(event) { document.body.dataset.last = 'handler ${i}: ' + event.type; }`).join('\n')
    + '\nfor (const h of [handler0, handler1]) document.addEventListener("click", h);\n';
const STYLE = Array.from({ length: 40 }, (_, i) => `.card-${i} { padding: ${i}px; color: oklch(0.5 0.1 ${i * 9}); }`).join('\n');

function tmpRoot(name: string): string {
    return join(tmpdir(), `pdx-brotli-${name}-${Date.now()}-${Math.floor(Math.random() * 1e6)}`);
}

/** Every file under `dir`, relative to it. */
function filesUnder(dir: string): string[] {
    return readdirSync(dir, { recursive: true, withFileTypes: true })
        .filter((e) => e.isFile())
        .map((e) => join(e.parentPath, e.name).slice(dir.length + 1));
}

/** The files a browser downloads, each with whether its `.br` is there and is the same bytes. */
function copies(dist: string): { file: string; br: 'same' | 'different' | 'none' }[] {
    const all = filesUnder(dist);
    return all.filter((f) => ['.js', '.css', '.html'].includes(extname(f))).map((file) => {
        const br = join(dist, `${file}.br`);
        if (!existsSync(br)) return { file, br: 'none' as const };
        const same = brotliDecompressSync(readFileSync(br)).equals(readFileSync(join(dist, file)));
        return { file, br: same ? 'same' as const : 'different' as const };
    });
}

describe('pdx build writes brotli copies', () => {
    let root: string;
    let prevCwd: string;
    let exitSpy: ReturnType<typeof vi.spyOn>;

    beforeEach(() => {
        root = tmpRoot('spa');
        mkdirSync(root, { recursive: true });
        writeFileSync(join(root, 'index.html'), '<!doctype html><html><head><title>Brotli</title>'
            + '<link rel="stylesheet" href="/style.css"></head><body><main>' + 'A paragraph of the page. '.repeat(20)
            + '</main><script type="module" src="/main.js"></script></body></html>\n');
        writeFileSync(join(root, 'main.js'), SOURCE);
        writeFileSync(join(root, 'style.css'), STYLE);
        prevCwd = process.cwd();
        exitSpy = vi.spyOn(process, 'exit').mockImplementation((() => undefined) as never);
        process.chdir(root);
    });

    afterEach(() => {
        process.chdir(prevCwd);
        exitSpy.mockRestore();
        removeTree(root);
    }, REMOVE_TREE_HOOK_TIMEOUT);

    it('SPA: every page, script and stylesheet has a .br that decompresses to its bytes', async () => {
        await (buildCmd as any).run({ args: { standalone: false, minify: true, sourcemap: 'false', compress: true } });
        const found = copies(join(root, 'dist'));
        // The control: the build wrote a page, a script and a stylesheet.
        expect(found.map((c) => extname(c.file)).sort()).toEqual(['.css', '.html', '.js']);
        expect(found.filter((c) => c.br !== 'same'), 'files with no .br, or a .br of other bytes').toEqual([]);
    }, 60_000);

    it('SPA: --no-compress writes none', async () => {
        await (buildCmd as any).run({ args: { standalone: false, minify: true, sourcemap: 'false', compress: false } });
        const dist = join(root, 'dist');
        expect(filesUnder(dist).length).toBeGreaterThan(0);
        expect(filesUnder(dist).filter((f) => f.endsWith('.br'))).toEqual([]);
    }, 60_000);
});

describe('pdx build --ssg writes brotli copies of its pages', () => {
    const roots: string[] = [];
    let prevCwd: string;
    let exitSpy: ReturnType<typeof vi.spyOn>;

    beforeEach(() => {
        prevCwd = process.cwd();
        exitSpy = vi.spyOn(process, 'exit').mockImplementation((() => undefined) as never);
    });

    afterEach(() => {
        process.chdir(prevCwd);
        exitSpy.mockRestore();
        for (const r of roots.splice(0)) removeTree(r);
    }, REMOVE_TREE_HOOK_TIMEOUT);

    it('each generated page has its .br, written after the page', async () => {
        const at = tmpRoot('ssg');
        roots.push(at);
        mkdirSync(join(at, 'src'), { recursive: true });
        writeFileSync(join(at, 'index.html'), '<!doctype html><html><head><title>Shop</title></head><body>'
            + '<pdx-router-outlet></pdx-router-outlet><script type="module" src="/src/main.js"></script></body></html>');
        writeFileSync(join(at, 'src', 'main.js'), "import '@pdxui/router';\n");
        const page = (route: string, text: string) =>
            `<template><h1>${text}</h1><p>${'Words on the page, enough to compress. '.repeat(20)}</p></template>\n`
            + `<script>\n@page '${route}';\n</script>\n`;
        writeFileSync(join(at, 'src', 'home.pdx'), page('/', 'Home'));
        writeFileSync(join(at, 'src', 'about.pdx'), page('/about', 'About'));
        process.chdir(at);

        const nodeEnv = process.env.NODE_ENV;
        process.env.NODE_ENV = 'production';
        try {
            await (buildCmd as any).run({ args: { standalone: false, ssg: true, minify: true, sourcemap: 'false', compress: true } });
        } finally { process.env.NODE_ENV = nodeEnv; }

        const dist = join(at, 'dist');
        expect(exitSpy).not.toHaveBeenCalled();
        // The about page is written by the static generation, after Vite's build: its copy says the
        // compression ran on what was finally on disk.
        const about = copies(dist).find((c) => c.file.replace(/\\/g, '/') === 'about/index.html');
        expect(about, 'the static generation wrote no about/index.html').toBeDefined();
        expect(about!.br).toBe('same');
    }, 180_000);
});
