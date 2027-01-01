// V8's compile hint on real builds: which scripts carry it, and what it must not disturb.
//
// The hint is one comment line at the top of a script. Three things can go wrong with one line: the
// minifier takes it out, a file keeps its name while its text changes, and the source map points every
// position one line too high. Each is read here off a Vite build.

import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { build } from 'vite';
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pdx } from '../src/plugin';
import { COMPILE_HINT, COMPILE_HINT_MIN_BYTES, startupChunks } from '../src/compile-hints-plugin';

const INDEX = '<!doctype html><html><head><title>x</title></head><body><div id="app"></div>'
    + '<script type="module" src="/src/main.js"></script></body></html>';
// Text the entry holds, so that it is a script of the size the comment is written on.
const WORDS = Array.from({ length: 400 }, (_, i) => `word-${i}`);
// An entry that runs as the page loads, and a panel it loads only when it is asked for.
const SOURCES: Record<string, string> = {
    'main.js': `import { greet } from './shared.js';\nconst words = ${JSON.stringify(WORDS)};\ndocument.body.textContent = greet('entry') + words.length;\n`
        + `document.body.addEventListener('click', () => import('./panel.js').then((m) => m.open()));\n`,
    'shared.js': `export function greet(who) { return 'hello ' + who; }\n`,
    // With a stylesheet of its own: the entry then holds the list of files the panel needs, which Vite
    // writes as the first line of a script once the chunks are rendered.
    'panel.css': 'dialog{padding:4px}\n',
    'panel.js': `import './panel.css';\nexport function open() { const el = document.createElement('dialog'); el.textContent = 'panel'; document.body.appendChild(el); el.showModal(); }\n`,
};

interface Output { type: string; fileName: string; isEntry?: boolean; code?: string; source?: string | Uint8Array }
const roots: string[] = [];
async function buildApp(compileHints: boolean | undefined, sourcemap = false, sources = SOURCES): Promise<Output[]> {
    const root = mkdtempSync(join(tmpdir(), 'pdx-compile-hints-'));
    roots.push(root);
    mkdirSync(join(root, 'src'), { recursive: true });
    writeFileSync(join(root, 'index.html'), INDEX, 'utf-8');
    for (const [name, source] of Object.entries(sources)) writeFileSync(join(root, 'src', name), source, 'utf-8');
    const result = await build({
        root,
        configFile: false,
        logLevel: 'silent',
        plugins: [pdx({ devtools: false, splash: false, ...(compileHints === undefined ? {} : { compileHints }) })],
        build: { write: false, sourcemap },
    });
    return ((Array.isArray(result) ? result[0] : result) as { output: Output[] }).output;
}
const entryOf = (output: Output[]): Output => output.find((o) => o.type === 'chunk' && o.isEntry)!;
const panelOf = (output: Output[]): Output => output.find((o) => o.type === 'chunk' && !o.isEntry && o.code!.includes('showModal'))!;
const mapOf = (output: Output[], chunk: Output): { mappings: string; sources: string[] } =>
    JSON.parse(output.find((o) => o.fileName === `${chunk.fileName}.map`)!.source as string) as { mappings: string; sources: string[] };

describe('the compile hint on a build', () => {
    let marked: Output[];
    let plain: Output[];
    beforeAll(async () => {
        marked = await buildApp(undefined);
        plain = await buildApp(false);
    }, 120_000);
    afterAll(() => { for (const root of roots) rmSync(root, { recursive: true, force: true }); });

    it('is the first line of the entry, after the minifier has run', () => {
        const code = entryOf(marked).code!;
        expect(code.startsWith(`${COMPILE_HINT}\n`)).toBe(true);
        // Once, and above the line Vite writes first in a script that loads others: the list of the
        // files they need. The comment was the second line before the plugin moved it, and V8 reads
        // it only at the top.
        const lines = code.trimEnd().split('\n');
        expect(lines.filter((line) => line === COMPILE_HINT)).toHaveLength(1);
        expect(lines[1].startsWith('const __vite__mapDeps=')).toBe(true);
        // Minified: the build's own code is one line under those two.
        expect(lines).toHaveLength(3);
    });

    it('is on a script of a size worth compiling ahead, which the entry here is', () => {
        expect(entryOf(plain).code!.length).toBeGreaterThan(COMPILE_HINT_MIN_BYTES);
    });

    it('is not on an entry too small to be worth it', async () => {
        const small = await buildApp(undefined, false, { ...SOURCES, 'main.js': `import { greet } from './shared.js';\ndocument.body.textContent = greet('entry');\n` });
        expect(entryOf(small).code!.length).toBeLessThan(COMPILE_HINT_MIN_BYTES);
        expect(entryOf(small).code!.includes(COMPILE_HINT)).toBe(false);
    }, 120_000);

    it('is not on a chunk a click loads', () => {
        expect(panelOf(marked).code!.includes(COMPILE_HINT)).toBe(false);
    });

    it('is on no script with `compileHints: false`, which is otherwise the same script', () => {
        for (const file of plain) if (file.type === 'chunk') expect(file.code!.includes(COMPILE_HINT)).toBe(false);
        // The marked entry names the panel's file, whose own name the entry's enters: taken out, the
        // two entries differ by the comment and by the names hashed from it.
        const strip = (code: string): string => code.replace(`${COMPILE_HINT}\n`, '').replace(/[\w-]+\.js/g, 'FILE.js');
        expect(strip(entryOf(marked).code!)).toBe(strip(entryOf(plain).code!));
    });

    it('gives the entry a name of its own: a file that holds other text is another file', () => {
        expect(entryOf(marked).fileName).not.toBe(entryOf(plain).fileName);
    });

    it('is the same build made twice', async () => {
        const again = await buildApp(undefined);
        expect(again.map((o) => o.fileName).sort()).toEqual(marked.map((o) => o.fileName).sort());
        expect(entryOf(again).code).toBe(entryOf(marked).code);
    }, 120_000);
});

/** A source map's positions: for each line of the built file, column → where it comes from. */
function positions(map: { mappings: string; sources: string[] }): Map<number, string>[] {
    const DIGITS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
    let source = 0, line = 0, column = 0;
    return map.mappings.split(';').map((row) => {
        const out = new Map<number, string>();
        let generated = 0;
        for (const segment of row ? row.split(',') : []) {
            const fields: number[] = [];
            let value = 0, shift = 0;
            for (const char of segment) {
                const digit = DIGITS.indexOf(char);
                value += (digit & 31) << shift;
                if (digit & 32) { shift += 5; continue; }
                fields.push(value & 1 ? -(value >> 1) : value >> 1);
                value = 0; shift = 0;
            }
            generated += fields[0];
            if (fields.length < 4) continue;
            source += fields[1]; line += fields[2]; column += fields[3];
            out.set(generated, `${map.sources[source]}:${line}:${column}`);
        }
        return out;
    });
}

describe('the compile hint and the source map', () => {
    let marked: Output[];
    let plain: Output[];
    beforeAll(async () => {
        marked = await buildApp(undefined, true);
        plain = await buildApp(false, true);
    }, 120_000);

    it('moves every position of the entry one line down, to the same place in the sources', () => {
        const before = positions(mapOf(plain, entryOf(plain)));
        const after = positions(mapOf(marked, entryOf(marked)));
        // The comment's line comes from no source.
        expect(after[0].size).toBe(0);
        let read = 0;
        before.forEach((row, line) => {
            for (const [column, origin] of row) {
                expect(after[line + 1].get(column), `line ${line}, column ${column}`).toBe(origin);
                read++;
            }
        });
        // Not a comparison of nothing with nothing: the entry has positions, and they name its sources.
        expect(read).toBeGreaterThan(10);
        expect(before.some((row) => [...row.values()].some((origin) => origin.includes('main.js')))).toBe(true);
    });

    it('leaves the map of a chunk it did not mark as it was', () => {
        expect(mapOf(marked, panelOf(marked)).mappings).toBe(mapOf(plain, panelOf(plain)).mappings);
    });
});

describe('the chunks that run as a page starts', () => {
    const chunk = (fileName: string, isEntry: boolean, moduleIds: string[], imports: string[]) => ({ fileName, isEntry, moduleIds, imports });
    const chunks = Object.fromEntries([
        chunk('entry.js', true, ['/app/src/main.js'], ['runtime.js']),
        chunk('runtime.js', false, ['/app/node_modules/core/index.js'], []),
        chunk('customers.js', false, ['/app/src/pages/customers.pdx'], ['grid.js', 'runtime.js']),
        chunk('grid.js', false, ['/app/node_modules/ui/grid.js'], ['runtime.js']),
        chunk('grid-export.js', false, ['/app/node_modules/ui/grid-export.js'], ['grid.js']),
        chunk('about.js', false, ['/app/src/pages/about.pdx'], ['about.js']),
    ].map((c) => [c.fileName, c]));

    it('are the entry, each route\'s chunk and what those import statically', () => {
        const found = startupChunks(chunks, ['C:\\app\\src\\pages\\customers.pdx'.replace('C:', ''), '/app/src/pages/about.pdx']);
        expect([...found].sort()).toEqual(['about.js', 'customers.js', 'entry.js', 'grid.js', 'runtime.js']);
    });

    it('are not a chunk only a dynamic import reaches', () => {
        expect(startupChunks(chunks, ['/app/src/pages/customers.pdx']).has('grid-export.js')).toBe(false);
    });

    it('with no route are the entry and what it imports', () => {
        expect([...startupChunks(chunks, [])].sort()).toEqual(['entry.js', 'runtime.js']);
    });
});
