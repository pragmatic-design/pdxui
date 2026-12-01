// A stylesheet a published module imports is named with its `.css` extension.
//
// Since #1564 every component imports its own sheet (`@pdxui/design/components/tabs`), and the
// compiler imports the sheet of a CSS-only class a template uses. In an app installed from npm those
// imports sit in `@pdxui/ui`'s dist, and Vite pre-bundles a dependency with esbuild before serving it
// in `vite dev`. Vite leaves a CSS import to itself only when the specifier ends in `.css`; one
// without the extension is bundled by esbuild into `.vite/deps/<dep>.css`, a file nothing loads.
// Measured on an app made by `pdx new` from the packed packages: pdx-button rendered unstyled (radius
// 0, 25 px high) with `@pdxui/design/surfaces/buttons`, and styled (8 px, 40 px) with
// `@pdxui/design/surfaces/buttons.css`. The production build was right either way.
//
// So every design import that can reach a dependency — ui's sources, and what the compiler injects —
// names the `.css` file, and the package exports that name.

import { describe, it, expect } from 'vitest';
import { readFileSync, readdirSync, existsSync, statSync } from 'node:fs';
import { join, extname } from 'node:path';
import { DROP_ZONE_SHEET, NATIVE_SHEET } from '../../compiler/src/class-sheet-imports';

const PACKAGES = join(__dirname, '..', '..');
const DESIGN = join(PACKAGES, 'design');
const exportsMap = (JSON.parse(readFileSync(join(DESIGN, 'package.json'), 'utf8')) as {
    exports: Record<string, string | Record<string, string>>;
}).exports;

/** Every file under `dir` with one of `exts`. */
function files(dir: string, exts: string[]): string[] {
    return readdirSync(dir).flatMap((name) => {
        const p = join(dir, name);
        if (statSync(p).isDirectory()) return files(p, exts);
        return exts.includes(extname(name)) ? [p] : [];
    });
}

/** The design specifiers a source imports. */
function designImports(text: string): string[] {
    // Match: import '@pdxui/design/…' (a side-effect import). Groups: [1]=the specifier
    return [...text.matchAll(/^\s*import\s+['"](@pdxui\/design\/[^'"]+)['"]/gm)].map((m) => m[1]);
}

/** The `development` target `specifier` resolves to through design's exports, patterns included. */
function developmentTarget(specifier: string): string | null {
    const sub = `.${specifier.slice('@pdxui/design'.length)}`;
    const pick = (t: string | Record<string, string>) => (typeof t === 'string' ? t : t.development);
    if (sub in exportsMap) return pick(exportsMap[sub]);
    for (const [key, target] of Object.entries(exportsMap)) {
        const star = key.indexOf('*');
        if (star < 0) continue;
        const [head, tail] = [key.slice(0, star), key.slice(star + 1)];
        if (sub.startsWith(head) && sub.endsWith(tail) && sub.length > head.length + tail.length) {
            return pick(target).replace('*', sub.slice(head.length, sub.length - tail.length));
        }
    }
    return null;
}

const uiImports = files(join(PACKAGES, 'ui', 'src'), ['.ts', '.pdx'])
    .flatMap((f) => designImports(readFileSync(f, 'utf8')).map((s) => ({ file: f.slice(PACKAGES.length + 1).replace(/\\/g, '/'), s })));

const classSheets = Object.values((JSON.parse(readFileSync(join(DESIGN, 'src', 'class-sheets.json'), 'utf8')) as {
    classes: Record<string, string[]>;
}).classes).flat();

const injected = [...new Set([...classSheets, DROP_ZONE_SHEET, NATIVE_SHEET])];

describe('a design stylesheet imported where a dependency can carry it', () => {
    it('ui imports its sheets: the scan finds them', () => {
        expect(uiImports.length).toBeGreaterThan(100);
    });

    it('ui names every sheet with its .css extension', () => {
        expect(uiImports.filter(({ s }) => !s.endsWith('.css')).map(({ file, s }) => `${file}: ${s}`)).toEqual([]);
    });

    it('the compiler injects every sheet by its .css name', () => {
        expect(injected.filter((s) => !s.endsWith('.css'))).toEqual([]);
    });

    it('design exports every one of those names, to a file that exists', () => {
        const all = [...new Set([...uiImports.map(({ s }) => s), ...injected])];
        const unresolved = all.filter((s) => {
            const target = developmentTarget(s);
            return !target || !existsSync(join(DESIGN, target));
        });
        expect(unresolved).toEqual([]);
    });
});
