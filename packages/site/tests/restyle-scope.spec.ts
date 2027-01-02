// A change inside an example restyles the example, not the page.
//
// The component page hung three `:has()` on its root and its gallery (the full-width toggle, the
// inline playground). A `:has()` on a container is asked again at every change under it, and its
// descendant rules then restyle the whole subtree: one write to a slider's thumb restyled 633 of the
// page's 1,086 elements, on every pointer move of a drag. The page now writes what those rules asked
// about as attributes on its root.
import { test, expect } from './fixture';

/** How many elements the style passes restyle while `change` runs and the next frame is drawn. */
async function restyledBy(page: import('@playwright/test').Page, change: () => Promise<void>): Promise<number> {
    const cdp = await page.context().newCDPSession(page);
    // The protocol types a trace event as strings by key; its `args` is an object.
    const events: Record<string, unknown>[] = [];
    cdp.on('Tracing.dataCollected', (e) => events.push(...e.value));
    const done = new Promise((resolve) => cdp.once('Tracing.tracingComplete', resolve));
    await cdp.send('Tracing.start', { transferMode: 'ReportEvents', traceConfig: { includedCategories: ['devtools.timeline', 'blink'] } });
    await change();
    await page.evaluate(() => new Promise<void>((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))));
    await cdp.send('Tracing.end');
    await done;
    await cdp.detach();
    return events.filter((e) => e.name === 'UpdateLayoutTree' && e.ph === 'X').reduce((sum, e) => {
        const args = e.args;
        const count = typeof args === 'object' && args !== null && 'elementCount' in args ? args.elementCount : 0;
        return sum + (typeof count === 'number' ? count : 0);
    }, 0);
}

test('a change inside an example does not restyle the component page', async ({ page }) => {
    await page.goto('/components/slider', { waitUntil: 'networkidle' });
    const thumb = page.locator('.cmp-gallery pdx-slider [role="slider"]').first();
    await expect(thumb).toBeVisible();
    const elements = await page.evaluate(() => document.querySelectorAll('*').length);
    // The page is large enough for the difference to show.
    expect(elements).toBeGreaterThan(500);

    // What a drag writes at each move: an attribute of the thumb and a child of its label.
    const restyled = await restyledBy(page, () => thumb.evaluate((el) => {
        el.setAttribute('aria-valuenow', '41');
        el.appendChild(document.createElement('i')).remove();
    }));
    expect(restyled, `one write inside a slider restyled ${restyled} of the page's ${elements} elements`).toBeLessThan(100);
});

test('the full-width toggle and the playground view still arrange the page', async ({ page }) => {
    await page.setViewportSize({ width: 1500, height: 900 });
    await page.goto('/components/slider', { waitUntil: 'networkidle' });
    const root = page.locator('.cmp');
    const nav = page.locator('.cmp-nav');
    await expect(nav).toBeVisible();
    await expect(root).toHaveAttribute('data-wide', 'false');
    await page.locator('.wide-toggle').click();
    await expect(root).toHaveAttribute('data-wide', 'true');
    await expect(nav).toBeHidden();
    await expect(page.locator('.cmp-toc')).toBeHidden();
    await page.locator('.wide-toggle').click();
    await expect(nav).toBeVisible();

    // The slider's gallery carries its playground: in that view the gallery shows it alone.
    await expect(root).toHaveAttribute('data-inline', '');
    await page.goto('/components/slider#playground', { waitUntil: 'networkidle' });
    await expect(root).toHaveAttribute('data-view', 'playground');
    await expect(page.locator('#demos')).toBeVisible();
    await expect(page.locator('.cmp-gallery #playground')).toBeVisible();
    const others = page.locator('.cmp-gallery > * > .page > :not(#playground)');
    expect(await others.count()).toBeGreaterThan(0);
    for (const other of await others.all()) await expect(other).toBeHidden();
});
