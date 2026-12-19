// The devtools the plugin injects are pre-bundled when the dev server starts, not found by the page.
//
// `virtual:pdx-devtools` imports `@pdxui/core/devtools`, and the plugin injects it into the served
// HTML, where the dependency scan does not look. In an app with `@pdxui/core` installed the import was
// discovered when the page first ran it: the server optimised it then and reloaded the page, and the
// modules of the first load defined their components a second time (#1957). The other dev-server
// suites run with `noDiscovery: true`, so none of them could see it; this one runs with discovery on,
// and `@pdxui/core` installed in the app (linked to the package), not aliased to its sources.

import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { createServer, type ViteDevServer } from 'vite';
import { mkdtempSync, mkdirSync, writeFileSync, rmSync, symlinkSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { pdx } from '../src/plugin';

const CORE = resolve(__dirname, '..', '..', 'core');

let root: string;
let server: ViteDevServer;

beforeAll(async () => {
    root = mkdtempSync(join(tmpdir(), 'pdx-devtools-deps-'));
    mkdirSync(join(root, 'src'), { recursive: true });
    mkdirSync(join(root, 'node_modules', '@pdxui'), { recursive: true });
    // Installed, as an app from npm has it: a link, which on Windows is a junction (no privilege).
    symlinkSync(CORE, join(root, 'node_modules', '@pdxui', 'core'), 'junction');
    writeFileSync(join(root, 'index.html'), '<!doctype html><html><head></head><body><script type="module" src="/src/main.js"></script></body></html>');
    writeFileSync(join(root, 'src', 'main.js'), "import { signal } from '@pdxui/core';\nsignal(0);\n");

    server = await createServer({
        root,
        configFile: false,
        logLevel: 'silent',
        plugins: [pdx({ autoAlias: false, devtools: true })],
        server: { port: 0, strictPort: false, hmr: false },
        // Discovery ON: the default, which every app runs with.
    });
    await server.listen();
}, 120_000);

afterAll(async () => {
    await server?.close();
    rmSync(root, { recursive: true, force: true });
});

describe('the devtools dependency in a dev server with discovery on', () => {
    it('is named for the optimiser up front', () => {
        expect(server.config.optimizeDeps.include ?? [], 'left for the page to discover').toContain('@pdxui/core/devtools');
    });

    it('is pre-bundled before the page asks for it', async () => {
        const optimizer = server.environments.client.depsOptimizer;
        expect(optimizer, 'no optimiser: discovery is off').toBeDefined();
        await optimizer!.scanProcessing;
        const known = Object.keys({ ...optimizer!.metadata.optimized, ...optimizer!.metadata.discovered });
        expect(known, 'the devtools would be discovered by the page, and the page reloaded').toContain('@pdxui/core/devtools');
    });
});

describe('the control: core aliased to its sources (the monorepo)', () => {
    it('does not pre-bundle a second copy of core', async () => {
        const dev = await createServer({
            root,
            configFile: false,
            logLevel: 'silent',
            plugins: [pdx({ devtools: true })],
            server: { port: 0, strictPort: false, hmr: false, middlewareMode: true },
            optimizeDeps: { noDiscovery: true },
        });
        try {
            expect(dev.config.optimizeDeps.include ?? []).not.toContain('@pdxui/core/devtools');
        } finally {
            await dev.close();
        }
    });
});
