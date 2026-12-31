import { test, expect, hydrated } from './fixture';

for (const width of [375, 1440]) {
    test(`opening a shared section selects its feature and scrolls after render at ${width}px`, async ({ page }) => {
        await page.setViewportSize({ width, height: 850 });
        await page.goto('/components/pdx-data-grid#data-grid-toolbar--sec-frozen-columns');
        const toolbar = page.getByRole('tab', { name: 'Toolbar', exact: true });
        await expect(toolbar).toHaveAttribute('aria-selected', 'true');
        const heading = page.locator('app-demo-comp-data-grid-toolbar-frozen-columns h2').first();
        await expect(heading).toBeInViewport();
        await expect.poll(async () => (await heading.boundingBox())?.y).toBeGreaterThanOrEqual(60);
        await expect(page.locator('.cmp-toc-link', { hasText: 'Frozen Columns' })).toHaveAttribute('href', '#data-grid-toolbar--sec-frozen-columns');
        await toolbar.focus();
        await page.keyboard.press('Home');
        await expect(page.getByRole('tab', { name: 'Overview', exact: true })).toBeFocused();
        await expect(page).toHaveURL(/\/components\/pdx-data-grid$/);
        await page.goBack();
        await expect(toolbar).toHaveAttribute('aria-selected', 'true');
        await expect(heading).toBeInViewport();
    });
}

test('the original calendar range link still opens the example after the playground', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 640 });
    await page.goto('/components/pdx-calendar#g1-range');
    await hydrated(page);
    await expect(page.locator('app-comp-calendar h2', { hasText: /^Range$/ })).toBeInViewport();
});

test('previously shared section URLs still open the right example', async ({ page }) => {
    await page.goto('/components/pdx-data-grid#g5-frozen-columns');
    await expect(page.locator('app-demo-comp-data-grid-toolbar-frozen-columns h2').first()).toBeInViewport();
});

test('a late grid above a shared example keeps the heading in place until the reader scrolls', async ({ page }) => {
    await page.goto('/components/pdx-data-grid#g5-frozen-columns');
    await hydrated(page);
    // Browser scroll anchoring is optional. Simulate rows arriving after initial layout.
    await page.addStyleTag({ content: 'html { overflow-anchor: none; }' });
    const heading = page.locator('app-demo-comp-data-grid-toolbar-frozen-columns h2').first();
    const previous = page.locator('app-demo-comp-data-grid-paginated section').first();
    await expect(heading).toBeInViewport();
    const grow = () => previous.evaluate(el => {
        el.style.paddingBlockStart = (parseFloat(el.style.paddingBlockStart) || 0) + window.innerHeight + 'px';
    });
    await grow();
    await expect(heading).toBeInViewport();
    await expect.poll(async () => (await heading.boundingBox())?.y).toBeGreaterThanOrEqual(60);
    await page.keyboard.press('Home');
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0);
    await grow();
    await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
    expect(await page.evaluate(() => window.scrollY)).toBe(0);
});

test('find a control by tag, then follow the related service and return to it', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 850 });
    await page.goto('/components/pdx-button');
    await page.locator('.cmp-nav-toggle').click();
    const search = page.getByRole('searchbox', { name: 'Find a component or service' });
    await search.fill('pdx-file-upload');
    await expect(page.locator('.cmp-nav-list .cmp-nav-link')).toHaveCount(1);
    await page.locator('.cmp-nav-list a[href="/components/pdx-file-upload"]').click();
    const services = page.getByRole('navigation', { name: 'Related services' });
    await services.getByRole('link', { name: 'File transfers' }).click();
    await expect(page).toHaveURL(/\/infra\/transfers$/);
    await page.getByRole('navigation', { name: 'Related components' }).getByRole('link', { name: 'File Upload' }).click();
    await expect(page).toHaveURL(/\/components\/pdx-file-upload$/);
    await page.locator('.cmp-nav-toggle').click();
    await search.fill('audio');
    await page.locator('.cmp-nav-list a[href="/infra/commands"]').click();
    await expect(page.locator('app-demo-comp-toast-sound')).toBeVisible();
});

test('loading the whiteboard keeps the phone copy control in place', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/infra/drag');
    await hydrated(page);
    const copy = page.locator('app-demo-infra-drag-transfer').getByRole('button', { name: 'Copy selection' });
    const top = () => copy.evaluate(el => el.getBoundingClientRect().top + window.scrollY);
    const placeholder = page.locator('[data-board-placeholder]');
    await expect(placeholder).toBeAttached();
    const before = await top();
    await placeholder.scrollIntoViewIfNeeded();
    await expect(page.locator('app-demo-infra-drag-whiteboard svg[aria-label="Planning board"]')).toBeVisible();
    expect(Math.abs(await top() - before)).toBeLessThanOrEqual(1);
});

test('a shared service link opens a deferred example without eager work on the rest of the page', async ({ page }) => {
    await page.goto('/infra/drag#sec-infra-drag-whiteboard');
    await expect(page.getByRole('navigation', { name: 'Examples' }).getByRole('link', { name: 'Planning whiteboard' })).toHaveAttribute('href', '#sec-infra-drag-whiteboard');
    await expect(page.locator('app-demo-infra-drag-whiteboard h3').first()).toBeInViewport();
    await expect(page.locator('#sec-infra-drag-whiteboard')).toHaveCount(1);
});

test('combined feature pages appear only once in the tab list', async ({ page }) => {
    await page.goto('/components/pdx-password-input');
    await expect(page.locator('.cmp-examples [role=tab]')).toHaveText(['Overview', 'Password and search']);
});

test('hydrating an example keeps every link attached to a live target', async ({ page }) => {
    for (const tag of ['app-shell', 'field-group']) {
        await page.goto('/components/pdx-' + tag);
        await hydrated(page);
        const links = page.locator('.cmp-toc-link[href^="#sec-comp-"]');
        await expect(links).toHaveCount(await page.locator('.demo-section').count());
        for (const href of await links.evaluateAll(nodes => nodes.map(node => node.getAttribute('href')!))) {
            await expect(page.locator(href)).toHaveCount(1);
        }
    }
});
