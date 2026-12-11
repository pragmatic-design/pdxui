// pdx-sidebar on the beta contract (#289): `open` is a model since the sidebar closes itself as a drawer
// (#1773), and the classes it set on its host become custom
// states, `collapsed` and `mini`, and the sidebar's own look comes from its tag, so the host carries
// no class; it draws nothing of its own, so it has no parts. Measured in Chromium.
import { test, expect, type Page } from './contracts/fixture';
import { openPage, loadMarkup } from './contracts/measure';

/** Put `html` in a fresh <div id="f"> and wait for it to render. */
async function mount(page: Page, html: string): Promise<void> {
    await loadMarkup(page, html);
    await page.evaluate((markup) => {
        document.getElementById('f')?.remove();
        const f = document.createElement('div');
        f.id = 'f';
        f.innerHTML = markup;
        document.body.appendChild(f);
    }, html);
    await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
}

const SIDEBAR = (attrs = '') => `<div style="height: 300px; display: flex"><pdx-sidebar ${attrs}><a href="#">Dashboard</a></pdx-sidebar><main style="flex: 1">Content</main></div>`;
const host = (page: Page) => page.locator('#f pdx-sidebar');
const states = (page: Page) => host(page).evaluate((h) => ['collapsed', 'mini'].filter((s) => h.matches(`:state(${s})`)));
const box = (page: Page) => host(page).evaluate((h) => ({ width: h.getBoundingClientRect().width, display: getComputedStyle(h).display }));
const setOpen = (page: Page, open: boolean) => host(page).evaluate((h, o) => { (h as HTMLElement & { open: boolean }).open = o; }, open);

test.beforeEach(async ({ page }) => { await openPage(page, '/gotchas.html?case=sidebar-beta-contract'); });

test('open, it is laid out from its tag, in none of its states, with no class on the host', async ({ page }) => {
    await mount(page, SIDEBAR());
    // Written by the sidebar once it has run: wait on it, not on a visible box.
    await expect(host(page)).toHaveAttribute('role', 'complementary');
    expect(await host(page).getAttribute('class')).toBeNull();
    expect(await states(page)).toEqual([]);
    expect(await box(page)).toEqual({ width: 260, display: 'flex' });
});

test('closed it is :state(collapsed) and takes no width; closed and mini, :state(mini), an icon rail', async ({ page }) => {
    await mount(page, SIDEBAR('mini'));
    await expect(host(page)).toHaveAttribute('role', 'complementary');
    await setOpen(page, false);
    await expect.poll(() => states(page)).toEqual(['collapsed', 'mini']);
    await expect.poll(async () => (await box(page)).width).toBe(60);
    await host(page).evaluate((h) => { (h as HTMLElement & { mini: boolean }).mini = false; });
    await expect.poll(() => states(page)).toEqual(['collapsed']);
    // Width 0: what is left is its 1px border.
    await expect.poll(async () => (await box(page)).width).toBeLessThanOrEqual(1);
    expect(await host(page).getAttribute('class')).toBeNull();
    await setOpen(page, true);
    await expect.poll(() => states(page)).toEqual([]);
    await expect.poll(async () => (await box(page)).width).toBe(260);
});

test('on the right, its border is on its left edge', async ({ page }) => {
    await mount(page, SIDEBAR('position="right"'));
    await expect(host(page)).toHaveAttribute('role', 'complementary');
    const edges = await host(page).evaluate((h) => {
        const s = getComputedStyle(h);
        return { left: s.borderLeftStyle, right: s.borderRightStyle };
    });
    expect(edges).toEqual({ left: 'solid', right: 'none' });
});

test('on paper the element takes no room, as its .pdx-sidebar class did', async ({ page }) => {
    await mount(page, SIDEBAR());
    await expect(host(page)).toHaveAttribute('role', 'complementary');
    expect((await box(page)).width).toBeGreaterThan(0);
    await page.emulateMedia({ media: 'print' });
    expect(await host(page).evaluate((h) => h.getBoundingClientRect().height)).toBe(0);
});

// Below `drawer-below` (#1773) the sidebar is a drawer: off the page until opened, over the content
// with a backdrop, closed by Escape and by the backdrop, the focus put in it and given back to the
// opener. Its own closing writes `open` and announces `open-change`.
test.describe('as a drawer below its breakpoint', () => {
    const DRAWER = `<div style="height: 300px; display: flex"><button id="opener" type="button">Menu</button><pdx-sidebar drawer-below="md"><a href="#">Dashboard</a></pdx-sidebar><main style="flex: 1">Content</main></div>`;
    const isOpen = (page: Page) => host(page).evaluate((h) => (h as HTMLElement & { open: boolean }).open);
    const drawerStates = (page: Page) => host(page).evaluate((h) => ['drawer', 'collapsed'].filter((s) => h.matches(`:state(${s})`)));
    /** The opener writes `open`, as an app's menu button does; the sidebar's announcements are recorded. */
    async function wire(page: Page): Promise<void> {
        await page.evaluate(() => {
            const w = window as unknown as { changes: boolean[] };
            w.changes = [];
            const sb = document.querySelector('#f pdx-sidebar') as HTMLElement & { open: boolean };
            sb.addEventListener('open-change', (e) => w.changes.push((e as CustomEvent<{ value: boolean }>).detail.value));
            document.getElementById('opener')!.addEventListener('click', () => { sb.open = true; });
        });
    }
    const changes = (page: Page) => page.evaluate(() => (window as unknown as { changes: boolean[] }).changes);
    const focusIn = (page: Page) => host(page).evaluate((h) => h.contains(document.activeElement));
    const focusedId = (page: Page) => page.evaluate(() => document.activeElement?.id ?? '');

    test('at 390 px it starts closed and takes no width', async ({ page }) => {
        await page.setViewportSize({ width: 390, height: 700 });
        await mount(page, DRAWER);
        await expect.poll(() => drawerStates(page)).toEqual(['drawer', 'collapsed']);
        expect(await isOpen(page)).toBe(false);
        const layout = await page.evaluate(() => ({
            opener: document.getElementById('opener')!.getBoundingClientRect().right,
            main: document.querySelector('#f main')!.getBoundingClientRect().left,
        }));
        expect(layout.main).toBe(layout.opener);
        // Hidden once its fade has ended: out of the accessibility tree and of the Tab order.
        await expect.poll(() => host(page).evaluate((h) => getComputedStyle(h).visibility)).toBe('hidden');
    });

    test('opened it is over the content with a backdrop and the focus inside; Escape closes it and gives the focus back', async ({ page }) => {
        await page.setViewportSize({ width: 390, height: 700 });
        await mount(page, DRAWER);
        await expect.poll(() => drawerStates(page)).toEqual(['drawer', 'collapsed']);
        await wire(page);
        await page.click('#opener');
        await expect.poll(() => drawerStates(page)).toEqual(['drawer']);
        await expect.poll(() => focusIn(page)).toBe(true);
        await expect(host(page)).toHaveAttribute('aria-modal', 'true');
        await expect(host(page)).toHaveAttribute('role', 'dialog');
        const drawn = await host(page).evaluate((h) => {
            const r = h.getBoundingClientRect();
            return {
                left: r.left, width: r.width,
                position: getComputedStyle(h).position,
                backdrop: getComputedStyle(h, '::before').backgroundColor,
                // The content beside it is under the backdrop: a point there hits the sidebar's scrim.
                hit: document.elementFromPoint(370, 150) === h,
                main: document.querySelector('#f main')!.getBoundingClientRect().left,
            };
        });
        expect(drawn).toMatchObject({ left: 0, width: 260, position: 'fixed', hit: true });
        expect(drawn.backdrop).not.toBe('rgba(0, 0, 0, 0)');
        // Over the content, not beside it: the content has not moved.
        expect(drawn.main).toBeLessThan(260);
        await page.keyboard.press('Escape');
        await expect.poll(() => drawerStates(page)).toEqual(['drawer', 'collapsed']);
        expect(await isOpen(page)).toBe(false);
        expect(await changes(page)).toEqual([false]);
        await expect.poll(() => focusedId(page)).toBe('opener');
    });

    test('a click on the backdrop closes it and gives the focus back', async ({ page }) => {
        await page.setViewportSize({ width: 390, height: 700 });
        await mount(page, DRAWER);
        await expect.poll(() => drawerStates(page)).toEqual(['drawer', 'collapsed']);
        await wire(page);
        await page.click('#opener');
        await expect.poll(() => focusIn(page)).toBe(true);
        await page.mouse.click(370, 150);
        await expect.poll(() => isOpen(page)).toBe(false);
        expect(await changes(page)).toEqual([false]);
        await expect.poll(() => focusedId(page)).toBe('opener');
        // A click inside the panel does not close it.
        await page.click('#opener');
        await expect.poll(() => focusIn(page)).toBe(true);
        await page.mouse.click(200, 150);
        expect(await isOpen(page)).toBe(true);
    });

    test('at 1280 px it is the sidebar it always was, and crossing the breakpoint closes and restores it', async ({ page }) => {
        await mount(page, DRAWER);
        await expect(host(page)).toHaveAttribute('role', 'complementary');
        expect(await drawerStates(page)).toEqual([]);
        expect(await box(page)).toEqual({ width: 260, display: 'flex' });
        expect(await host(page).getAttribute('aria-modal')).toBeNull();
        await wire(page);
        await page.setViewportSize({ width: 390, height: 700 });
        await expect.poll(() => drawerStates(page)).toEqual(['drawer', 'collapsed']);
        await page.setViewportSize({ width: 1280, height: 720 });
        await expect.poll(() => drawerStates(page)).toEqual([]);
        expect(await isOpen(page)).toBe(true);
        expect(await changes(page)).toEqual([false, true]);
    });
});
