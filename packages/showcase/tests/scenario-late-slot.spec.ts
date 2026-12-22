/**
 * Content an `@if` adds to a component's named slot after the component mounted (#1957).
 *
 * An app reported a `pdx-page-header` action written inside an `@if` landing in the wrong place when
 * the condition turned true, staying when it turned false, and drawn twice when it turned true again.
 * Slot projection is measured in Chromium, on a production build: the `lifecycle` scenario
 * (`scenarios/lifecycle/`, built by `scenarios-build.ts`) has `/late-slot`, a header with one action
 * always there and one inside `@if (editing)`, which `window.__lc_editing(on)` sets.
 */
import { closeScenarioServer } from './static-site';
import { test, expect } from './fixture';
import { createServer, type Server } from 'node:http';
import { readFileSync, existsSync } from 'node:fs';
import { extname, join, normalize } from 'node:path';
import type { AddressInfo } from 'node:net';
import { scenarioDist } from './scenarios-build';

const TYPES: Record<string, string> = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' };

/** A static server over the scenario's build that answers an app address with `index.html`. */
function serve(dir: string): Promise<{ url: string; server: Server }> {
    const server = createServer((req, res) => {
        const path = normalize(decodeURIComponent((req.url ?? '/').split('?')[0]));
        const file = !extname(path) ? join(dir, 'index.html') : join(dir, path);
        if (!file.startsWith(dir) || !existsSync(file)) { res.writeHead(404).end(); return; }
        res.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream' }).end(readFileSync(file));
    });
    return new Promise((resolve) => server.listen(0, '127.0.0.1', () => {
        resolve({ url: `http://127.0.0.1:${(server.address() as AddressInfo).port}`, server });
    }));
}

let site: { url: string; server: Server };
test.beforeAll(async () => { site = await serve(scenarioDist('lifecycle')); });
test.afterAll(() => closeScenarioServer(site.server));

test('an action an @if adds after mount goes to the actions slot, leaves with the block, comes back once', async ({ page }) => {
    await page.goto(`${site.url}/late-slot`);
    const header = page.locator('[data-test="header"]');
    const actions = header.locator('.pdx-page-header-actions');
    await expect(actions.locator('[data-test="always"]'), 'the action present at mount is not in its slot').toHaveCount(1);
    await expect(header.locator('[data-test="late"]')).toHaveCount(0);

    await page.evaluate(() => (window as unknown as { __lc_editing(on: boolean): void }).__lc_editing(true));
    await expect(actions.locator('[data-test="late"]'), 'the late action is not in the actions slot').toHaveCount(1);
    await expect(header.locator('[data-test="late"]'), 'the late action is drawn somewhere else too').toHaveCount(1);

    await page.evaluate(() => (window as unknown as { __lc_editing(on: boolean): void }).__lc_editing(false));
    await expect(header.locator('[data-test="late"]'), 'the late action stayed after the block closed').toHaveCount(0);

    await page.evaluate(() => (window as unknown as { __lc_editing(on: boolean): void }).__lc_editing(true));
    await expect(header.locator('[data-test="late"]'), 'the late action is drawn more than once').toHaveCount(1);
    await expect(actions.locator('[data-test="late"]')).toHaveCount(1);
    await expect(actions.locator('[data-test="always"]'), 'the first action moved').toHaveCount(1);
});
