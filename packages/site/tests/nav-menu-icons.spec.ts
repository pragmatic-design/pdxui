import { test, expect, hydrated } from './fixture';

test('a long menu loads named icons when revealed, including after a redraw', async ({ page }) => {
    await page.goto('/components/pdx-nav-menu', { waitUntil: 'domcontentloaded' });
    await hydrated(page);
    await page.evaluate(async () => {
        await customElements.whenDefined('pdx-nav-menu');
        const menu = document.createElement('pdx-nav-menu');
        menu.id = 'long-menu';
        menu.style.cssText = 'display:block;position:fixed;inset:0 auto auto 0;height:200px;width:280px;overflow:auto';
        Object.assign(menu, { items: Array.from({ length: 100 }, (_, i) =>
            ({ key: String(i), label: 'Item ' + i, icon: i === 99 ? 'star' : 'check' })) });
        document.body.appendChild(menu);
    });
    const menu = page.locator('#long-menu');
    const icons = menu.locator('pdx-icon');
    await expect(icons).toHaveCount(100);
    await expect(icons.first().locator('svg')).toHaveCount(1);
    await expect(icons.last()).not.toBeInViewport();
    await expect(icons.last()).not.toHaveAttribute('name', 'star');
    await icons.last().scrollIntoViewIfNeeded();
    await expect(icons.last().locator('svg')).toHaveCount(1);
    await expect(icons.last()).toHaveAttribute('name', 'star');
    await menu.evaluate(el => Object.assign(el, { filter: 'Item 99' }));
    await expect(icons).toHaveCount(1);
    await expect(icons.first().locator('svg')).toHaveCount(1);
});
