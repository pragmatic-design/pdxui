import { test, expect, hydrated } from './fixture';

test('the guide list scrolls independently below the filter', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 720 });
    await page.goto('/docs/compiler');
    await hydrated(page);
    const guides = page.getByRole('navigation', { name: 'Guides' });
    const filter = guides.getByRole('searchbox');
    const before = (await filter.boundingBox())!;
    const last = guides.getByRole('link').last();
    await last.focus();
    await expect(last).toBeInViewport();
    await expect(filter).toBeInViewport();
    expect((await filter.boundingBox())!.y).toBe(before.y);
    const list = (await guides.locator('.doc-links').boundingBox())!;
    expect(list.y - before.y - before.height).toBeGreaterThanOrEqual(10);
    expect(list.y + list.height).toBeGreaterThanOrEqual(700);
    expect(list.y + list.height).toBeLessThanOrEqual(720);
    await filter.fill('reactivity');
    await expect(guides.getByRole('link', { name: 'Reactivity', exact: true })).toBeInViewport();
});

test('the header catalog finds components and services without losing the index link', async ({ page }) => {
    await page.goto('/docs/compiler');
    await hydrated(page);
    const header = page.locator('.site-header');
    await expect(header.locator('a[href="/components"]')).toBeVisible();
    const open = header.getByRole('button', { name: 'Browse components and services' });
    await open.click();
    const catalog = page.getByRole('dialog', { name: 'Components and services' });
    const search = catalog.getByRole('searchbox');
    await expect(search).toBeFocused();
    await search.fill('pdx-data-grid');
    await expect(catalog.getByRole('link', { name: 'Data Grid', exact: true })).toBeVisible();
    await search.press('Escape');
    await expect(catalog).toBeHidden();
    await expect(open).toBeFocused();
    await open.click();
    await search.fill('motion');
    await catalog.locator('a[href="/infra/motion"]').click();
    await expect(page).toHaveURL(/\/infra\/motion$/);
    await expect(catalog).toBeHidden();
});

test('the tabs isolate each view, support arrows and restore the active example', async ({ page }) => {
    await page.goto('/components/pdx-data-grid');
    await hydrated(page);
    const tabs = page.getByRole('tablist', { name: 'Component sections' });
    const examples = tabs.getByRole('tab', { name: 'Examples' });
    await expect(examples).toHaveAttribute('aria-selected', 'true');
    const editing = page.locator('.cmp-examples').getByRole('tab', { name: 'Editing' });
    await editing.click();
    await expect(page.locator('#api')).toBeHidden();
    await examples.press('ArrowRight');
    await expect(tabs.getByRole('tab', { name: 'Playground' })).toBeFocused();
    await expect(page.locator('app-props-playground')).toBeVisible();
    await expect(page.locator('.cmp-gallery .demo-section').first()).toBeHidden();
    await tabs.getByRole('tab', { name: 'API' }).click();
    await expect(page.locator('#api')).toBeVisible();
    await expect(page.locator('#demos')).toBeHidden();
    await page.goBack();
    await expect(page.locator('app-props-playground')).toBeVisible();
    await examples.click();
    await expect(editing).toHaveAttribute('aria-selected', 'true');
    await expect(page.locator('.cmp-gallery .demo-section').first()).toBeVisible();
    await expect(page.locator('app-props-playground')).toBeHidden();
});

test('long articles offer a keyboard return to the top without changing the address', async ({ page }) => {
    await page.goto('/docs/compiler');
    await hydrated(page);
    await expect(page.locator('.doc-body h1')).toBeVisible();
    const back = page.getByRole('button', { name: 'Back to top' });
    await expect(back).toBeHidden();
    const url = page.url();
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    await expect(back).toBeInViewport();
    await back.press('Enter');
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0);
    await expect(back).toBeHidden();
    await expect(page.locator('main')).toBeFocused();
    expect(page.url()).toBe(url);
});

test('component shortcuts give the demo room and link to individual API members', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto('/components/pdx-data-grid');
    await hydrated(page);
    const article = page.locator('.cmp-body');
    await expect(article).toBeVisible();
    expect((await article.boundingBox())!.width).toBeGreaterThanOrEqual(960);
    const bar = page.getByRole('navigation', { name: 'Component sections' });
    const wide = bar.getByRole('button', { name: 'Full width' });
    await wide.click();
    await expect.poll(async () => (await article.boundingBox())!.width).toBeGreaterThan(1200);
    await wide.click();
    await bar.getByRole('tab', { name: 'API' }).click();
    await page.locator('.api-jumps').getByRole('link', { name: 'Methods' }).click();
    const methods = page.locator('#api-methods');
    await expect(methods).toBeInViewport();
    await expect.poll(async () => (await methods.boundingBox())!.y).toBeGreaterThan(100);
    await page.locator('#api-methods + table').getByRole('link', { name: /startEdit/ }).click();
    await expect(page).toHaveURL(/#method-startEdit$/);
    await page.reload();
    await hydrated(page);
    await expect(page.locator('#method-startEdit')).toBeInViewport();
    await expect(bar).toBeInViewport();
});

test('a single grid in a mobile demo gets the width of the article', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 840 });
    await page.goto('/components/pdx-data-grid');
    await hydrated(page);
    const grid = page.locator('.cmp-gallery pdx-data-grid').first();
    await expect(grid).toBeVisible();
    const box = (await grid.boundingBox())!;
    expect(box.width).toBeGreaterThanOrEqual(350);
    expect(box.x + box.width).toBeLessThanOrEqual(390);
    expect(await page.evaluate(() => document.body.scrollWidth)).toBeLessThanOrEqual(390);
});

test.describe('generated examples', () => {
    test.use({ javaScriptEnabled: false });

    test('vertical tabs keep the panels readable before activation', async ({ page }) => {
        await page.setViewportSize({ width: 390, height: 840 });
        await page.goto('/components/pdx-tabs');
        const panels = page.locator('app-demo-comp-tabs-vertical pdx-tabs').first().locator('[data-tab-panel]');
        await expect(panels).toHaveCount(4);
        for (const panel of await panels.all()) {
            await expect(panel).toBeVisible();
            const box = (await panel.boundingBox())!;
            expect(box.x + box.width).toBeLessThanOrEqual(390);
        }
        expect(await page.evaluate(() => document.body.scrollWidth)).toBeLessThanOrEqual(390);
    });
});

test('the mobile compiler guide keeps its comparison table inside the article', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 840 });
    await page.goto('/docs/compiler');
    const table = page.locator('.doc-body table').filter({ hasText: 'Aspect' }).first();
    await expect(table).toBeVisible();
    expect(await table.evaluate(el => el.getBoundingClientRect().right <= innerWidth)).toBe(true);
});

test('component shortcuts open the playground and distinguish native events', async ({ page }) => {
    await page.goto('/components/pdx-button');
    await hydrated(page);
    const bar = page.getByRole('navigation', { name: 'Component sections' });
    const top = await page.locator('.cmp-title').boundingBox();
    await bar.getByRole('tab', { name: 'Playground' }).click();
    await expect(page.locator('app-props-playground')).toBeVisible();
    await expect.poll(async () => (await page.locator('.cmp-title').boundingBox())!.y).toBe(top!.y);
    await bar.getByRole('tab', { name: 'API' }).click();
    await page.locator('.api-jumps').getByRole('link', { name: 'Native events' }).click();
    await expect(page.locator('#api-native-events')).toBeInViewport();
    await expect(page.locator('#native-click')).toContainText('onclick');
});

test('copy the current guide as Markdown and give its code the whole window', async ({ context, page }) => {
    await context.grantPermissions(['clipboard-write', 'clipboard-read']);
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/docs/compiler');
    await hydrated(page);
    const copy = page.getByRole('button', { name: 'Copy Markdown' });
    await copy.click();
    await expect(page.getByRole('button', { name: 'Copied', exact: true })).toBeVisible();
    const text = await page.evaluate(() => navigator.clipboard.readText());
    expect(text).toContain('# The Compiler');
    expect(text).toContain('```pdx');
    await page.getByRole('button', { name: 'Full width' }).click();
    await expect.poll(async () => (await page.locator('.doc-body pre').first().boundingBox())!.width).toBeGreaterThan(1300);
    await page.getByRole('button', { name: 'Full width' }).click();
    await page.getByRole('searchbox', { name: 'Filter guides' }).fill('reactivity');
    await page.locator('.doc-nav a[href="/docs/reactivity"]').click();
    await expect(copy).toBeVisible();
    await copy.click();
    await expect.poll(() => page.evaluate(() => navigator.clipboard.readText())).toContain('# Reactivity');
});

test('filter the API by name and follow a matching method', async ({ page }) => {
    await page.goto('/components/pdx-data-grid');
    await hydrated(page);
    await page.locator('#view-api').click();
    await page.getByRole('searchbox', { name: 'Find an API member' }).fill('start edit');
    const result = page.locator('.api-results a[href="#method-startEdit"]');
    await expect(result).toHaveCount(1);
    await result.click();
    await expect(page.locator('#method-startEdit')).toBeInViewport();
});

test('example copy uses the gallery width and stays clear of headings and code', async ({ page }) => {
    await page.setViewportSize({ width: 1600, height: 960 });
    for (const tag of ['icon', 'tabs']) {
        await page.goto('/components/pdx-' + tag, { waitUntil: 'networkidle' });
        const demo = page.locator('.cmp-gallery .demo-section:visible').first();
        const text = demo.locator('section > p').first();
        await expect(text).toBeVisible();
        for (const paragraph of [page.locator('.cmp-summary'), page.locator('.cmp-gallery .page > .intro'), text]) {
            const unused = await paragraph.evaluate(el => el.parentElement!.clientWidth - el.getBoundingClientRect().width);
            expect.soft(unused, tag).toBeLessThanOrEqual(1);
        }
        const gap = (await text.boundingBox())!.y - await demo.locator('h2').first().evaluate(h => h.getBoundingClientRect().bottom);
        expect.soft(gap, tag).toBeGreaterThanOrEqual(10);
        if (tag !== 'icon') continue;
        const rows = demo.locator('.set-row');
        const outline = (await rows.first().boundingBox())!;
        const solid = (await rows.nth(1).boundingBox())!;
        expect.soft(Math.abs(outline.y - solid.y)).toBeLessThan(2);
        expect.soft(solid.x).toBeGreaterThan(outline.x + outline.width);
        for (const selector of ['section > pre', 'section > h3', 'section > h3 + p']) {
            const space = await demo.locator(selector).first().evaluate(el => el.getBoundingClientRect().top - el.previousElementSibling!.getBoundingClientRect().bottom);
            expect.soft(space, selector).toBeGreaterThanOrEqual(10);
        }
        await page.setViewportSize({ width: 320, height: 800 });
        expect(await page.evaluate(() => document.body.scrollWidth)).toBeLessThanOrEqual(320);
        expect((await rows.nth(1).boundingBox())!.y).toBeGreaterThan((await rows.first().boundingBox())!.y);
        await page.setViewportSize({ width: 1600, height: 960 });
    }
});
