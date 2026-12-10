// What shares a file with eachVirtual in core's built dist (#1802).
//
// An app's bundler never splits a module, and every file of core's dist is one module to it. eachVirtual,
// the runtime of `@for … @virtual`, shared a file with hydration, render-snippet and the virtualizer,
// which the barrel imports statically: in an app where pdx-select (render-snippet) is in the entry, the
// virtual rows a pdx-list loads on demand were in the entry too, 2.5 KB gzip of them. Core's build gives
// it a file of its own; what an app gains is measured by the `pdx-select + pdx-list` consumer of
// entry-cost.test.ts.
//
// Read off the source maps of the built dist, which name the sources each file was made from.

import { describe, it, expect } from 'vitest';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const CORE_DIST = join(__dirname, '..', '..', 'core', 'dist');

/** Each top-level JavaScript file of core's dist with the sources its map names, as `renderer/x.ts`. */
function filesAndSources(extension: '.js' | '.cjs'): { file: string; sources: string[] }[] {
    return readdirSync(CORE_DIST)
        .filter((name) => name.endsWith(extension) && !name.endsWith('.iife.js'))
        .map((file) => {
            const map = JSON.parse(readFileSync(join(CORE_DIST, `${file}.map`), 'utf8')) as { sources: string[] };
            return { file, sources: map.sources.map((s) => s.replace(/\\/g, '/').replace(/^(\.\.\/)+src\//, '')) };
        });
}

/** The modules that are not eachVirtual's alone: the barrel imports each of them for something else. */
const NOT_ITS_OWN = [/^hydrate\//, /^renderer\/render-snippet\.ts$/, /^renderer\/hydrate-on\.ts$/, /^renderer\/virtualizer\.ts$/, /^renderer\/list-empty\.ts$/];

describe("eachVirtual's file in core's dist", () => {
    for (const extension of ['.js', '.cjs'] as const) {
        it(`(${extension}) is one file, and holds nothing the barrel imports for something else`, () => {
            const files = filesAndSources(extension);
            expect(files.length, `no ${extension} file with a map in core's dist: build core first`).toBeGreaterThan(5);
            const holders = files.filter((f) => f.sources.includes('renderer/virtual-list.ts'));
            expect(holders.map((f) => f.file), 'renderer/virtual-list.ts is in more than one file, or in none').toHaveLength(1);
            const shared = holders[0].sources.filter((s) => NOT_ITS_OWN.some((re) => re.test(s)));
            expect(shared, `${holders[0].file} also holds these, so an app that imports one carries eachVirtual`).toEqual([]);
        });
    }
});
