import { test, expect } from './contracts/fixture';
import { openPage, loadMarkup } from './contracts/measure';

for (const dir of ['ltr', 'rtl']) {
    test(dir + ' text editing leaves the value and its neighbour in place', async ({ page }) => {
        await openPage(page, '/gotchas.html?case=inline-edit');
        const markup = '<pdx-inline-edit value="Ada Lovelace"></pdx-inline-edit><span>Next</span>';
        await loadMarkup(page, markup);
        await page.evaluate(({ markup, dir }) => {
            const f = document.createElement('div');
            f.id = 'line';
            f.dir = dir;
            f.style.cssText = 'display:flex;align-items:center;flex-wrap:wrap;width:160px';
            f.innerHTML = markup;
            document.body.prepend(f);
        }, { markup, dir });
        const display = page.locator('#line [data-part=display]');
        const geometry = () => page.locator('#line > *').evaluateAll(nodes => nodes.map(n => n.getBoundingClientRect().toJSON()));
        await expect(display).toBeVisible();
        const before = await geometry();
        await display.click();
        const input = page.locator('#line input');
        await expect(input).toBeFocused();
        await input.fill('Much longer than the original value');
        expect(await geometry()).toEqual(before);
        await page.locator('#line').evaluate(el => { el.style.width = '80px'; });
        expect(await input.evaluate(el => el.getBoundingClientRect().width)).toBeLessThanOrEqual(80);
        await input.press('Escape');
        await expect(display).toBeFocused();
        await expect(display).toContainText('Ada Lovelace');
    });
}

for (const [type, value] of [['number', '42'], ['currency', '1234.5'], ['date', '2026-03-19'], ['datetime', '2026-03-19T13:15']]) {
    test(type + ' preserves its row while the field is open', async ({ page }) => {
        await openPage(page, '/gotchas.html?case=inline-edit');
        const markup = `<pdx-inline-edit type="${type}" value="${value}" currency="EUR"></pdx-inline-edit><span>Next</span>`;
        await loadMarkup(page, markup);
        await page.evaluate(html => {
            const row = document.createElement('div');
            row.id = 'typed-row';
            row.style.cssText = 'display:flex;align-items:center;width:320px;gap:12px';
            row.innerHTML = html;
            document.body.prepend(row);
        }, markup);
        const row = page.locator('#typed-row');
        const display = row.locator('[data-part=display]');
        const bounds = () => row.locator(':scope > *').evaluateAll(nodes => nodes.map(n => n.getBoundingClientRect().toJSON()));
        await expect(display).toBeVisible();
        const before = await bounds();
        await display.click();
        const input = row.locator('input').first();
        await expect(input).toBeFocused();
        expect(await bounds()).toEqual(before);
        expect(await input.evaluate(el => el.getBoundingClientRect().right <= el.closest('pdx-inline-edit')!.getBoundingClientRect().right + 1)).toBe(true);
        await input.press('Escape');
        await expect(display).toBeFocused();
    });
}
