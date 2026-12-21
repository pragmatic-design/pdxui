// pdx-rich-text's tables in a browser (#1862): what happy-dom cannot show — a drag or Shift+click across
// cells selects them, the selection is announced and passes axe, a column handle drags a column wider
// and the width comes back with the value, a merged cell spans its columns, and the keyboard moves
// between cells and out of the table.
import AxeBuilder from '@axe-core/playwright';
import { test, expect, type Page } from './contracts/fixture';
import { openPage, loadMarkup } from './contracts/measure';

/** Put `html` in a fresh <div id="f"> and wait for its components to render. */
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

type Json = Record<string, unknown>;

/** A 3 × 3 table, its first row a header row, cells named by their place: «r1c2». */
function tableValue(extra: Json = {}): Json {
    const para = (text: string) => ({ type: 'paragraph', content: [{ type: 'text', text }] });
    const rows = [0, 1, 2].map((r) => ({
        type: 'tableRow',
        content: [0, 1, 2].map((c) => ({ type: 'tableCell', attrs: { header: r === 0, colspan: 1, rowspan: 1 }, content: [para(`r${r}c${c}`)] })),
    }));
    return { type: 'doc', content: [{ type: 'table', attrs: extra, content: rows }, para('after')] };
}

async function editor(page: Page, value: Json = tableValue(), toolbar = 'table highlightColor'): Promise<void> {
    await mount(page, `<div style="width: 600px"><pdx-rich-text label="Plans" toolbar="${toolbar}"></pdx-rich-text></div>`);
    await page.locator('#f pdx-rich-text').evaluate((h, v) => { (h as unknown as { value: unknown }).value = v; }, value);
    await expect(page.locator('#f [role="grid"] [role="row"]')).toHaveCount(3);
}

const cell = (page: Page, text: string) => page.locator('#f .pdx-rt-table-cell').filter({ hasText: new RegExp(`^${text}$`) });
const selected = (page: Page) => page.locator('#f .pdx-rt-table-cell[aria-selected="true"]');
const valueOf = (page: Page) => page.locator('#f pdx-rich-text').evaluate((h) => (h as unknown as { value: Json }).value);

test.beforeEach(async ({ page }) => { await openPage(page, '/gotchas.html?case=rich-text-beta-contract'); });

test('a drag from one cell to another selects the rectangle, announced and passing axe', async ({ page }) => {
    await editor(page);
    const from = await cell(page, 'r1c0').boundingBox();
    const to = await cell(page, 'r2c1').boundingBox();
    await page.mouse.move(from!.x + 6, from!.y + from!.height / 2);
    await page.mouse.down();
    await page.mouse.move(to!.x + to!.width / 2, to!.y + to!.height / 2, { steps: 6 });
    await page.mouse.up();
    await expect(selected(page)).toHaveCount(4);
    await expect(page.locator('#f .pdx-rt-table-cell[aria-selected="false"]')).toHaveCount(5);
    await expect(page.locator('#f [role="grid"]')).toHaveAttribute('aria-multiselectable', 'true');
    // The tint is drawn over the selected cells.
    expect(await cell(page, 'r2c1').evaluate((el) => getComputedStyle(el, '::after').content)).not.toBe('none');
    const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
        .include('#f').disableRules(['color-contrast']).analyze();
    expect(results.violations.map((v) => `${v.id} (${v.nodes.length})`)).toEqual([]);
});

test('Shift+click and Shift+arrows extend the selection to cells', async ({ page }) => {
    await editor(page);
    await cell(page, 'r1c1').click();
    await cell(page, 'r2c2').click({ modifiers: ['Shift'] });
    await expect(selected(page)).toHaveCount(4);

    await cell(page, 'r1c0').click();
    await page.keyboard.press('End');
    await page.keyboard.press('Shift+ArrowRight');
    await expect(selected(page)).toHaveCount(2);
    // Once cells are selected, Shift and an arrow move by whole cells: r1c0…r2c1.
    await page.keyboard.press('Shift+ArrowDown');
    await expect(selected(page)).toHaveCount(4);
    await expect(cell(page, 'r2c1')).toHaveAttribute('aria-selected', 'true');
});

test('Merge cells joins a selected rectangle into one cell spanning its columns', async ({ page }) => {
    await editor(page);
    await cell(page, 'r1c0').click();
    await cell(page, 'r1c1').click({ modifiers: ['Shift'] });
    await page.locator('#f .pdx-rt-toolbar-btn[data-panel="table"]').click();
    await page.getByRole('menuitem', { name: 'Merge cells' }).click();
    const merged = page.locator('#f .pdx-rt-table-cell').filter({ hasText: 'r1c0' });
    await expect(merged).toHaveText('r1c0r1c1');
    const m = (await merged.boundingBox())!;
    const below0 = (await cell(page, 'r2c0').boundingBox())!;
    const below1 = (await cell(page, 'r2c1').boundingBox())!;
    expect(Math.abs(m.x - below0.x)).toBeLessThanOrEqual(1);
    expect(Math.abs(m.x + m.width - (below1.x + below1.width))).toBeLessThanOrEqual(1);
    // In the value: one cell of two columns.
    const json = await valueOf(page) as { content: { content: { content: { attrs: { colspan: number } }[] }[] }[] };
    expect(json.content[0].content[1].content.map((c) => c.attrs.colspan)).toEqual([2, 1]);
});

test('a column handle drags the column wider; the width is in the value, comes back with it, and undoes at once', async ({ page }) => {
    await editor(page);
    const first = () => cell(page, 'r1c0').evaluate((el) => el.getBoundingClientRect().width);
    const before = await first();
    const box = (await cell(page, 'r1c0').boundingBox())!;
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    const handle = page.locator('#f .pdx-rt-col-handle').first();
    await expect(handle).toBeVisible();
    const h = (await handle.boundingBox())!;
    expect(h.width, 'the handle is a 24px target').toBeGreaterThanOrEqual(24);
    await page.mouse.move(h.x + h.width / 2, h.y + 10);
    await page.mouse.down();
    await page.mouse.move(h.x + h.width / 2 + 80, h.y + 10, { steps: 8 });
    await page.mouse.up();
    await expect.poll(first).toBeGreaterThan(before + 60);

    const json = await valueOf(page) as { content: { attrs: { colWidths?: number[] } }[] };
    const widths = json.content[0].attrs.colWidths!;
    expect(widths).toHaveLength(3);
    expect(widths[0]).toBeGreaterThan(widths[1]);
    // Set the value again: the widths come back from it.
    await page.locator('#f pdx-rich-text').evaluate((el, v) => { (el as unknown as { value: unknown }).value = v; }, tableValue({ colWidths: widths }));
    await expect.poll(first).toBeGreaterThan(before + 60);

    // A fresh editor with the dragged value, then one undo: the columns are equal again.
    await page.locator('#f pdx-rich-text').evaluate((el, v) => { (el as unknown as { value: unknown }).value = v; }, tableValue());
    await cell(page, 'r1c0').click();
    const b2 = (await cell(page, 'r1c0').boundingBox())!;
    await page.mouse.move(b2.x + b2.width / 2, b2.y + b2.height / 2);
    const h2 = (await page.locator('#f .pdx-rt-col-handle').first().boundingBox())!;
    await page.mouse.move(h2.x + h2.width / 2, h2.y + 10);
    await page.mouse.down();
    await page.mouse.move(h2.x + h2.width / 2 + 80, h2.y + 10, { steps: 8 });
    await page.mouse.up();
    await expect.poll(first).toBeGreaterThan(before + 60);
    await cell(page, 'r1c1').click();
    await page.keyboard.press('ControlOrMeta+z');
    await expect.poll(first).toBeLessThan(before + 2);
});

test('Tab moves through the cells and adds a row at the end; ArrowDown leaves the table into the paragraph after', async ({ page }) => {
    await editor(page);
    await cell(page, 'r2c1').click();
    await page.keyboard.press('Tab');
    await page.keyboard.type('X');
    await expect(cell(page, 'Xr2c2').or(cell(page, 'r2c2X'))).toHaveCount(1);
    await page.keyboard.press('Tab');
    await expect(page.locator('#f [role="grid"] [role="row"]')).toHaveCount(4);
    await page.keyboard.type('new');
    await expect(page.locator('#f [role="row"]').nth(3).locator('.pdx-rt-table-cell').first()).toHaveText('new');
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('Home');
    await page.keyboard.type('Z');
    await expect(page.locator('#f .pdx-rt-content > p').last()).toHaveText('Zafter');
});
