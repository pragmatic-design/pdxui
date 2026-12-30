import { test, expect, hydrated } from './fixture';

test('each hero illustration has a finite entrance and honours reduced motion', async ({ page }) => {
    for (const art of ['layers', 'suite', 'agent']) {
        await page.emulateMedia({ reducedMotion: 'no-preference' });
        await page.goto('/home/' + art + '.svg');
        const endTimes = await page.evaluate(() => document.getAnimations().map(anim => Number(anim.effect?.getComputedTiming().endTime)));
        expect.soft(endTimes.length, art).toBeGreaterThan(0);
        expect.soft(endTimes.every(end => end > 0 && end <= 2000), art).toBe(true);
        await page.emulateMedia({ reducedMotion: 'reduce' });
        await expect.poll(() => page.evaluate(() => document.getAnimations().length)).toBe(0);
    }
});

test('reduced motion selects the still illustration even when an embedded SVG ignores the page preference', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/');
    await hydrated(page);
    for (const [index, art] of ['layers', 'suite', 'agent'].entries()) {
        await page.locator('[data-highlight="' + index + '"]').click();
        await expect.poll(() => page.locator('.visual img').evaluate(el => (el as HTMLImageElement).currentSrc))
            .toContain('/home/' + art + '.svg#still');
    }
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await expect.poll(() => page.locator('.visual img').evaluate(el => (el as HTMLImageElement).currentSrc)).toMatch(/agent\.svg$/);
});

test('the hero introduces an agent-first framework and missing components lead to the feature form', async ({ page }) => {
    await page.goto('/');
    await hydrated(page);
    const hero = page.locator('.hero');
    await hero.getByRole('button', { name: 'AI agents', exact: true }).click();
    await expect(hero.locator('h1')).toContainText('A frontend framework');
    await expect(hero.locator('h1 em')).toHaveText('designed for AI agents.');
    await hero.getByRole('button', { name: 'Components', exact: true }).click();
    const form = 'https://github.com/pragmatic-design/pdxui/issues/new?template=feature_request.yml&package=new%20component';
    const request = { name: /Request a component/ };
    await expect(hero.getByRole('link', request)).toHaveAttribute('href', form);
    await hero.getByRole('button', { name: 'Find a component' }).click();
    const menu = page.getByRole('dialog', { name: 'Components and services' });
    await menu.getByRole('searchbox').fill('not-in-the-catalog');
    await expect(menu.getByRole('link', request)).toHaveAttribute('href', form);
    await page.keyboard.press('Escape');
    await hero.getByRole('link', { name: 'Browse the full catalog' }).click();
    await page.getByRole('searchbox', { name: 'Search components', exact: true }).fill('missing-widget');
    await expect(page.locator('.directory-empty').getByRole('link', request)).toHaveAttribute('href', form);
});

test('the home highlights share the site catalog, routes and keyboard navigation', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/');
    await hydrated(page);
    const hero = page.getByRole('region', { name: 'PDX highlights' });
    await expect(hero.getByRole('heading', { level: 1 })).toHaveAccessibleName('The frontend solution for the age of agents.');
    await expect(hero.locator('#headline p')).toHaveText('One language to write it, one compiler to bind it, 150+ components to build it all. Write .pdx, ship standard Web Components.');
    await expect(hero.getByRole('button', { name: 'Start automatic rotation' })).toBeVisible();
    await hero.getByRole('button', { name: 'Components', exact: true }).click();
    await expect(hero.getByRole('link', { name: 'Browse the full catalog' })).toHaveAttribute('href', '/components');
    await page.keyboard.press('ArrowRight');
    await expect(hero.getByRole('button', { name: 'AI agents' })).toBeFocused();
    await expect(hero.getByRole('link', { name: 'Set up your agent' })).toHaveAttribute('href', '/docs/agents');
    await hero.getByRole('button', { name: 'Explore components' }).click();
    const menu = page.getByRole('dialog', { name: 'Components and services' });
    await expect(menu.getByRole('searchbox')).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(hero.getByRole('button', { name: 'Explore components' })).toBeFocused();
    for (const width of [1440, 961, 820, 390, 320]) {
        await page.setViewportSize({ width, height: 800 });
        const positions = [];
        for (const name of ['Overview', 'Components', 'AI agents']) {
            await hero.getByRole('button', { name, exact: true }).click();
            expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
            positions.push(await hero.locator('.slides').evaluate(el => el.getBoundingClientRect().top + scrollY));
            await expect.poll(() => hero.locator('img').evaluate(img => img instanceof HTMLImageElement && img.naturalWidth)).toBeGreaterThan(0);
        }
        expect(Math.max(...positions) - Math.min(...positions), 'slide controls at ' + width).toBeLessThan(2);
    }
    await hero.getByRole('link', { name: 'Set up your agent' }).click();
    await expect(page).toHaveURL(/\/docs\/agents$/);
    await expect(hero).toHaveCount(0);
});

test('each catalog result has a decorative icon, including services and filtered results', async ({ page }) => {
    await page.goto('/docs/compiler');
    await hydrated(page);
    await page.getByRole('button', { name: 'Browse components and services' }).click();
    const menu = page.getByRole('dialog', { name: 'Components and services' });
    await expect(menu.getByRole('searchbox')).toBeFocused();
    const links = menu.locator('.matches a');
    for (const category of await menu.locator('.categories button').all()) {
        await category.click();
        await expect(links.first()).toBeVisible();
        await expect(links.locator('pdx-icon[aria-hidden=true] svg')).toHaveCount(await links.count());
    }
    await menu.getByRole('searchbox').fill('pdx-data-grid');
    const grid = menu.getByRole('link', { name: 'Data Grid', exact: true });
    await expect(grid.locator('pdx-icon')).toHaveJSProperty('name', 'table');
});

test('opening the home catalog does not fetch a script for each icon', async ({ page }) => {
    await page.goto('/', { waitUntil: 'networkidle' });
    await hydrated(page);
    const scripts: string[] = [];
    page.on('request', request => {
        if (request.resourceType() === 'script') scripts.push(request.url());
    });
    await page.getByRole('button', { name: 'Explore components' }).click();
    await expect(page.locator('#catalog .matches pdx-icon svg').first()).toBeVisible();
    expect(scripts.length).toBeLessThan(12);
});

test('rotation pauses for the open catalog and stops after a manual choice', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    const now = new Date('2026-01-01T10:00:00Z');
    await page.clock.install({ time: now });
    await page.clock.pauseAt(new Date(now.getTime() + 1000));
    await page.goto('/');
    await hydrated(page);
    // The modal temporarily makes the rest of the page inert.
    const hero = page.locator('.landing .hero');
    const art = hero.locator('.visual');
    await expect(hero).toHaveAttribute('data-running', 'true');
    await page.clock.fastForward(8000);
    await expect(art).toHaveAttribute('data-art', 'suite');
    await page.getByRole('button', { name: 'Browse components and services' }).click();
    await expect(page.getByRole('dialog')).toBeVisible();
    await expect(hero).not.toHaveAttribute('data-running', 'true');
    await page.clock.fastForward(16000);
    await expect(art).toHaveAttribute('data-art', 'suite');
    await page.keyboard.press('Escape');
    await expect(hero).toHaveAttribute('data-running', 'true');
    await page.clock.fastForward(8000);
    await expect(art).toHaveAttribute('data-art', 'agent');
    await hero.getByRole('button', { name: 'Overview' }).click();
    await page.mouse.move(0, 0);
    await page.clock.fastForward(16000);
    await expect(art).toHaveAttribute('data-art', 'layers');
    await expect(hero.getByRole('button', { name: 'Start automatic rotation' })).toBeVisible();
});
