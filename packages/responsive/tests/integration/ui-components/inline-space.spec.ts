import { test, expect } from './contracts/fixture';
import { openPage, loadMarkup } from './contracts/measure';

test.beforeEach(async ({ page }) => {
    await openPage(page, '/gotchas.html?case=inline-space');
});

test('a progress label keeps room for its text and leaves a visible track', async ({ page }) => {
    const markup = '<pdx-progress value="3" max="5" show-label label="3 of 5 steps"></pdx-progress>';
    await loadMarkup(page, markup);
    await page.evaluate(m => document.body.insertAdjacentHTML('afterbegin', `<div id="probe" style="width:220px">${m}</div>`), markup);
    const label = page.locator('#probe [data-part="label"]');
    await expect(label).toHaveText('3 of 5 steps');
    for (const dir of ['ltr', 'rtl']) {
        await page.locator('#probe pdx-progress').evaluate((el, d) => {
            el.setAttribute('label', d === 'rtl' ? 'A_very_long_translated_progress_description' : '3 of 5 steps');
        }, dir);
        if (dir === 'rtl') await expect(label).toHaveText('A_very_long_translated_progress_description');
        await page.locator('#probe').evaluate((e, d) => { e.setAttribute('dir', d); }, dir);
        expect(await label.evaluate(e => e.scrollWidth - e.clientWidth)).toBeLessThanOrEqual(1);
        expect(await page.locator('#probe [data-part="root"]').evaluate(e => e.clientWidth)).toBeGreaterThan(0);
    }
});

for (const direction of ['row', 'row-reverse']) {
    test(`an RTL avatar group overlaps inward in the ${direction} layout`, async ({ page }) => {
        const markup = `<pdx-avatar-group direction="${direction}" overlap="-8"></pdx-avatar-group>`;
        await loadMarkup(page, markup);
        await page.evaluate(m => {
            document.body.insertAdjacentHTML('afterbegin', `<div id="probe" dir="rtl">${m}</div>`);
            const group = document.querySelector('#probe pdx-avatar-group')!;
            Object.assign(group, { items: [{ name: 'Jane' }, { name: 'Joe' }] });
        }, markup);
        const items = page.locator('#probe .pdx-avatar-group-item');
        await expect(items).toHaveCount(2);
        const overlap = await items.evaluateAll(els => {
            const [a, b] = els.map(el => el.getBoundingClientRect());
            return Math.min(a.right, b.right) - Math.max(a.left, b.left);
        });
        expect(overlap).toBeCloseTo(8, 0);
    });
}
