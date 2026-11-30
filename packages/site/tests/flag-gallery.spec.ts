/**
 * The flag page's "Every flag" shows every flag pdx-flag ships (#1492).
 *
 * It showed nine, and a developer could not see which regions exist or how each is written without
 * reading the source. The section reads the list off the generated loader map; this counts what it
 * draws against that map's entries, read from the file, and searches it.
 */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { test, expect } from './fixture';

const LOADERS = fileURLToPath(new URL('../../ui/src/flag/flag-loaders.ts', import.meta.url));
// Match: one loader entry, `    it: () => import('./flags/it'),`
const shipped = [...readFileSync(LOADERS, 'utf8').matchAll(/^\s+([a-z-]+): \(\) => import\(/gm)].length;

test('"Every flag" draws one cell per flag the component ships, and a search narrows it', async ({ page }) => {
    await page.goto('/components/pdx-flag', { waitUntil: 'domcontentloaded' });
    const grid = page.locator('[data-test="every-flag"]');
    // The grid is deferred to the viewport: scroll the section in.
    await page.getByRole('heading', { name: 'Every flag', exact: true }).scrollIntoViewIfNeeded();
    await grid.waitFor();
    expect(shipped, 'the loader map was read').toBeGreaterThan(200);
    await expect(grid.locator('li')).toHaveCount(shipped);

    await page.getByRole('textbox', { name: 'Find a flag' }).fill('it');
    await expect(grid.locator('li', { hasText: 'IT' }).first()).toBeVisible();
    const narrowed = await grid.locator('li').count();
    expect(narrowed, 'the search narrows the list').toBeLessThan(shipped);
    expect(narrowed).toBeGreaterThan(0);
});
