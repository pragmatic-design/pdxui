// `vite preview` serves the pages `pdx build --ssg` wrote (#160).
//
// A generated page is `about/index.html`, addressed as `/about`. Vite's preview answers a path with no
// trailing slash from `about.html` or, failing that, with the app's `index.html`: `/about` showed the
// home page, the client rendered the about route over it, and a test of the generated pages ran on
// pages nobody had generated. With `pdx({ hydrate: true })` the preview serves the page the path
// names, as the production server does.

import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { preview, type PreviewServer } from 'vite';
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { AddressInfo } from 'node:net';
import { pdx } from '../src/plugin';

let root: string;
let server: PreviewServer;
let base: string;

beforeAll(async () => {
    root = mkdtempSync(join(tmpdir(), 'pdx-hydrate-preview-'));
    const dist = join(root, 'dist');
    mkdirSync(join(dist, 'about', 'team'), { recursive: true });
    mkdirSync(join(dist, 'assets'), { recursive: true });
    writeFileSync(join(dist, 'index.html'), '<!doctype html><title>home</title><p>home page</p>');
    writeFileSync(join(dist, 'about', 'index.html'), '<!doctype html><title>about</title><p>about page</p>');
    writeFileSync(join(dist, 'about', 'team', 'index.html'), '<!doctype html><title>team</title><p>team page</p>');
    writeFileSync(join(dist, 'assets', 'app.js'), 'export {};');
    server = await preview({
        root,
        configFile: false,
        logLevel: 'silent',
        plugins: [pdx({ devtools: false, splash: false, hydrate: true })],
        preview: { port: 0, strictPort: false },
    });
    base = `http://localhost:${(server.httpServer.address() as AddressInfo).port}`;
}, 60_000);

afterAll(async () => {
    await new Promise<void>((resolve) => server.httpServer.close(() => resolve()));
    rmSync(root, { recursive: true, force: true });
});

const get = async (path: string) => (await fetch(base + path, { headers: { accept: 'text/html' } })).text();

describe('vite preview of a generated app', () => {
    it('serves a generated page at its address, with no trailing slash', async () => {
        expect(await get('/about')).toContain('about page');
        expect(await get('/about/team')).toContain('team page');
        expect(await get('/about?tab=1')).toContain('about page');
    });

    it('still serves the trailing-slash form, the home page, files, and the app for any other path', async () => {
        expect(await get('/about/')).toContain('about page');
        expect(await get('/')).toContain('home page');
        expect(await get('/assets/app.js')).toContain('export');
        expect(await get('/nowhere')).toContain('home page');
    });
});
