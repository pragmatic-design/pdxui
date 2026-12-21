// The seam only works if the table has ONE holder.
//
// A production build installs its route table in `packages/router/src/route-table.ts` (#108; the
// module, rather than a re-export of the router, since #1994): the compiler's `load` hook answers for
// that module — `src/route-table.ts`, or `dist/route-table.js` in the published package — with its own
// source and `installRouteTable(<the table>)` after it. That works only while the module that holds
// the table is the one the compiler answers for, and while the function the appended call names is
// the module's own. Nothing fails if either drifts: the app simply answers 404 in a production build
// only.
//
// So the seam is asserted on the SHAPE of the package rather than on a behaviour; the behaviour, on a
// build of the published package, is `packed-build.test.ts`.

import { describe, it, expect } from 'vitest';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const SRC = join(__dirname, '..', 'src');
const SEAM = 'route-table.ts';

function sources(): { file: string; text: string }[] {
    return readdirSync(SRC)
        .filter(f => f.endsWith('.ts'))
        .map(file => ({ file, text: readFileSync(join(SRC, file), 'utf-8') }));
}

describe('the route table has one holder, the module the compiler answers for', () => {
    const files = sources();

    it('read the package, not an empty directory', () => {
        // Without this the assertions below pass on a scan that found nothing.
        expect(files.length).toBeGreaterThan(3);
        expect(files.map(f => f.file)).toContain(SEAM);
    });

    it('the seam declares installRouteTable itself, the name the compiler\'s appended call uses', () => {
        // `routerSeamModule` appends `installRouteTable(__pdxRouteTable)` to this module's source:
        // a re-export, or a renamed function, would leave that call naming nothing.
        const seam = files.find(f => f.file === SEAM)!;
        expect(seam.text).toMatch(/^export function installRouteTable\(/m);
    });

    it('no other file reads the table the dev server hands over', () => {
        // `globalThis.__pdx_route_table` is dev's door into the same holder. A second reader would be a
        // second holder, which a build's install would not reach.
        const readers = files
            .filter(f => f.file !== SEAM && f.file !== 'pdx-globals.d.ts')
            .filter(f => f.text.includes('__pdx_route_table'))
            .map(f => f.file);
        expect(readers).toEqual([]);
    });

    it('the control: the seam does read it', () => {
        // "No other file reads it" is satisfied perfectly by a package where nothing reads it.
        const seam = files.find(f => f.file === SEAM)!;
        expect(seam.text).toContain('__pdx_route_table');
    });
});
