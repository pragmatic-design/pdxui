/**
 * A click on a generated page before its component is live is replayed, not lost (#1626).
 *
 * The page is served as the server wrote it. Its app's entry runs first and starts hydrating; the
 * chunks the page's demos are defined in come after. A click on «Open Dialog» in that window reached
 * no listener, and once the demo was live nothing dispatched it again. Here every chunk but the entry
 * is held back, the trigger is clicked while its host still waits, and then the chunks are released:
 * the dialog opens and holds the focus.
 */
import { test, expect, hydrated } from './fixture';

test('«Open Dialog» clicked before the demo is live opens the dialog once it is', async ({ page }) => {
    const held: (() => Promise<void>)[] = [];
    let holding = true;
    await page.route(/\/assets\/.+\.js$/, async (route) => {
        if (!holding || /\/assets\/index-[^/]+\.js$/.test(route.request().url())) return route.continue();
        held.push(() => route.continue());
    });
    await page.goto('/components/pdx-dialog', { waitUntil: 'commit' });
    // The entry has run — hydration is installed, and the app's own host is live — while the demos'
    // chunks are still held.
    await page.waitForFunction(() => !!document.querySelector('app-app') && !document.querySelector('app-app[data-pdx-ssr]'));
    const trigger = page.getByRole('button', { name: 'Open Dialog', exact: true }).first();
    expect(await trigger.evaluate((el) => !!el.closest('[data-pdx-ssr]')), 'the demo was live before the click: nothing is measured').toBe(true);
    await trigger.click();
    await expect(page.getByRole('dialog')).toHaveCount(0);

    holding = false;
    for (const release of held.splice(0)) await release();
    await hydrated(page);
    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible();
    await expect.poll(() => dialog.evaluate((el) => el.contains(document.activeElement))).toBe(true);
});
