// No two source modules share a file in core's built dist.
//
// An app's bundler never splits a module, and every file of core's dist is one module to it. A runtime
// that a component reaches only through a dynamic import is left out of the app's entry only when it
// is in a file the entry does not need for something else. Each of these was found in an entry that
// way, one at a time, and given a file of its own by hand:
// - eachVirtual (#1802), the runtime of `@for … @virtual`, shared a file with hydration, render-snippet
//   and the virtualizer, so a pdx-list's virtual rows were in the entry wherever pdx-select was;
// - createTransformable (#1812), the move and resize of a floating pdx-dialog, was inside the barrel's
//   own file, so every app that registered pdx-dialog carried it;
// - toCsv and toXlsx (#1975), the files of an export, were inside the barrel's own file, so every app
//   that drew a pdx-data-grid carried them though only the export's click writes one.
// Core's build now writes one file per source module (`preserveModules`), so the rule holds for every
// module and not for a list of them; what an app gains is measured by entry-cost.test.ts.
//
// Read off the source maps of the built dist, which name the sources each file was made from.

import { describe, it, expect } from 'vitest';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const CORE_DIST = join(__dirname, '..', '..', 'core', 'dist');

/** Each JavaScript file of core's dist with the sources its map names, as `renderer/x.ts`. */
function filesAndSources(extension: '.js' | '.cjs'): { file: string; sources: string[] }[] {
    return (readdirSync(CORE_DIST, { recursive: true }) as string[])
        .map((name) => name.replace(/\\/g, '/'))
        .filter((name) => name.endsWith(extension) && !name.endsWith('.iife.js'))
        .map((file) => {
            const map = JSON.parse(readFileSync(join(CORE_DIST, `${file}.map`), 'utf8')) as { sources: string[] };
            return { file, sources: map.sources.map((s) => s.replace(/\\/g, '/').replace(/^(\.\.\/)+src\//, '')) };
        });
}

/** The runtimes once found in an entry: each is still a file, and a file of its own. */
const ONCE_SHARED = ['renderer/list.ts', 'renderer/virtual-list.ts', 'component/transformable.ts', 'data/csv.ts', 'data/xlsx.ts', 'form/form.ts'];

describe('core\'s dist', () => {
    for (const extension of ['.js', '.cjs'] as const) {
        it(`(${extension}) holds one source module a file`, () => {
            const files = filesAndSources(extension);
            // The control: a build that bundles again has a few dozen files, and this would pass on them.
            expect(files.length, `core's dist has few ${extension} files: it is not built one file per module`).toBeGreaterThan(200);
            // A barrel only re-exports, and its map names no source.
            const shared = files.filter((f) => f.sources.length > 1).map((f) => `${f.file}: ${f.sources.join(', ')}`);
            expect(shared, 'these files hold more than one module, so an app that needs one carries the others').toEqual([]);
        });

        it(`(${extension}) has a file for each runtime that was once found in an entry`, () => {
            const files = filesAndSources(extension);
            for (const module of ONCE_SHARED) {
                expect(files.filter((f) => f.sources.includes(module)).map((f) => f.file), module).toHaveLength(1);
            }
        });
    }
});
