import { test, expect, type Page } from './fixture';

async function open(page: Page) {
    await page.setViewportSize({ width: 360, height: 900 });
    await page.goto('/infra/search?find=lamp&lang=en', { waitUntil: 'networkidle' });
    const panel = page.locator('app-demo-infra-search-catalogue');
    const input = panel.locator('pdx-input input');
    const find = async (term: string) => {
        await input.fill(term);
        await panel.getByRole('button', { name: 'Search catalogue' }).click();
        await expect(page).toHaveURL(new RegExp('find=' + term));
    };
    return { panel, find, input, products: panel.locator('[data-products] button'), details: panel.locator('[data-details]'),
        count: panel.locator('[data-count]'), status: panel.locator('[data-status]') };
}

test('direct URL, shared readers, browser history and basket state', async ({ page }) => {
    const { panel, find, input, count, products, details } = await open(page);
    const basket = page.locator('app-demo-infra-search-state');
    await basket.getByRole('button', { name: 'Add lamp' }).click();
    await expect(basket.locator('pdx-badge')).toHaveText('Basket · 1');
    await expect(basket.locator('output')).toContainText('1 × €45 = €45');
    await expect(input).toHaveValue('lamp');
    await expect(products).toHaveText(['Luna lamp', 'Arc lamp']);
    await expect(count).toContainText('Requests 1');
    await products.last().click();
    await expect(details).toContainText('Arc lamp');
    await find('desk');
    await expect(page).toHaveURL(/lang=en/);
    await expect(details).toContainText('Oak desk');
    await expect(count).toContainText('Requests 2');
    await page.goBack();
    await expect(input).toHaveValue('lamp');
    await expect(details).toContainText('Arc lamp');
    await expect(count).toContainText('Requests 2');
    await page.goForward();
    await expect(input).toHaveValue('desk');
    await expect(details).toContainText('Oak desk');
    await expect(count).toContainText('Requests 2');
    await expect(basket.locator('output')).toContainText('1 × €45 = €45');
    for (const dir of ['ltr', 'rtl']) {
        await panel.evaluate((node, value) => node.setAttribute('dir', value), dir);
        expect(await panel.evaluate(node => node.scrollWidth - node.clientWidth)).toBeLessThanOrEqual(1);
    }
});

test('superseding a held request cancels it, a failed read keeps the previous results until retry', async ({ page }) => {
    const { panel, find, count, products, details, status } = await open(page);
    await panel.getByRole('switch', { name: 'Hold new requests' }).click();
    await find('desk');
    await expect(panel.locator('[data-previous]')).toContainText('lamp');
    await find('chair');
    await expect(count).toContainText('Requests 3 · Cancelled 1');
    await panel.getByRole('button', { name: 'Fail request' }).click();
    await expect(status).toContainText('Catalogue unavailable');
    await expect(products).toHaveCount(2);
    await panel.getByRole('button', { name: 'Retry search' }).click();
    await expect(products).toHaveText(['Linen chair']);
    await expect(details).toContainText('Linen chair');
    await expect(count).toContainText('Requests 4 · Cancelled 1');
    await find('nothing');
    await expect(panel.locator('[data-products]')).toContainText('No products found');
});

test('a late refusal only rolls back the item that failed', async ({ page }) => {
    await open(page);
    const panel = page.locator('app-demo-infra-search-optimistic');
    const items = panel.locator('[data-lamp]');
    await expect(items).toHaveCount(2);
    for (const row of await items.all()) await row.getByRole('button', { name: 'Save' }).click();
    await expect(panel.locator('output').first()).toContainText('2');
    await items.last().getByRole('button', { name: 'Accept' }).click();
    await items.first().getByRole('button', { name: 'Reject' }).click();
    await expect(items.first()).toContainText('Outside collection');
    await expect(items.last()).toContainText('In collection');
    await expect(panel.locator('output').first()).toContainText('1');
    await expect(panel.locator('output').last()).toContainText('Luna lamp reverted');
});
