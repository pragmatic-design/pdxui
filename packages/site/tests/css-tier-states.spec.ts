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

test.describe('/design/menu', () => {
    // #1924: the checked items drew no mark and collapsed to 1rem, the label spilling out of them.
    // A checkable item shows one tick when checked and none when not, as wide as its menu, its label
    // inside it and in line with the other items' labels. What a person sees is counted: the text and
    // every ::before and ::after in the item, whichever element draws the tick.
    test('a checkable item shows its tick, is as wide as the menu, and its label lines up', async ({ page }) => {
        await page.goto('/design/menu', { waitUntil: 'networkidle' });
        const menus = page.locator('.pdx-menu').filter({ has: page.locator('[role="menuitemcheckbox"], [role="menuitemradio"]') });
        expect(await menus.count()).toBeGreaterThanOrEqual(2);
        const found = await menus.evaluateAll((list) => list.map((menu) => {
            const ticks = (el: Element) => {
                let seen = 0;
                for (const node of [el, ...el.querySelectorAll('*')]) {
                    for (const pseudo of ['::before', '::after']) {
                        const content = getComputedStyle(node, pseudo).content;
                        if (content !== 'none' && content.includes('✓')) seen++;
                    }
                }
                return seen + ((el.textContent ?? '').split('✓').length - 1);
            };
            const box = menu.getBoundingClientRect();
            const style = getComputedStyle(menu);
            const inner = box.width - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight)
                - parseFloat(style.borderLeftWidth) - parseFloat(style.borderRightWidth);
            const items = [...menu.querySelectorAll<HTMLElement>('[role="menuitemcheckbox"], [role="menuitemradio"]')];
            return items.map((item) => {
                // Where the label's first letter is drawn: the item's last text node.
                const texts = [...item.childNodes].filter((n) => n.nodeType === Node.TEXT_NODE && n.textContent!.trim());
                const range = document.createRange();
                range.selectNodeContents(texts[texts.length - 1] ?? item);
                return {
                    label: item.textContent!.trim(),
                    checked: item.getAttribute('aria-checked') === 'true',
                    ticks: ticks(item),
                    fullWidth: Math.abs(item.getBoundingClientRect().width - inner) <= 1,
                    overflow: item.scrollWidth - item.clientWidth,
                    labelX: Math.round(range.getBoundingClientRect().left),
                };
            });
        }));
        for (const items of found) {
            for (const item of items) {
                expect(item.ticks, `${item.label}: ticks drawn`).toBe(item.checked ? 1 : 0);
                expect(item.fullWidth, `${item.label}: as wide as its menu`).toBe(true);
                expect(item.overflow, `${item.label}: label overflow (px)`).toBeLessThanOrEqual(0);
            }
            expect(new Set(items.map((i) => i.labelX)).size, `labels in one column: ${items.map((i) => `${i.label} ${i.labelX}`).join(', ')}`).toBe(1);
        }
    });
});
