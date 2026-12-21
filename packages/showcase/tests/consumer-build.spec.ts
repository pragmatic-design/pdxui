// An app built from npm routes (#1994; see consumer/prepare.mjs).
//
// `routed-app` is `pdx new project` with an outlet and two `@page` routes, installed from the packed
// packages and built with `pdx build`: the production build resolves the packages' `dist/`, where the
// router once had neither its outlet (its `customElements.define` was in a chunk `sideEffects` did not
// list, and the build dropped it) nor its route table (the compiler knew the seam only as a file of
// `src/`). The page rendered its shell and an empty main area. Here each route renders its page, by
// URL and by a link.

import { test, expect, type Page } from './fixture';
import { BUILT_APPS } from '../consumer/paths.mjs';

const { port } = BUILT_APPS.find((a) => a.name === 'routed-app')!;
const base = `http://localhost:${port}`;

/** The page's uncaught errors, and its console errors, from its first request on. */
function errorsOf(page: Page): string[] {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
    page.on('console', (m) => { if (m.type() === 'error') errors.push(`console: ${m.text()}`); });
    return errors;
}

const heading = (page: Page) => page.locator('pdx-router-outlet [data-test="page"]');

test('routed-app: the built app defines the outlet and renders the route at its URL', async ({ page }) => {
    const errors = errorsOf(page);
    await page.goto(`${base}/`);
    await page.waitForFunction(() => !!customElements.get('pdx-router-outlet'), undefined, { timeout: 10_000 });
    await expect(heading(page)).toHaveText('Home page');

    await page.goto(`${base}/about`);
    await expect(heading(page)).toHaveText('About page');
    expect(errors).toEqual([]);
});

test('routed-app: a link navigates between the two routes', async ({ page }) => {
    await page.goto(`${base}/`);
    await expect(heading(page)).toHaveText('Home page');
    await page.locator('[data-test="to-about"] a').click();
    await expect(heading(page)).toHaveText('About page');
    await expect(page).toHaveURL(`${base}/about`);
});
