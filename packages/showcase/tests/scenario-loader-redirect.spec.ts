/**
 * A `@loader` that throws `redirect()` on the app's first load (#1957).
 *
 * An app reported the address left where the visit started when the first route's loader redirected.
 * happy-dom has no Navigation API, so the router's first load there is not the browser's: this is
 * measured in Chromium, on a production build. The `lifecycle` scenario (`scenarios/lifecycle/`,
 * built by `scenarios-build.ts`) has `/moved`, whose loader always throws `redirect('/')`.
 */
import { closeScenarioServer } from './static-site';
import { test, expect } from './fixture';
import { createServer, type Server } from 'node:http';
import { readFileSync, existsSync } from 'node:fs';
import { extname, join, normalize } from 'node:path';
import type { AddressInfo } from 'node:net';
import { scenarioDist } from './scenarios-build';

const TYPES: Record<string, string> = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' };

/** A static server over the scenario's build that answers an app address with `index.html`, as a host of a routed app does. */
function serve(dir: string): Promise<{ url: string; server: Server }> {
    const server = createServer((req, res) => {
        const path = normalize(decodeURIComponent((req.url ?? '/').split('?')[0]));
        const asked = join(dir, path);
        const file = !extname(path) ? join(dir, 'index.html') : asked;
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

test('the first load of a route whose loader redirects ends on the target, address and page', async ({ page, context }) => {
    // The entries a first load leaves without a redirect: the count the redirect must not raise.
    const direct = await context.newPage();
    await direct.goto(`${site.url}/`);
    await expect(direct.locator('[data-test="home"]')).toBeVisible();
    const entries = await direct.evaluate(() => history.length);
    await direct.close();

    await page.goto(`${site.url}/moved`);
    await expect(page.locator('[data-test="home"]'), 'the redirect target was not shown').toBeVisible();
    await expect(page, 'the address stayed where the visit started').toHaveURL(`${site.url}/`);
    await expect(page.locator('[data-test="moved"]'), 'the page that redirected rendered').toHaveCount(0);
    // `replace` is the default: the abandoned address leaves no entry to go back to.
    expect(await page.evaluate(() => history.length), 'the redirect pushed an entry').toBe(entries);
});
