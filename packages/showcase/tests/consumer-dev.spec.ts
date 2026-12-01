// An app installed from npm runs in `vite dev`, its components styled (see consumer/prepare.mjs).
//
// Two consumers of the packed packages: an app made by `pdx new project` with the compiler, and a React
// app without it that imports only the foundations, a theme and `@pdxui/ui/button`. In each, the page
// loads with no error, `pdx-button` is defined, and its button is drawn by the buttons sheet (radius,
// height) — which a CSS import lost in Vite's dependency pre-bundle left undrawn: 0 px and 25 px.

import { test, expect, type Page } from '@playwright/test';
import { APPS } from '../consumer/paths.mjs';

/** The page's uncaught errors, and its console errors, from its first request on. */
function errorsOf(page: Page): string[] {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
    page.on('console', (m) => { if (m.type() === 'error') errors.push(`console: ${m.text()}`); });
    return errors;
}

/** The primary button's drawn radius and height. */
async function button(page: Page): Promise<{ radius: number; height: number }> {
    await page.waitForFunction(() => !!customElements.get('pdx-button'));
    const root = page.locator('[data-test="btn"] [data-part="root"]');
    await expect(root).toBeVisible();
    return root.evaluate((el) => ({
        radius: parseFloat(getComputedStyle(el).borderTopLeftRadius),
        height: el.getBoundingClientRect().height,
    }));
}

for (const { name, port } of APPS) {
    test(`${name}: runs in vite dev, pdx-button drawn by its sheet`, async ({ page }) => {
        const errors = errorsOf(page);
        await page.goto(`http://localhost:${port}/`);
        const { radius, height } = await button(page);
        expect(radius, 'the buttons sheet did not reach the page').toBeGreaterThan(0);
        expect(height, 'the button is not the height the sheet gives it').toBeGreaterThanOrEqual(32);
        expect(errors).toEqual([]);
    });
}

test('pdx-app: a CSS-only class in a template brings its sheet', async ({ page }) => {
    const { port } = APPS.find((a) => a.name === 'pdx-app')!;
    await page.goto(`http://localhost:${port}/`);
    await page.waitForFunction(() => !!customElements.get('pdx-button'));
    // `.pdx-table` is drawn by components/table.css, which the compiler imports for the template: its
    // cells take the sheet's padding (a space token), where the browser's own is 1px.
    const padding = await page.locator('[data-test="table"] td').evaluate((el) => parseFloat(getComputedStyle(el).paddingLeft));
    expect(padding, 'components/table.css did not reach the page').toBeGreaterThan(4);
});
