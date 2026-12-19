// pdx-tabs mount="lazy" (#1957), measured in Chromium: a component in a panel whose tab has not opened
// is never mounted, not mounted and then taken out. The tabs keep that panel's content out of the page
// from their setup, before their children are placed, and Chromium connects a parent before its
// children. happy-dom connects the children first, so this is measured here; what is in the page as
// tabs open and close is tabs-mount.test.ts.
import { test, expect, type Page } from './contracts/fixture';
import { openPage, loadMarkup } from './contracts/measure';

const markup = (mount: string) => `
    <pdx-tabs mount="${mount}">
        <div role="tablist">
            <button data-tab="one">One</button>
            <button data-tab="two">Two</button>
        </div>
        <div data-tab-panel="one"><p>Content one</p></div>
        <div data-tab-panel="two"><pdx-button id="later">Later</pdx-button></div>
    </pdx-tabs>`;

/** Mount the tabs, keeping a reference to the button of the second panel. */
async function mount(page: Page, mode: string): Promise<void> {
    await loadMarkup(page, markup(mode));
    await page.evaluate((html) => {
        document.getElementById('f')?.remove();
        const f = document.createElement('div');
        f.id = 'f';
        f.innerHTML = html;
        (window as unknown as { later: Element }).later = f.querySelector('#later')!;
        document.body.appendChild(f);
    }, markup(mode));
    await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
}

/** Whether the second panel's button has mounted: a component marks its host the first time. */
const mounted = (page: Page) => page.evaluate(() => {
    const b = (window as unknown as { later: Element }).later;
    return { connected: b.isConnected, mounted: b.hasAttribute('data-pdx-root') };
});

test.beforeEach(async ({ page }) => { await openPage(page, '/gotchas.html?case=tabs-mount'); });

test('lazy: a component in a panel not opened yet is never mounted, and mounts when its tab opens', async ({ page }) => {
    await mount(page, 'lazy');
    expect(await mounted(page)).toEqual({ connected: false, mounted: false });
    await page.locator('#f [data-tab="two"]').click();
    await expect.poll(() => mounted(page)).toEqual({ connected: true, mounted: true });
});

test('the control: eager mounts it from the start', async ({ page }) => {
    await mount(page, 'eager');
    expect(await mounted(page)).toEqual({ connected: true, mounted: true });
});
