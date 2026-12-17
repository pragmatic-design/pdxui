// One key, one default.
//
// `registerComponentStrings` merges, so two modules registering the same component key both "work"
// — and the winner is whichever loaded last. That is not a thing anyone should have to reason about:
// with `wizard.stepOf` declared as `Step {n} of {total}` in one file and `Step {current} of {total}`
// in another, load order decides which placeholder name the call site has to use, and a string that
// reads fine fails its tests.
import { describe, it, expect } from 'vitest';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';

const SRC = join(__dirname, '../../src');

function sources(dir: string, acc: string[] = []): string[] {
    for (const e of readdirSync(dir)) {
        const p = join(dir, e);
        if (statSync(p).isDirectory()) sources(p, acc);
        else if (e.endsWith('.ts')) acc.push(p);
    }
    return acc;
}

/** component → key → the files that declare a default for it. */
function declarations(): Map<string, Map<string, string[]>> {
    const out = new Map<string, Map<string, string[]>>();
    const add = (component: string, key: string, file: string): void => {
        if (!out.has(component)) out.set(component, new Map());
        const keys = out.get(component)!;
        keys.set(key, [...(keys.get(key) ?? []), file]);
    };

    for (const file of sources(SRC)) {
        const text = readFileSync(file, 'utf-8');
        const rel = file.slice(SRC.length + 1).replace(/\\/g, '/');

        // registerComponentStrings('name', { key: '…', … }), several keys to a line or one. Values and
        // comments emptied first: a default ending in a colon — 'Link URL:' — would read as a key `URL`,
        // and a placeholder's `}` — '{count}' — would end the object early (#1975).
        const code = text
            .replace(/^\s*\/\/.*$/gm, '')
            .replace(/'(?:[^'\\\n]|\\.)*'/g, (s, offset: number, all: string) =>
                (/registerComponentStrings\($/.test(all.slice(Math.max(0, offset - 25), offset)) ? s : "''"));
        for (const m of code.matchAll(/registerComponentStrings\('([\w-]+)',\s*\{([^}]*)\}/g)) {
            for (const k of m[2].matchAll(/([\w]+)\s*:\s*''/g)) add(m[1], k[1], rel);
        }
    }
    return out;
}

describe('component strings are declared exactly once', () => {
    it('finds declarations at all', () => {
        const d = declarations();
        expect(d.size, 'no component registers strings — the parser is broken').toBeGreaterThan(10);
        expect(d.get('wizard')?.has('stepOf'), 'a known key is seen').toBe(true);
        // A key that is not first on its line, after a value holding a `}`: the shape the scan once missed.
        expect(d.get('kanban')?.has('countLimit'), 'a key after `count: \'{count}\'` is seen').toBe(true);
    });

    it('no key has two defaults', () => {
        const clashes: string[] = [];
        for (const [component, keys] of declarations()) {
            for (const [key, files] of keys) {
                if (files.length > 1) clashes.push(`${component}.${key} in ${files.join(' and ')}`);
            }
        }
        expect(clashes, 'load order would decide which default wins').toEqual([]);
    });
});
