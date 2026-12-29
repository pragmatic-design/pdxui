import { test, expect } from './fixture';

test('the formatting toolbar selects the logical start and end edges in either direction', async ({ page }) => {
    await page.goto('/components/pdx-toolbar', { waitUntil: 'networkidle' });
    const demo = page.locator('app-demo-comp-toolbar-text-editor');
    const output = demo.locator('output');
    await expect(demo.locator('[aria-pressed=true]')).toHaveCount(1);
    // Which side of the output the text sits on: the gap to its left edge against the gap to its right.
    const side = () => output.evaluate(el => {
        const range = document.createRange();
        range.selectNodeContents(el);
        const text = range.getBoundingClientRect(), box = el.getBoundingClientRect();
        return text.left - box.left < box.right - text.right ? 'left' : 'right';
    });
    for (const dir of ['ltr', 'rtl']) {
        await demo.evaluate((el, value) => el.setAttribute('dir', value), dir);
        for (const edge of ['end', 'start']) {
            const button = demo.getByRole('button', { name: 'Align ' + edge });
            await button.click();
            await expect(button).toHaveAttribute('aria-pressed', 'true');
            await expect(output).toHaveCSS('text-align', edge);
            await expect.poll(side).toBe((edge === 'start') === (dir === 'ltr') ? 'left' : 'right');
        }
    }
});

test('pickup map is distinguished from the other maps', async ({ page }) => {
    await page.goto('/components/pdx-map', { waitUntil: 'networkidle' });
    const demo = page.locator('app-demo-comp-map-nearby');
    await expect(demo.getByRole('group', { name: 'Pickup points', exact: true })).toHaveCount(1);
    await expect(demo.getByRole('region', { name: 'Pickup points', exact: true })).toHaveCount(0);
});

for (const [component, example] of [['skeleton', 'accessibility'], ['spinner', 'overlay']]) {
    test(component + ' owns its loading feedback without the global busy veil', async ({ page }) => {
        await page.goto('/components/pdx-' + component, { waitUntil: 'networkidle' });
        const region = page.locator('app-demo-comp-' + component + '-' + example + ' [role=region]').first();
        await expect(region).toHaveAttribute('data-pdx-busy', 'own');
    });
}
