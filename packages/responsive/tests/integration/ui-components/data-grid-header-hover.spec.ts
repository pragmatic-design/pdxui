// Hovering a filterable header of pdx-data-grid shows its filter funnel and moves nothing else (#1607).
//
// The funnel took no room at rest and 18px once shown, so the sort button shrank on hover: the caret
// slid 22px, and in a right-aligned column the label slid with it. The funnel now has a permanent slot. Measured
// per theme, since the header's padding and the caret are the theme's: the label's and the caret's
// boxes before and during hover, the funnel kept off the caret, and the 100px column's label whole.
import { test, expect } from './contracts/fixture';
import { goToScenario, loadMarkup, openPage } from './contracts/measure';
import { settle } from './contracts/assertions';
import { scenarioPage } from './contracts/generated/manifests';
import { THEMES } from '../../manifests/_themes';

type Box = { x: number; y: number; width: number; height: number };

const header = (field: string) => `section:not([hidden]) [data-test="dg"] [role="columnheader"][data-field="${field}"]`;

for (const theme of THEMES) {
    test(`${theme}: hovering a header moves neither its label nor its caret`, async ({ page }) => {
        await goToScenario(page, 'data-grid-header-align', theme, { page: scenarioPage['data-grid-header-align'] });
        for (const field of ['customer', 'amount']) {
            const th = page.locator(header(field));
            await th.waitFor();
            const label = th.locator('.pdx-dg-th-label');
            const caret = th.locator('.pdx-dg-sort');
            const funnel = th.locator('.pdx-dg-filter-icon');
            await page.mouse.move(0, 0);
            await settle(page);
            const before = { label: (await label.boundingBox()) as Box, caret: (await caret.boundingBox()) as Box };
            await th.hover();
            await settle(page);
            const during = { label: (await label.boundingBox()) as Box, caret: (await caret.boundingBox()) as Box };
            for (const part of ['label', 'caret'] as const) {
                for (const k of ['x', 'width'] as const) {
                    expect(Math.abs(during[part][k] - before[part][k]),
                        `${field}: the ${part}'s ${k} moved on hover (${before[part][k]} → ${during[part][k]})`).toBeLessThanOrEqual(0.5);
                }
            }
            // Shown, and not over the caret: the funnel must not hide the sort it sits beside. Its
            // opacity is transitioned (0.15s), so it is polled: read once right after the hover it
            // could still be 0, and was once in CI (editorial, on #1636).
            await expect.poll(() => funnel.evaluate((el) => Number(getComputedStyle(el).opacity)),
                { message: `${field}: the funnel shows on hover` }).toBeGreaterThan(0);
            const f = (await funnel.boundingBox()) as Box;
            const c = during.caret;
            const overlap = Math.max(0, Math.min(f.x + f.width, c.x + c.width) - Math.max(f.x, c.x));
            expect(overlap, `${field}: the funnel covers ${overlap}px of the caret`).toBe(0);
        }
    });

    test(`${theme}: a 100px column shows its whole label with the pointer away`, async ({ page }) => {
        await goToScenario(page, 'data-grid-narrow-column', theme, { page: scenarioPage['data-grid-narrow-column'] });
        const label = page.locator(`${header('code')} .pdx-dg-th-label`);
        await label.waitFor();
        await page.mouse.move(0, 0);
        await settle(page);
        const m = await label.evaluate((el) => ({ scroll: el.scrollWidth, client: el.clientWidth, text: el.textContent }));
        expect(m.scroll, `"${m.text}" is cut: ${m.scroll}px of text in ${m.client}px`).toBeLessThanOrEqual(m.client);
    });
}

for (const dir of ['ltr', 'rtl']) {
    test(dir + ' filter targets leave the whole Paid label and long automatic headers clear, including after a shrink', async ({ page }) => {
        await openPage(page, '/gotchas.html?case=grid-filter-space');
        const columns = [
            { field: 'paid', type: 'boolean', header: 'Paid', frozen: dir === 'ltr' ? 'left' : 'right' },
            { field: 'ref', header: 'Invoice reference' },
            { field: 'amount', type: 'currency', currency: 'EUR', header: 'Outstanding balance' },
            { field: 'status', header: 'Payment status', sortable: false },
            { field: 'note', header: 'Additional instructions' },
        ];
        const html = `<div id="invoice" dir="${dir}" style="width: 1100px"><pdx-data-grid label="Invoices"
            columns='${JSON.stringify(columns)}' data='[{"id":1,"paid":true,"ref":"A","amount":42,"status":"Open","note":"OK"}]'></pdx-data-grid></div>`;
        await loadMarkup(page, html);
        await page.evaluate(markup => document.body.insertAdjacentHTML('beforeend', markup), html);
        const headers = page.locator('#invoice .pdx-dg-th[data-field]');
        await expect(headers).toHaveCount(columns.length);
        await settle(page);
        const paid = headers.first();
        const measure = () => headers.evaluateAll(cells => cells.map(th => {
            const label = th.querySelector<HTMLElement>('.pdx-dg-th-label')!;
            const range = document.createRange();
            range.selectNodeContents(label);
            const text = range.getBoundingClientRect();
            const icon = th.querySelector('.pdx-dg-filter-icon')!.getBoundingClientRect();
            const body = document.querySelector('#invoice [role=gridcell][data-field="' + th.getAttribute('data-field') + '"]')!;
            return {
                name: label.textContent,
                width: th.getBoundingClientRect().width,
                cut: label.scrollWidth - label.clientWidth,
                gap: Math.max(icon.left - text.right, text.left - icon.right),
                delta: Math.abs(body.getBoundingClientRect().width - th.getBoundingClientRect().width),
            };
        }));
        const before = await measure();
        await paid.hover();
        await settle(page);
        const after = await measure();
        expect(after).toEqual(before);
        expect(after[0].gap, 'Paid and its funnel').toBeGreaterThanOrEqual(2);
        await page.locator('#invoice').evaluate(el => { el.style.width = '410px'; });
        await settle(page);
        for (const cell of await measure()) {
            expect(cell.cut, cell.name).toBeLessThanOrEqual(0);
            expect(cell.gap, cell.name).toBeGreaterThanOrEqual(2);
            expect(cell.delta, cell.name).toBeLessThanOrEqual(1);
        }
        const scroller = page.locator('#invoice .pdx-dg-scroll');
        const start = (await paid.boundingBox())!.x;
        const distance = await scroller.evaluate((el, sign) => {
            el.scrollLeft = sign * el.scrollWidth;
            return Math.abs(el.scrollLeft);
        }, dir === 'rtl' ? -1 : 1);
        expect(distance).toBeGreaterThan(0);
        expect((await paid.boundingBox())!.x).toBeCloseTo(start, 0);
        await paid.locator('.pdx-dg-filter-icon').focus();
        expect((await measure())[0].gap).toBeGreaterThanOrEqual(2);
    });
}
