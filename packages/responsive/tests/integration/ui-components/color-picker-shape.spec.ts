// pdx-color-picker shape="circle" is round: its trigger's radius is half its width (#1622). The
// manifest measures the box (as wide as tall) in every theme; a radius of 50 % is a percentage, which a
// pixel measure reads as 50, so the shape itself is checked here, against the square beside it.
import { test, expect, type Page } from './contracts/fixture';
import { openPage, loadMarkup } from './contracts/measure';

const MARKUP = `
    <pdx-color-picker id="circle" shape="circle" label="Accent" value="#10b981"></pdx-color-picker>
    <pdx-color-picker id="square" label="Accent" value="#10b981"></pdx-color-picker>`;

async function mount(page: Page): Promise<void> {
    // loadMarkup registers the tags; the markup is then put in the page.
    await loadMarkup(page, MARKUP);
    await page.evaluate((markup) => {
        document.getElementById('f')?.remove();
        const f = document.createElement('div');
        f.id = 'f';
        f.innerHTML = markup;
        document.body.appendChild(f);
    }, MARKUP);
    await expect(page.locator('#circle [data-part="root"]')).toHaveCount(1);
}

const corner = (page: Page, id: string) => page.locator(`#${id} > [data-part="root"]`).evaluate((b) => {
    const cs = getComputedStyle(b);
    const r = b.getBoundingClientRect();
    return { radius: cs.borderTopLeftRadius, width: r.width, height: r.height };
});

test.beforeEach(async ({ page }) => { await openPage(page, '/gotchas.html?case=color-picker-shape'); });

test('circle: the radius is half the width, on a box as wide as tall', async ({ page }) => {
    await mount(page);
    const c = await corner(page, 'circle');
    expect(c.radius).toBe('50%');
    expect(Math.abs(c.width - c.height)).toBeLessThanOrEqual(0.5);
});

test('control — the square keeps its small radius', async ({ page }) => {
    await mount(page);
    expect((await corner(page, 'square')).radius).not.toBe('50%');
});
