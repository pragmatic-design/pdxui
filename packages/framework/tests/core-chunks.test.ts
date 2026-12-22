// What shares a file with a runtime a component loads on demand, in core's built dist.
//
// An app's bundler never splits a module, and every file of core's dist is one module to it. A runtime
// that a component reaches only through a dynamic import is left out of the app's entry only when it
// is in a file the entry does not need for something else:
// - eachVirtual (#1802), the runtime of `@for … @virtual`, shared a file with hydration, render-snippet
//   and the virtualizer, so a pdx-list's virtual rows were in the entry wherever pdx-select was;
// - createTransformable (#1812), the move and resize of a floating pdx-dialog, was inside the barrel's
//   own file, so every app that registered pdx-dialog carried it.
// - toCsv and toXlsx (#1975), the files of an export, were inside the barrel's own file, so every app
//   that drew a pdx-data-grid carried them though only the export's click writes one.
// Core's build gives each a file of its own; what an app gains is measured by entry-cost.test.ts.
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

/** Each runtime loaded on demand: its module, and every source its file may hold. */
const ON_DEMAND = [
    // A shell with @if and the router needs hydration mode and transitions. Only the
    // lazy page with @for should fetch list reconciliation and the slicing helpers.
    { name: 'each', module: 'renderer/list.ts', own: ['renderer/list.ts', 'renderer/list-slices.ts', 'utils/slices.ts'] },
    { name: 'eachVirtual', module: 'renderer/virtual-list.ts', own: ['renderer/virtual-list.ts'] },
    {
        name: 'createTransformable',
        module: 'component/transformable.ts',
        own: [
            'component/transformable.ts', 'component/transform-geometry.ts', 'component/transform-pointer.ts',
            'component/transform-overlay.ts', 'component/transform-keys.ts', 'component/transform-a11y.ts',
        ],
    },
    // The file writers of an export (#1975), loaded by pdx-data-grid on the click that exports.
    { name: 'toCsv', module: 'data/csv.ts', own: ['data/csv.ts'] },
    { name: 'toXlsx', module: 'data/xlsx.ts', own: ['data/xlsx.ts'] },
];

for (const runtime of ON_DEMAND) {
    describe(`${runtime.name}'s file in core's dist`, () => {
        for (const extension of ['.js', '.cjs'] as const) {
            it(`(${extension}) is one file, holding its own modules and nothing else`, () => {
                const files = filesAndSources(extension);
                expect(files.length, `no ${extension} file with a map in core's dist: build core first`).toBeGreaterThan(5);
                const holders = files.filter((f) => f.sources.includes(runtime.module));
                expect(holders.map((f) => f.file), `${runtime.module} is in more than one file, or in none`).toHaveLength(1);
                const shared = holders[0].sources.filter((s) => !runtime.own.includes(s));
                expect(shared, `${holders[0].file} also holds these, so an app that needs one carries ${runtime.name}`).toEqual([]);
            });
        }
    });
}
