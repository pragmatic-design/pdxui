// Figures that are compared line up: tabular, at the end (#1918).
//
// The number input centred its value with an inline style, even in a wide field; nowhere did a
// figure use tabular digits, so a column of amounts did not line up digit under digit. Measured as
// the computed style of the element that draws the figure, in the browser.
import { test, expect } from './contracts/fixture';
import { openPage, loadMarkup } from './contracts/measure';

interface Figure { align: string; numeric: string; dir: string }

/** Insert `markup` in a fresh fixture, its tags registered first. */
async function mount(page: import('@playwright/test').Page, markup: string): Promise<void> {
    await loadMarkup(page, markup);
    await page.evaluate((m) => {
        document.getElementById('f')?.remove();
        const f = document.createElement('div');
        f.id = 'f';
        f.style.width = '480px';
        f.innerHTML = m;
        document.body.appendChild(f);
    }, markup);
}

function figure(page: import('@playwright/test').Page, selector: string): Promise<Figure> {
    return page.locator(selector).first().evaluate((el) => {
        const s = getComputedStyle(el);
        return { align: s.textAlign, numeric: s.fontVariantNumeric, dir: s.direction };
    });
}

/** `end` or `right` in a left-to-right page: the figure sits at the end. */
const atEnd = (f: Figure): boolean => f.align === 'right' || (f.align === 'end' && f.dir === 'ltr');

test.beforeEach(async ({ page }) => { await openPage(page, '/gotchas.html?case=number-alignment'); });

test.describe('pdx-number-input', () => {
    for (const controls of ['none', 'right'] as const) {
        test(`controls="${controls}": the value at the end, in tabular figures`, async ({ page }) => {
            await mount(page, `<pdx-number-input value="1234.5" controls="${controls}" aria-label="Amount"></pdx-number-input>`);
            const f = await figure(page, '#f pdx-number-input input');
            expect(atEnd(f), `text-align ${f.align}`).toBe(true);
            expect(f.numeric).toContain('tabular-nums');
        });
    }

    test('controls="both": centred between − and +, in tabular figures', async ({ page }) => {
        await mount(page, '<pdx-number-input value="1234.5" controls="both" aria-label="Amount"></pdx-number-input>');
        const f = await figure(page, '#f pdx-number-input input');
        expect(f.align).toBe('center');
        expect(f.numeric).toContain('tabular-nums');
    });

    test('the alignment is the stylesheet\'s: no inline text-align on the field', async ({ page }) => {
        await mount(page, '<pdx-number-input value="7" controls="both" aria-label="Amount"></pdx-number-input>');
        expect(await page.locator('#f pdx-number-input input').evaluate((el) => (el as HTMLElement).style.textAlign)).toBe('');
    });

    for (const controls of ['none', 'both']) {
        test(`controls="${controls}": the sign follows the value as the container resizes and changes direction`, async ({ page }) => {
            await mount(page, `<pdx-number-input value="-75.5" precision="2" allow-negative controls="${controls}" aria-label="Balance"></pdx-number-input>`);
            const sign = page.locator('#f pdx-number-input [data-part="sign"]');
            await expect(sign).toBeVisible();
            for (const [width, dir] of [[480, 'ltr'], [230, 'ltr'], [230, 'rtl'], [480, 'rtl']] as const) {
                const gap = await sign.evaluate(async (btn, { width, dir }) => {
                    const frame = document.getElementById('f')!;
                    frame.style.width = width + 'px';
                    frame.dir = dir;
                    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
                    const input = frame.querySelector('input')!;
                    const s = getComputedStyle(input);
                    const c = document.createElement('canvas').getContext('2d')!;
                    c.font = s.font;
                    const text = c.measureText(input.value).width;
                    const box = input.getBoundingClientRect();
                    const offset = s.textAlign === 'center' ? (box.width + text) / 2 : parseFloat(s.paddingInlineEnd) + text;
                    const edge = btn.getBoundingClientRect();
                    return dir === 'rtl' ? edge.left - (box.left + offset) : box.right - offset - edge.right;
                }, { width, dir });
                expect.soft(gap, `${width} ${dir}`).toBeGreaterThanOrEqual(0);
                expect.soft(gap, `${width} ${dir}`).toBeLessThan(8);
            }
        });
    }

    test('with allow-negative the sign sits just before an end-aligned value', async ({ page }) => {
        await mount(page, '<pdx-number-input value="-75.5" precision="2" allow-negative aria-label="Balance"></pdx-number-input>');
        const sign = page.locator('#f pdx-number-input [data-part="sign"]');
        await expect(sign).toBeVisible();
        // From the sign's end to where the value's text starts. positionSign runs a frame after mount.
        const gap = () => page.evaluate(() => {
            const input = document.querySelector<HTMLInputElement>('#f pdx-number-input input')!;
            const btn = document.querySelector<HTMLElement>('#f pdx-number-input [data-part="sign"]')!;
            const c = document.createElement('canvas').getContext('2d')!;
            const s = getComputedStyle(input);
            c.font = s.font;
            const textStart = input.getBoundingClientRect().right - parseFloat(s.paddingRight) - c.measureText(input.value).width;
            return Math.round(textStart - btn.getBoundingClientRect().right);
        });
        await expect.poll(gap, 'the sign does not cover the value').toBeGreaterThanOrEqual(0);
        expect(await gap(), 'the sign is a few pixels before the value, not across the field').toBeLessThan(8);
    });
});

test('pdx-data-grid: a number and a currency column at the end, in tabular figures; a text column neither', async ({ page }) => {
    const columns = JSON.stringify([
        { field: 'name', header: 'Name', width: 140 },
        { field: 'salary', header: 'Salary', type: 'currency', currency: 'EUR', width: 140 },
        { field: 'n', header: 'Count', type: 'number', width: 100 },
    ]);
    const data = JSON.stringify([
        { id: 1, name: 'Alice', salary: 95000, n: 1111 },
        { id: 2, name: 'Carol', salary: 105000, n: 8 },
    ]);
    await mount(page, `<pdx-data-grid label="Employees" columns='${columns}' data='${data}'></pdx-data-grid>`);
    await expect(page.locator('#f .pdx-dg-body [data-field="n"]').first()).toBeVisible();
    for (const field of ['salary', 'n']) {
        const f = await figure(page, `#f .pdx-dg-body [data-field="${field}"]`);
        expect(atEnd(f), `${field}: text-align ${f.align}`).toBe(true);
        expect(f.numeric, field).toContain('tabular-nums');
    }
    const text = await figure(page, '#f .pdx-dg-body [data-field="name"]');
    expect(text.numeric).not.toContain('tabular-nums');
});

test('pdx-statistic: the figure at the end, in tabular figures', async ({ page }) => {
    await mount(page, '<pdx-statistic title="Revenue" value="128450"></pdx-statistic>');
    await expect(page.locator('#f .pdx-statistic-value')).toBeVisible();
    const f = await figure(page, '#f .pdx-statistic-value');
    expect(f.numeric).toContain('tabular-nums');
    // The value's box at the end of the statistic: a flex column aligns its rows, not their text.
    const offset = await page.evaluate(() => {
        const host = document.querySelector('#f pdx-statistic')!.getBoundingClientRect();
        const value = document.querySelector('#f .pdx-statistic-value')!.getBoundingClientRect();
        return host.right - value.right;
    });
    expect(Math.abs(offset)).toBeLessThan(1);
});

test('pdx-description-list: a numeric value at the end, in tabular figures; a text value neither', async ({ page }) => {
    await mount(page, '<pdx-description-list></pdx-description-list>');
    await page.evaluate(() => {
        const dl = document.querySelector('#f pdx-description-list') as HTMLElement & { items: unknown };
        dl.items = [{ label: 'Customer', value: 'Acme' }, { label: 'Total', value: '€ 1,234.50', numeric: true }];
    });
    await expect(page.locator('#f .pdx-dl-value')).toHaveCount(2);
    const n = await figure(page, '#f .pdx-dl-value >> nth=1');
    expect(atEnd(n), `text-align ${n.align}`).toBe(true);
    expect(n.numeric).toContain('tabular-nums');
    const t = await figure(page, '#f .pdx-dl-value >> nth=0');
    expect(t.numeric).not.toContain('tabular-nums');
});
