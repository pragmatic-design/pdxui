/**
 * The CSS-only tier's states on its own /design pages, measured in Chromium: a state the page shows
 * must be drawn by the stylesheet, with the markup the page tells a reader to write.
 */
import { test, expect } from './fixture';

test.describe('/design/tabs', () => {
    // #1923: the page documented `.active`, which no stylesheet drew; the state is
    // `aria-selected="true"`, the one a screen reader hears, and every bar shows exactly one tab as it.
    test('every tab bar shows exactly one tab as the active one, the aria-selected one', async ({ page }) => {
        await page.goto('/design/tabs', { waitUntil: 'networkidle' });
        const bars = page.locator('div.pdx-tabs');
        expect(await bars.count()).toBeGreaterThanOrEqual(3);
        const found = await bars.evaluateAll((list) => list.map((bar) => {
            const tabs = [...bar.querySelectorAll<HTMLElement>('.pdx-tab:not([disabled])')];
            const look = (t: HTMLElement) => {
                const s = getComputedStyle(t);
                return [s.color, s.fontWeight, s.borderBottomColor, s.backgroundColor].join('|');
            };
            const looks = tabs.map(look);
            const count = new Map<string, number>();
            for (const l of looks) count.set(l, (count.get(l) ?? 0) + 1);
            const apart = tabs.filter((_, i) => count.get(looks[i]) === 1);
            return {
                text: tabs.map((t) => t.textContent!.trim()).join(' / '),
                apart: apart.map((t) => t.textContent!.trim()),
                selected: tabs.filter((t) => t.getAttribute('aria-selected') === 'true').map((t) => t.textContent!.trim()),
            };
        }));
        for (const bar of found) {
            expect(bar.selected, `${bar.text}: one tab is aria-selected`).toHaveLength(1);
            expect(bar.apart, `${bar.text}: the tab drawn apart from the others`).toEqual(bar.selected);
        }
    });

    test('the page documents one active state, aria-selected', async ({ page }) => {
        await page.goto('/design/tabs', { waitUntil: 'networkidle' });
        await expect(page.locator('main')).not.toContainText('.active');
    });
});
