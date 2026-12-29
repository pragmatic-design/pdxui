import { test, expect, hydrated } from './fixture';

test('a schema reserves the same space before its rows arrive and skips cached placeholders', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/components/pdx-spinner', { waitUntil: 'domcontentloaded' });
    await hydrated(page);
    await page.locator('.cmp-examples').getByRole('tab', { name: 'Skeleton' }).click();
    const demo = page.locator('app-demo-comp-skeleton-schema');
    const region = demo.getByRole('region', { name: 'Shipment preview' });
    await expect(region).toContainText('Lyon');
    const size = () => region.evaluate(el => [el.clientWidth, el.clientHeight]);
    const before = await size();
    await demo.getByRole('button', { name: 'Start request' }).click();
    await expect(region).toHaveAttribute('aria-busy', 'true');
    const shapes = region.locator('.pdx-skeleton');
    await expect(shapes).toHaveCount(10);
    await expect(shapes.first()).toHaveCSS('animation-name', 'none');
    await expect(region.locator('button, input, [tabindex]')).toHaveCount(0);
    expect(await size()).toEqual(before);
    await demo.getByRole('button', { name: 'Hide weight' }).click();
    await expect(shapes).toHaveCount(7);
    await demo.getByRole('button', { name: 'Finish request' }).click();
    await expect(region).toContainText('Lyon');
    await expect(shapes).toHaveCount(0);
    expect(await size()).toEqual(before);
    await region.evaluate(el => {
        new MutationObserver(changes => {
            for (const change of changes) {
                for (const node of change.addedNodes) {
                    if (node instanceof Element && (node.matches('.pdx-skeleton') || node.querySelector('.pdx-skeleton'))) {
                        el.setAttribute('data-flash', 'yes');
                    }
                }
            }
        }).observe(el, { subtree: true, childList: true });
    });
    await demo.getByRole('button', { name: 'Cached response' }).click();
    await expect(region).toContainText('Batch 3');
    await expect(region).toHaveAttribute('aria-busy', 'false');
    await expect(region).not.toHaveAttribute('data-flash', 'yes');
});
