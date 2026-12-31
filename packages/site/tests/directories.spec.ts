import { test, expect, hydrated } from './fixture';

for (const [url, label, query, target] of [
    ['/components', 'Search components', '<pdx-data-grid>', '/components/pdx-data-grid'],
    ['/infra', 'Search services', 'createChunkTransfer', '/infra/transfers'],
    ['/blocks', 'Search blocks', 'login-sso', '/blocks/sign-in-up#block-login-sso'],
]) {
    test(label + ' by identifier, recover from no matches and open the result', async ({ page }) => {
        await page.goto(url);
        await hydrated(page);
        const search = page.getByRole('searchbox', { name: label, exact: true });
        await search.fill('no-such-result');
        await expect(page.getByText('No matches', { exact: true })).toBeVisible();
        await search.press('Escape');
        await expect(search).toHaveValue('');
        await search.fill(query);
        const link = page.locator('main a[href="' + target + '"]').first();
        await expect(link).toBeVisible();
        await link.click();
        await expect.poll(() => page.evaluate(() => location.pathname + location.hash)).toBe(target);
        if (url === '/blocks') {
            const heading = page.locator('[data-block="login-sso"] h2');
            await expect(heading).toBeInViewport();
            await expect(heading).toBeVisible();
            await expect(page.locator('[data-block="login-sso"] pdx-copy-button')).toHaveJSProperty('value', 'npx pdx add login-sso');
            await expect(page.locator('[data-block="login-sso"] .block-add')).toHaveText('npx pdx add login-sso');
        }
    });
}

test('the component directory fits a 320px screen and filters by category', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 720 });
    await page.goto('/components');
    await hydrated(page);
    expect(await page.evaluate(() => document.body.scrollWidth)).toBeLessThanOrEqual(320);
    const category = page.getByRole('combobox', { name: 'Component category' });
    await category.selectOption({ label: 'Data / DataGrid' });
    await expect(page.locator('.ci-card:visible')).toHaveCount(1);
    await expect(page.locator('.ci-card:visible')).toHaveAttribute('href', '/components/pdx-data-grid');
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.getByRole('button', { name: 'All components', exact: true }).click();
    expect(await page.locator('.ci-card:visible').count()).toBeGreaterThan(100);
});

test('the transfer example and API precede the fold on a laptop', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 820 });
    await page.goto('/infra/transfers');
    await hydrated(page);
    await expect(page.locator('[data-service-guide] summary')).toBeInViewport();
    await expect(page.locator('.cmp-gallery .demo-section h2').first()).toBeInViewport();
    expect((await page.locator('.cmp-gallery').boundingBox())!.width).toBeGreaterThan(1080);
});

test('every block has a direct link and a matching target in the generated gallery', async ({ page }) => {
    await page.goto('/blocks');
    await hydrated(page);
    const links = await page.locator('.blocks-grid a[href*="#block-"]').evaluateAll(nodes => nodes.map(n => n.getAttribute('href')!));
    expect(links.length).toBeGreaterThan(25);
    expect(new Set(links).size).toBe(links.length);
    for (const path of new Set(links.map(url => url.split('#')[0]))) {
        await page.goto(path);
        await hydrated(page);
        const targets = await page.locator('[data-block]').evaluateAll(nodes => nodes.map(n => n.getAttribute('data-block')));
        expect(links.filter(url => url.startsWith(path + '#')).map(url => url.split('#block-')[1])).toEqual(targets);
        for (const id of targets) await expect(page.locator('#block-' + id)).toHaveCount(1);
    }
});

test('mobile search fits both narrow directories without clipping the result count', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 800 });
    for (const route of ['/infra', '/blocks']) {
        await page.goto(route);
        await hydrated(page);
        // Exercise an input with a wider intrinsic width, independent of installed fonts.
        await page.getByRole('searchbox').evaluate(el => el.setAttribute('size', '32'));
        expect.soft(await page.evaluate(() => document.body.scrollWidth), route).toBeLessThanOrEqual(320);
        const box = (await page.locator('app-directory-search output').boundingBox())!;
        expect.soft(box.x + box.width, route).toBeLessThanOrEqual(304);
    }
});

test('the catalogue leads straight to search and offers two card densities', async ({ page }) => {
    await page.goto('/components');
    await hydrated(page);
    await expect(page.locator('.directory-head pdx-avatar, .ci-preview')).toHaveCount(0);
    await expect(page.getByRole('searchbox', { name: 'Search components', exact: true })).toBeInViewport();
    await page.getByRole('button', { name: 'Compact list' }).click();
    await expect(page.locator('.ci-card-sum').first()).toBeHidden();
    await page.getByRole('button', { name: 'Cards', exact: true }).click();
    await expect(page.locator('.ci-card-sum').first()).toBeVisible();
});

test('open a block by its full command, then reload at its heading', async ({ page }) => {
    await page.goto('/blocks');
    await hydrated(page);
    await page.getByRole('searchbox', { name: 'Search blocks' }).fill('npx pdx add topbar-simple');
    const result = page.locator('.block-group li a');
    await expect(result).toHaveCount(1);
    await result.click();
    const heading = page.locator('[data-block="topbar-simple"] h2');
    await expect(heading).toBeInViewport();
    await page.reload();
    await hydrated(page);
    await expect(heading).toBeInViewport();
    expect((await heading.boundingBox())!.y).toBeGreaterThanOrEqual(74);
    // A previous example can finish rendering after the page is already interactive.
    await page.evaluate(() => { document.documentElement.style.overflowAnchor = 'none'; });
    const first = page.locator('.blocks-gallery .demo-section').first();
    await first.evaluate(el => { el.style.paddingBlockStart = '1200px'; });
    await expect(heading).toBeInViewport();
    await page.keyboard.press('Home');
    await expect.poll(() => page.evaluate(() => scrollY)).toBe(0);
    await first.evaluate(async el => {
        el.style.paddingBlockStart = '600px';
        await new Promise<void>(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve())));
    });
    expect(await page.evaluate(() => scrollY)).toBe(0);
});
