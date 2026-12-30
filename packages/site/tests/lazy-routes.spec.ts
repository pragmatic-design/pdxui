/**
 * What is kept out of the entry chunk still arrives where it is used.
 *
 * The docs' rendered HTML loads per page (`x.md`), their titles up front (`x.md?meta`); the
 * playground's compiler loads when the reader edits the example. Each is a place a lazy load could come back
 * empty or late: this checks the page, not the chunk.
 */
import { test, expect } from './fixture';

test('a docs page renders its own body and table of contents', async ({ page }) => {
    await page.goto('/docs/router', { waitUntil: 'domcontentloaded' });
    await expect(page.locator('.doc-body h2', { hasText: 'Your first page' })).toBeVisible();
    await expect(page.locator('.doc-toc a', { hasText: 'Params' })).toBeVisible();
    // The nav lists every doc from the metadata alone.
    await expect(page.locator('.doc-nav a', { hasText: 'Reactivity (API)' })).toBeVisible();
});

test('moving to another doc from the nav loads that doc, not the previous one', async ({ page }) => {
    await page.goto('/docs/router', { waitUntil: 'domcontentloaded' });
    await expect(page.locator('.doc-body h2', { hasText: 'Your first page' })).toBeVisible();
    await page.locator('.doc-nav a', { hasText: 'Reactivity (API)' }).click();
    await expect(page).toHaveURL(/\/docs\/reactivity$/);
    await expect(page.locator('.doc-body h1, .doc-body h2').first()).not.toHaveText('Your first page');
    await expect(page.locator('.doc-body h2', { hasText: 'Your first page' })).toHaveCount(0);
});

test('/docs with no slug opens getting started', async ({ page }) => {
    await page.goto('/docs', { waitUntil: 'domcontentloaded' });
    await expect(page.locator('.doc-nav a.active')).toHaveAttribute('href', '/docs/getting-started');
    await expect(page.locator('.doc-body')).not.toBeEmpty();
});

test('an API module page opens under the API reference, which links every export to its page', async ({ page }) => {
    await page.goto('/docs/api-reactivity', { waitUntil: 'domcontentloaded' });
    await expect(page.locator('.doc-body h1')).toHaveText('Reactivity API');
    await expect(page.locator('.doc-body h2#signal')).toHaveCount(1);
    // The guides' nav does not list thirteen module pages; it marks the index as where you are.
    await expect(page.locator('.doc-nav a.active')).toHaveAttribute('href', '/docs/api');
    await expect(page.locator('.doc-nav a[href^="/docs/api-"]')).toHaveCount(0);

    await page.goto('/docs/api', { waitUntil: 'domcontentloaded' });
    await page.locator('.doc-body a[href="/docs/api-testing#mount"]').click();
    await expect(page).toHaveURL(/\/docs\/api-testing#mount$/);
    await expect(page.locator('.doc-body h2#mount')).toHaveCount(1);
});

test('search finds a doc by its title, from the metadata alone', async ({ page }) => {
    await page.goto('/search', { waitUntil: 'domcontentloaded' });
    await page.locator('.search-input').fill('router');
    // The guide, by its URL: the Router API page is a doc with that word in its title too.
    await expect(page.locator('.search-item[href="/docs/router"]').filter({ hasText: 'doc' })).toHaveCount(1);
    await expect(page.locator('.search-item[href="/docs/api-router"]')).toHaveCount(1);
});

test('the playground shows the starting component and compiles an edit', async ({ page }) => {
    await page.goto('/playground', { waitUntil: 'domcontentloaded' });
    await expect(page.locator('.pg-status')).toHaveText('✓ compiled', { timeout: 15_000 });
    // The preview is a frame, a build of its own (playground-frame.ts).
    const preview = page.frameLocator('iframe.pg-frame');
    await expect(preview.locator('#preview pdx-button')).toBeVisible();
    // A click in the frame runs the snippet's handler.
    await preview.locator('#preview pdx-button button').click();
    await expect(preview.locator('#preview pdx-button')).toContainText('Clicked 1 times');
    // And it still compiles what the reader types.
    await page.locator('.pg-editor textarea').fill('<template><p class="probe">typed</p></template>\n<script>\n</script>');
    await expect(preview.locator('#preview .probe')).toHaveText('typed');
});

test('the playground starts with only the example and upgrades tags introduced by an edit', async ({ page }) => {
    await page.goto('/playground', { waitUntil: 'domcontentloaded' });
    // Allow a cold preview frame to start and render the precompiled example.
    await expect(page.locator('.pg-status')).toHaveText('✓ compiled', { timeout: 15_000 });
    const preview = page.frameLocator('iframe.pg-frame').locator('#preview');
    const registrations = () => preview.evaluate(() => ['pdx-button', 'pdx-switch', 'pdx-data-grid'].map(tag => !!customElements.get(tag)));
    expect(await registrations()).toEqual([true, false, false]);
    const editor = page.locator('.pg-editor textarea');
    const initial = await editor.inputValue();
    const compiler = /\/playground-codegen-[\w-]+\.js$/;
    const initialResources = await preview.evaluate(() => performance.getEntriesByType('resource').map(entry => entry.name));
    expect(initialResources.some(url => compiler.test(url))).toBe(false);
    const loading = page.waitForResponse(compiler);
    await editor.focus();
    expect((await loading).ok()).toBe(true);
    await editor.fill('<template><pdx-switch label="Active"></pdx-switch></template>\n<script>\n</script>');
    await expect(preview.locator('pdx-switch > *').first()).toBeVisible();
    expect(await registrations()).toEqual([true, true, false]);
    await editor.fill(initial);
    await expect(preview.locator('pdx-button')).toContainText('Clicked 0 times');
});

test('an edit superseded while a component is downloading never mounts', async ({ page }) => {
    await page.goto('/playground', { waitUntil: 'domcontentloaded' });
    const preview = page.frameLocator('iframe.pg-frame').locator('#preview');
    await expect(preview.locator('pdx-button button')).toBeVisible();
    const editor = page.locator('.pg-editor textarea');
    let release!: () => void;
    const pending = new Promise<void>(resolve => { release = resolve; });
    const isSwitch = /\/pdx-switch-[\w-]+\.js$/;
    await page.route(isSwitch, async route => {
        await pending;
        await route.continue();
    });
    const requested = page.waitForRequest(isSwitch);
    await editor.fill('<template><pdx-switch label="Old"></pdx-switch></template>\n<script>\ndocument.body.dataset.stale = "mounted";\n</script>');
    await requested;
    try {
        await editor.fill('<template><p class="latest">New</p></template>\n<script>\n</script>');
        await expect(preview.locator('.latest')).toHaveText('New');
    } finally {
        release();
    }
    await preview.evaluate(async () => {
        await customElements.whenDefined('pdx-switch');
        await new Promise(resolve => requestAnimationFrame(resolve));
    });
    expect(await preview.evaluate(() => document.body.dataset.stale)).toBeUndefined();
    await expect(preview.locator('.latest')).toHaveText('New');
});

test('the playground reports a compile error and a runtime error from its frame', async ({ page }) => {
    await page.goto('/playground', { waitUntil: 'domcontentloaded' });
    await expect(page.locator('.pg-status')).toHaveText('✓ compiled', { timeout: 15_000 });
    await page.locator('.pg-editor textarea').fill('<template><p>{{ </p></template>\n<script>\n</script>');
    await expect(page.locator('.pg-status')).toHaveText('✗ compile error');
    await expect(page.locator('.pg-error')).toContainText('Unclosed interpolation');
    await page.locator('.pg-editor textarea').fill('<template><p>{{ boom() }}</p></template>\n<script>\nfunction boom() { throw new Error("thrown on render"); }\n</script>');
    await expect(page.locator('.pg-status')).toHaveText('✗ runtime error');
    await expect(page.locator('.pg-error')).toHaveText('thrown on render');
});

test('the playground\'s preview takes the scheme the header switches to', async ({ page }) => {
    await page.goto('/playground', { waitUntil: 'domcontentloaded' });
    await expect(page.locator('.pg-status')).toHaveText('✓ compiled', { timeout: 15_000 });
    const scheme = await page.evaluate(() => document.documentElement.getAttribute('pdx-scheme'));
    const other = scheme === 'dark' ? 'light' : 'dark';
    await page.locator('.scheme-toggle').click();
    await expect(page.frameLocator('iframe.pg-frame').locator('html')).toHaveAttribute('pdx-scheme', other);
});
