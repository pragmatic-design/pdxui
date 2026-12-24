/**
 * A split route is fetched before the click.
 *
 * The application is out of the first download: a route is its own chunk and arrives the first
 * time it is shown. That MOVES the wait rather than removing it — the first click on a route stalls
 * for a round trip. A route's `prefetch` is the answer, and only if it fetches the route's JavaScript: a
 * `<pdx-link prefetch="hover">` that asks the server for `/tickets/1` gets the SPA fallback —
 * `index.html` — and never the route's code.
 *
 * So the subject here is the NETWORK, on the real build: which files the browser asked for, and
 * when. Counting is the only way to tell a prefetch that happened from one that was declared.
 */
import { test, expect, type Page } from './fixture';

/**
 * The JavaScript files the browser asked for, in order, as file NAMES.
 *
 * Not stripped of their hash: Vite's hash contains `-`, so a "tidy the name" regex takes off the
 * wrong piece and the assertion fails on a prefetch that actually happened.
 */
function watchChunks(page: Page): string[] {
    const seen: string[] = [];
    page.on('request', (r) => {
        const url = r.url();
        if (url.endsWith('.js')) seen.push(url.split('/').pop()!);
    });
    return seen;
}

/** Was a chunk built from `<name>.pdx` among them? */
const has = (files: string[], chunk: string): boolean => files.some(f => f.startsWith(chunk + '-'));

/**
 * Was the chunk of PAGE `<name>` among them: `<name>-` and Vite's 8-character hash, nothing else.
 * Not `has`: a data module can share the prefix — `asset-seed-….js` is imported by the ticket page
 * itself, and read as the asset page it made a test pass with no prefetch at all.
 */
const hasPage = (files: string[], page: string): boolean =>
    files.some(f => new RegExp(`^${page}-[A-Za-z0-9_-]{8}\\.js$`).test(f));

async function open(page: Page, path: string): Promise<void> {
    // The links hovered below are the rail's Customers and Board, favourites on a first visit. The
    // menu lists no single record: a record is reached from its list.
    await page.goto(path);
    await expect(page.locator('app-app .app-bar')).toBeVisible();
}

for (const mode of ['saveData', '2g', 'never']) {
    test(mode + ' suppresses speculative requests but allows explicit navigation', async ({ page }) => {
        await page.addInitScript(mode => Object.defineProperty(navigator, 'connection', {
            configurable: true, value: { saveData: mode === 'saveData', effectiveType: mode === '2g' ? '2g' : '4g' },
        }), mode);
        const chunks = watchChunks(page);
        await open(page, '/');
        const link = page.locator('[data-test="to-customers"]');
        if (mode === 'never') await link.evaluate(el => el.setAttribute('prefetch', 'never'));
        await link.hover();
        await page.waitForLoadState('networkidle');
        expect(has(chunks, 'customers')).toBe(false);
        await link.click();
        await expect(page.locator('.app main [data-test="customers"]')).toBeVisible();
        expect(has(chunks, 'customers')).toBe(true);
    });
}

test.describe('hovering a link to a split route', () => {
    test('fetches its chunk before the click', async ({ page }) => {
        const chunks = watchChunks(page);
        await open(page, '/');
        expect(has(chunks, 'customers'), 'the customers chunk was already downloaded — nothing was split')
            .toBe(false);

        await page.locator('[data-test="to-customers"]').hover();
        await expect.poll(() => has(chunks, 'customers'), { message: 'hovering the link fetched no chunk' })
            .toBe(true);
    });

    test('and then the click renders it with no further request', async ({ page }) => {
        const chunks = watchChunks(page);
        // The script requests in flight, and when the last one started: a prefetch is the page's
        // chunk and then its imports, which the browser asks for once it has parsed the chunk.
        const inFlight = new Set<unknown>();
        let lastStart = Date.now();
        page.on('request', (r) => { if (r.url().endsWith('.js')) { inFlight.add(r); lastStart = Date.now(); } });
        page.on('requestfinished', (r) => inFlight.delete(r));
        page.on('requestfailed', (r) => inFlight.delete(r));
        await open(page, '/');
        await page.locator('[data-test="to-customers"]').hover();
        // Until the prefetch is DONE: it is queued and starts when the browser is idle (#250), and
        // it is the chunk and the 40-odd modules it imports. Waiting for the first request only, a
        // slow runner had the rest still arriving when the click came, and counted them as the
        // click's. Done is: the chunk asked for, nothing in flight, and nothing new for 300 ms.
        await expect.poll(() => hasPage(chunks, 'customers') && inFlight.size === 0 && Date.now() - lastStart > 300,
            { message: 'the hover\'s prefetch did not finish', timeout: 15_000 }).toBe(true);

        // Count only what happens from HERE: the prefetch is already done.
        const prefetched = [...chunks];
        const after: string[] = [];
        page.on('request', (r) => { if (r.url().endsWith('.js')) after.push(r.url().split('/').pop()!); });

        await page.locator('[data-test="to-customers"]').click();
        await expect(page.locator('.app main [data-test="customers"]')).toBeVisible();
        // What the page loads AFTER it mounts is not the click's: the list defers what its actions
        // open to the first idle moment (#1201), and those chunks are fetched once the list is painted,
        // prefetch or not. The subject is the route's own graph — none of it may be asked for twice.
        expect(after.filter((f) => prefetched.includes(f)),
            'the click fetched the chunk again — the prefetch did not reach the module cache').toEqual([]);
        expect(hasPage(after, 'customers'), 'the click fetched the customers page chunk').toBe(false);
    });

    test('control — WITHOUT the hover, the same click does fetch it', async ({ page }) => {
        // Without this the test above passes on a build that never split anything, which is the
        // failure mode every "it was already there" assertion has.
        await open(page, '/');

        const onClick: string[] = [];
        page.on('request', (r) => { if (r.url().endsWith('.js')) onClick.push(r.url().split('/').pop()!); });

        await page.locator('[data-test="to-customers"]').dispatchEvent('click');
        await expect(page.locator('.app main [data-test="customers"]')).toBeVisible();
        expect(has(onClick, 'customers'), 'the chunk was already in the entry — this app does not measure prefetching')
            .toBe(true);
    });
});

test.describe("a route that says prefetch: 'viewport'", () => {
    // `/assets/:id` declares it, and a ticket shows its asset as a link at the top of the page. The
    // policy used to be documented and treated as `hover` by the router (#42).
    test('is fetched when its link is in view, with no hover, focus or press', async ({ page }) => {
        const chunks = watchChunks(page);
        await page.goto('/tickets/5');
        await expect(page.locator('[data-test="ticket-asset"]')).toBeVisible();
        await expect.poll(() => hasPage(chunks, 'asset'), { message: 'the asset link was in view and its page chunk was not fetched' })
            .toBe(true);
    });

    test('control — a hover route linked from the same page is not fetched until hovered', async ({ page }) => {
        // The board is a `hover` route the rail links on every page: in view, and not fetched — which
        // is what tells the test above apart from a page that fetches every route it links.
        const chunks = watchChunks(page);
        await page.goto('/tickets/5');
        await expect.poll(() => hasPage(chunks, 'asset')).toBe(true);
        expect(hasPage(chunks, 'board'), 'a hover route was fetched with no hover').toBe(false);
    });
});

test('a keyboard user gets it too, on focus', async ({ page }) => {
    // Hover is a mouse. The keyboard's signal that a navigation is coming is focus, and a feature
    // that only helps one of the two is half a feature.
    const chunks = watchChunks(page);
    await open(page, '/');

    // The rail's entry is the <a> itself, which is what a Tab lands on; `focusin` bubbles to the menu.
    await page.locator('[data-test="to-board"]').focus();
    await expect.poll(() => has(chunks, 'board'), { message: 'tabbing to the link fetched no chunk' })
        .toBe(true);
});
