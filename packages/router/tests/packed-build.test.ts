// @vitest-environment node
//
// The router as an app installed from npm meets it (#1994): its built `dist/`, under
// `node_modules/@pdxui/router`, beside the package.json it is published with, bundled by a production
// build that resolves the `import` condition, never `development`.
//
// The monorepo resolves the router's `src/`, where an app found its outlet and its routes. Built from
// npm, it had neither: the outlet's `customElements.define` sat in a hashed chunk `sideEffects` did
// not list, so a bare `import '@pdxui/router/outlet'` kept nothing; and the compiler knew the seam that
// installs the route table only as `src/active.ts`, a file the dist has no counterpart of. Each is
// asserted here on a real build of the package, made by this test, so a stale `dist/` cannot answer.

import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { build, type Plugin, type Rollup } from 'vite';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { isRouterSeam } from '../../compiler/src/plugin-utils';
import { routerSeamModule } from '../../compiler/src/route-table';

const ROUTER = join(__dirname, '..');

/** The consumer app's root, with the router installed in its node_modules. */
let app: string;

beforeAll(async () => {
    app = mkdtempSync(join(tmpdir(), 'pdx-router-packed-'));
    const installed = join(app, 'node_modules', '@pdxui', 'router');
    await build({
        configFile: join(ROUTER, 'vite.config.ts'),
        root: ROUTER,
        logLevel: 'silent',
        build: { outDir: join(installed, 'dist'), emptyOutDir: true },
    });
    writeFileSync(join(installed, 'package.json'), readFileSync(join(ROUTER, 'package.json'), 'utf-8'));
}, 120_000);

afterAll(() => {
    if (app) rmSync(app, { recursive: true, force: true });
});

/** The chunks of a production build of a module whose whole source is `code`, joined. */
async function bundle(code: string, plugins: Plugin[] = []): Promise<string> {
    const ENTRY = '\0entry';
    const result = await build({
        configFile: false,
        root: app,
        logLevel: 'silent',
        mode: 'production',
        // Vite reads `development|production` from NODE_ENV, which is `test` here: named outright, so
        // the package resolves to `dist/`, as in an app's build.
        resolve: { conditions: ['module', 'browser', 'production'] },
        plugins: [{
            name: 'entry',
            resolveId: (id) => (id === ENTRY ? id : null),
            load: (id) => (id === ENTRY ? code : null),
        }, ...plugins],
        build: {
            write: false,
            minify: false,
            // Core is not what is measured, and its dist is not built here.
            rollupOptions: { input: ENTRY, external: [/^@pdxui\/core/] },
        },
    });
    const output = (Array.isArray(result) ? result[0] : result) as Rollup.RollupOutput;
    return output.output.map((o) => (o.type === 'chunk' ? o.code : '')).join('\n');
}

it('the query entry shares address helpers without registering an element', async () => {
    const code = await bundle("import { currentQuery, setQueryParam } from '@pdxui/router/query'; globalThis.search = [currentQuery, setQueryParam];");
    expect(code).toContain('URLSearchParams');
    expect(code).not.toContain('customElements.define');
});

describe('a bare import of an element module keeps the element', () => {
    it('@pdxui/router/outlet defines pdx-router-outlet', async () => {
        const code = await bundle(`import '@pdxui/router/outlet';`);
        expect(code, 'the build dropped the outlet: nothing defines it').toContain('customElements.define("pdx-router-outlet"');
    });

    it('@pdxui/router/link defines pdx-link', async () => {
        // The control: the same assertion on the other element module.
        const code = await bundle(`import '@pdxui/router/link';`);
        expect(code).toContain('customElements.define("pdx-link"');
    });
});

describe('a production build installs the route table through the installed package', () => {
    /**
     * What `pdx()`'s `load` hook does in a build (`packages/compiler/src/plugin.ts`): it answers for the
     * module `isRouterSeam` recognises with `routerSeamModule`. Here with a table of one route, because
     * in this monorepo `pdx()` itself resolves `@pdxui/router` to the sources, which is the layout this
     * test is not about. The packed app's suite (`packages/showcase/tests/consumer-build.spec.ts`) runs
     * the real plugin against an install.
     */
    const seam: Plugin = {
        name: 'seam',
        enforce: 'pre',
        resolveId: (id) => (id === 'virtual:pdx-routes' ? '\0virtual:pdx-routes' : null),
        load(id) {
            if (id === '\0virtual:pdx-routes') {
                return 'export const routes = [{ path: "/about-1994", tag: "app-about" }];\nexport const pageModules = {};\nexport const redirects = [];\n';
            }
            if (isRouterSeam(id)) {
                return { code: routerSeamModule(readFileSync(id.split('?')[0], 'utf-8')), moduleSideEffects: true };
            }
            return null;
        },
    };

    it('the seam is a file of the built package, and the table is in the bundle', async () => {
        const code = await bundle(`import '@pdxui/router/outlet';`, [seam]);
        expect(code, 'no module of the installed router was taken for the seam').toContain('"/about-1994"');
    });

    it('…and something installs it', async () => {
        const code = await bundle(`import '@pdxui/router/outlet';`, [seam]);
        expect(code, 'the table is in the bundle and nothing installs it').toMatch(/installRouteTable\w*\(__pdxRouteTable\)/);
    });
});
