// `pdx({ removeDeadCss: true })` on real builds: a file's name says what is in it.
//
// Vite names a stylesheet by the hash of what its source holds, and a deployment serves a hashed file
// as one that never changes. Which rules are dead depends on the app's scripts, not on the stylesheet:
// two builds of the same CSS, one whose scripts write a class and one whose scripts do not, ship
// different text. Under one name, a reader who has the first in cache keeps it, and the class the
// second build starts writing has no rule. So the names must differ wherever the contents do: the
// stylesheet's, and every file's that names it.

import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { build } from 'vite';
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pdx } from '../src/plugin';

const INDEX = '<!doctype html><html><head><title>x</title></head><body><div id="app"></div>'
    + '<script type="module" src="/src/main.js"></script></body></html>';
// The entry's stylesheet: one rule the entry uses, one only the page may use, one nothing uses.
const SHELL_CSS = '.shell{display:grid}\n.stack{display:flex;flex-direction:column}\n.never-used{color:pink}\n';
const PAGE_CSS = '.box{padding:4px}\n';
const ENTRY = `import './shell.css';\ndocument.body.className = 'shell';\nimport('./page.js').then((m) => m.show());\n`;
/** The page, writing `classes` on its element: the only thing that differs between two builds. */
const page = (classes: string): string => `import './page.css';\nexport function show() { const el = document.createElement('div'); el.className = '${classes}'; document.getElementById('app').appendChild(el); }\n`;

interface Output { type: string; fileName: string; code?: string; source?: string | Uint8Array }
/** A build's files: name → text. */
type Files = Map<string, string>;

const roots: string[] = [];
/** Build an app of `sources` (path under src → text) beside the shared index.html; `pages` are further entry pages, name → script under src. */
async function buildFiles(sources: Record<string, string>, removeDeadCss: boolean, pages: Record<string, string> = {}, assetFileNames?: string): Promise<Files> {
    const root = mkdtempSync(join(tmpdir(), 'pdx-dead-css-'));
    roots.push(root);
    mkdirSync(join(root, 'src'), { recursive: true });
    writeFileSync(join(root, 'index.html'), INDEX, 'utf-8');
    for (const [name, script] of Object.entries(pages)) writeFileSync(join(root, name), INDEX.replace('/src/main.js', `/src/${script}`), 'utf-8');
    for (const [name, source] of Object.entries(sources)) writeFileSync(join(root, 'src', name), source, 'utf-8');
    const rollupOptions = {
        ...(Object.keys(pages).length ? { input: ['index.html', ...Object.keys(pages)].map((name) => join(root, name)) } : {}),
        ...(assetFileNames ? { output: { assetFileNames } } : {}),
    };
    const input = Object.keys(rollupOptions).length ? { rollupOptions } : {};
    const result = await build({
        root,
        configFile: false,
        logLevel: 'silent',
        plugins: [pdx({ devtools: false, splash: false, removeDeadCss })],
        build: { write: false, manifest: true, ...input },
    });
    const output = ((Array.isArray(result) ? result[0] : result) as { output: Output[] }).output;
    return new Map(output.map((o) => [o.fileName, o.type === 'chunk' ? o.code ?? '' : typeof o.source === 'string' ? o.source : new TextDecoder().decode(o.source)]));
}
const buildApp = (classes: string, removeDeadCss: boolean): Promise<Files> =>
    buildFiles({ 'main.js': ENTRY, 'page.js': page(classes), 'shell.css': SHELL_CSS, 'page.css': PAGE_CSS }, removeDeadCss);

// A chain, in an app of two pages: one page loads an opener, and the opener loads a panel with its
// stylesheet; the other page has a tool that has nothing to do with either. The opener is the file
// that NAMES the panel's stylesheet. When the tool starts writing a class the panel's stylesheet has a
// rule for, that stylesheet changes, and the opener has to change its name too. Nothing it imports
// has changed: with two pages the helper a loading chunk imports is a chunk of its own, not an entry,
// so the opener depends on neither page. Only what this build adds to every chunk's hash renames it.
const ADMIN = { 'admin.html': 'admin.js' };
const chain = (toolClasses: string): Record<string, string> => ({
    'main.js': `import('./opener.js').then((m) => m.open());\n`,
    'admin.js': `import('./tool.js').then((m) => m.run());\n`,
    'opener.js': `export function open() { return import('./panel.js').then((m) => m.show()); }\n`,
    'panel.js': `import './panel.css';\nexport function show() { document.body.className = 'panel'; }\n`,
    'panel.css': '.panel{display:block}\n.stack{display:flex}\n',
    'tool.js': `export function run() { const el = document.createElement('i'); el.className = '${toolClasses}'; document.body.appendChild(el); }\n`,
});

const shellCss = (files: Files): [string, string] => [...files].find(([name, text]) => name.endsWith('.css') && text.includes('.shell'))!;
/** Every `assets/…` file a text names. */
const named = (text: string): string[] => [...text.matchAll(/assets\/[\w.-]+\.(?:css|js)/g)].map((m) => m[0]);

let without: Files, withStack: Files, again: Files, offWithout: Files, offWith: Files, chainWithout: Files, chainWith: Files, plainNames: Files;
beforeAll(async () => {
    const log = console.log;
    console.log = () => {};
    try {
        without = await buildApp('box', true);
        withStack = await buildApp('box stack', true);
        again = await buildApp('box', true);
        offWithout = await buildApp('box', false);
        offWith = await buildApp('box stack', false);
        chainWithout = await buildFiles(chain('tool'), true, ADMIN);
        chainWith = await buildFiles(chain('tool stack'), true, ADMIN);
        plainNames = await buildFiles({ 'main.js': ENTRY, 'page.js': page('box'), 'shell.css': SHELL_CSS, 'page.css': PAGE_CSS }, true, {}, 'assets/[name][extname]');
    } finally {
        console.log = log;
    }
}, 240_000);
afterAll(() => { for (const root of roots) rmSync(root, { recursive: true, force: true }); });

describe('two builds of the same CSS whose scripts write different classes', () => {
    it('ship the rule where it is written and leave it out where it is not', () => {
        expect(shellCss(without)[1]).not.toContain('.stack');
        expect(shellCss(withStack)[1]).toContain('.stack');
        for (const files of [without, withStack]) expect(shellCss(files)[1]).not.toContain('never-used');
        // The control: with the option off both ship the whole stylesheet, under Vite's own one name.
        expect(shellCss(offWithout)[1]).toContain('.stack');
        expect(shellCss(offWithout)[0]).toBe(shellCss(offWith)[0]);
        expect(shellCss(offWithout)[1]).toBe(shellCss(offWith)[1]);
    });

    it('give the stylesheet a name of its own in each', () => {
        expect(shellCss(without)[0]).not.toBe(shellCss(withStack)[0]);
    });

    it('give it a name no longer than Vite\'s: it is written in every script that loads the stylesheet', () => {
        // The showcase writes its stylesheets' names 1,890 times: nine more characters each, a second
        // hash after the first, were 0.7 KB gzip of scripts, a third of what the removal took off the CSS.
        const vites = shellCss(offWithout)[0];
        for (const files of [without, withStack]) {
            expect(shellCss(files)[0]).toHaveLength(vites.length);
            expect(shellCss(files)[0]).toMatch(/^assets\/index-[\w-]{8}\.css$/);
        }
    });

    it('never put two different texts under one name', () => {
        const clash = [...without].filter(([name, text]) => !name.endsWith('.html') && !name.startsWith('.vite/') && withStack.has(name) && withStack.get(name) !== text).map(([name]) => name);
        expect(clash, 'files of the two builds with one name and two contents').toEqual([]);
    });

    it('name only files they ship, in the page, the scripts and the manifest', () => {
        for (const files of [without, withStack]) {
            const missing = [...files].flatMap(([from, text]) => named(text).filter((name) => !files.has(name)).map((name) => `${from} → ${name}`));
            expect(missing).toEqual([]);
            // The page links the stylesheet the build ships, by the name it has now.
            expect(files.get('index.html')).toContain(shellCss(files)[0]);
        }
    });
});

describe('the same build made twice', () => {
    it('has the same files, name by name and text by text', () => {
        expect([...again.keys()].sort()).toEqual([...without.keys()].sort());
        for (const [name, text] of without) expect(again.get(name), name).toBe(text);
    });
});

describe('a chunk that names a stylesheet and does not import the script that changed it', () => {
    const panelCss = (files: Files): string => [...files.keys()].find((name) => name.endsWith('.css') && files.get(name)!.includes('.panel'))!;
    /** The opener: the chunk that loads the panel, and so names its stylesheet. */
    const opener = (files: Files): string => [...files.keys()].find((name) => name.endsWith('.js') && files.get(name)!.includes(panelCss(files).replace('assets/', '')))!;

    it('is the case the fixture builds: the panel\'s stylesheet differs, and the opener names it', () => {
        expect(chainWithout.get(panelCss(chainWithout))).not.toContain('.stack');
        expect(chainWith.get(panelCss(chainWith))).toContain('.stack');
        expect(panelCss(chainWithout)).not.toBe(panelCss(chainWith));
        for (const files of [chainWithout, chainWith]) {
            expect(opener(files), 'a chunk names the panel stylesheet').toBeTruthy();
            // The opener does not carry the tool's class: it is not the chunk whose source changed.
            expect(files.get(opener(files))).not.toContain('tool');
        }
    });

    it('has a name of its own in each build, with the stylesheet it names', () => {
        expect(opener(chainWithout)).not.toBe(opener(chainWith));
        const clash = [...chainWithout].filter(([name, text]) => !name.endsWith('.html') && !name.startsWith('.vite/') && chainWith.has(name) && chainWith.get(name) !== text).map(([name]) => name);
        expect(clash, 'files of the two builds with one name and two contents').toEqual([]);
    });

    it('names only files the build ships', () => {
        for (const files of [chainWithout, chainWith]) {
            expect([...files].flatMap(([from, text]) => named(text).filter((name) => !files.has(name)).map((name) => `${from} → ${name}`))).toEqual([]);
        }
    });
});

describe('a build whose asset names carry no hash', () => {
    it('keeps them: a name that promises nothing is not given a hash, and the rules still go', () => {
        const sheets = [...plainNames.keys()].filter((name) => name.endsWith('.css')).sort();
        expect(sheets).toEqual(['assets/index.css', 'assets/page.css']);
        expect(plainNames.get('assets/index.css')).not.toContain('.stack');
        expect(plainNames.get('assets/index.css')).not.toContain('never-used');
        expect(plainNames.get('assets/index.css')).toContain('.shell');
        expect([...plainNames].flatMap(([from, text]) => named(text).filter((name) => !plainNames.has(name)).map((name) => `${from} → ${name}`))).toEqual([]);
    });
});
