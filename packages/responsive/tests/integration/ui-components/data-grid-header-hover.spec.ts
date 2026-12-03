// Hovering a filterable header of pdx-data-grid shows its filter funnel and moves nothing else (#1607).
//
// The funnel took no room at rest and 18px once shown, so the sort button shrank on hover: the caret
// slid 22px, and in a right-aligned column the label slid with it. It now overlays the cell. Measured
// per theme, since the header's padding and the caret are the theme's: the label's and the caret's
// boxes before and during hover, the funnel kept off the caret, and the 100px column's label whole.
import { test, expect } from './contracts/fixture';
import { goToScenario } from './contracts/measure';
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
