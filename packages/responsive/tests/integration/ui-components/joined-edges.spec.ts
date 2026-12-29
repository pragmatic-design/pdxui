import { test, expect, type Page } from './contracts/fixture';
import { openPage, loadMarkup } from './contracts/measure';

async function group(page: Page, tag: 'button' | 'toggle', dir: string, vertical: boolean, attrs: string) {
    await openPage(page, '/gotchas.html?case=joined-edges');
    const items = ['A', 'B', 'C'].map(v => `<pdx-${tag} value="${v}">${v}</pdx-${tag}>`).join('');
    const html = `<div id="joined" dir="${dir}"><pdx-${tag}-group orientation="${vertical ? 'vertical' : 'horizontal'}" ${attrs}>${items}</pdx-${tag}-group></div>`;
    await loadMarkup(page, html);
    await page.evaluate(m => document.body.insertAdjacentHTML('afterbegin', m), html);
    const buttons = page.locator('#joined button');
    await expect(buttons).toHaveCount(3);
    await buttons.nth(1).hover();
    return buttons;
}

// Hit-test both shared pixels. The computed border colour alone says nothing
// about which of the two overlapping buttons actually paints the divider.
for (const layout of ['ltr', 'rtl', 'vertical']) {
    const vertical = layout === 'vertical';
    const dir = layout === 'rtl' ? 'rtl' : 'ltr';
    for (const tag of ['button', 'toggle'] as const) {
        test(`${tag} group, ${layout}: both joins survive hover and selection`, async ({ page }) => {
            const attrs = tag === 'button' ? 'variant="secondary" size="lg"' : 'type="single" value="B"';
            const buttons = await group(page, tag, dir, vertical, attrs);
            if (tag === 'button') await expect(page.locator('#joined pdx-button').nth(1)).toHaveAttribute('variant', 'secondary');
            else await expect(buttons.nth(1)).toHaveAttribute('aria-checked', 'true');
            const edges = await buttons.evaluateAll((items, vertical) => {
                const rects = items.map(b => b.getBoundingClientRect());
                const joins = [0, 1].map(i => {
                    const a = rects[i], b = rects[i + 1];
                    const x = Math.max(a.left, b.left), y = Math.max(a.top, b.top);
                    const w = Math.min(a.right, b.right) - x, h = Math.min(a.bottom, b.bottom) - y;
                    if ((vertical ? h : w) < 0.9) return -1;
                    const hit = document.elementFromPoint(x + w / 2, y + h / 2);
                    return items.findIndex(b => b.contains(hit));
                });
                const first = getComputedStyle(items[0]);
                return { joins, outer: parseFloat(first.borderStartStartRadius), inner: parseFloat(vertical ? first.borderEndStartRadius : first.borderStartEndRadius) };
            }, vertical);
            expect.soft(edges.outer).toBeGreaterThan(0);
            expect.soft(edges.inner).toBe(0);
            expect(edges.joins).toEqual(tag === 'button' ? [1, 2] : [1, 1]);
        });
    }
}

test('RTL toggle group moves focus and selection in the physical arrow direction', async ({ page }) => {
    const buttons = await group(page, 'toggle', 'rtl', false, 'type="single" value="B"');
    await buttons.nth(1).press('ArrowLeft');
    await expect(buttons.nth(2)).toBeFocused();
    await expect(buttons.nth(2)).toHaveAttribute('aria-checked', 'true');
    await buttons.nth(2).press('ArrowRight');
    await expect(buttons.nth(1)).toBeFocused();
    await expect(buttons.nth(1)).toHaveAttribute('aria-checked', 'true');
});
