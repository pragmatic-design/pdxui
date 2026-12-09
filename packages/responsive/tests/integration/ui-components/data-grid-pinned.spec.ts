// Rows pinned to the top and bottom of pdx-data-grid stay where they are while the body scrolls
// (#1707). Measured per theme, since the header's height (which the top section sticks under) and
// the rows' are the theme's: the pinned rows' boxes before and after scrolling the grid by 500px,
// the body moved meanwhile, the top row clear of the header, the bottom row inside the scroll area.
import { test, expect } from './contracts/fixture';
import { goToScenario } from './contracts/measure';
import { settle } from './contracts/assertions';
import { scenarioPage } from './contracts/generated/manifests';
import { THEMES } from '../../manifests/_themes';

type Box = { x: number; y: number; width: number; height: number };

const DG = 'section:not([hidden]) [data-test="dg"]';

for (const theme of THEMES) {
    test(`${theme}: pinned rows keep their place while the body scrolls 500px`, async ({ page }) => {
        await goToScenario(page, 'data-grid-pinned', theme, { page: scenarioPage['data-grid-pinned'] });
        const scroll = page.locator(`${DG} .pdx-dg-scroll`);
        const top = page.locator(`${DG} .pdx-dg-pinned-top > [role="row"]`);
        const bottom = page.locator(`${DG} .pdx-dg-pinned-bottom > [role="row"]`);
        const header = page.locator(`${DG} .pdx-dg-header`);
        const firstRow = page.locator(`${DG} .pdx-dg-body [data-row-id="1"]`);
        await bottom.waitFor();
        await settle(page);

        const before = {
            top: (await top.boundingBox()) as Box,
            bottom: (await bottom.boundingBox()) as Box,
            first: (await firstRow.boundingBox()) as Box,
        };
        const scrolled = await scroll.evaluate((el) => { el.scrollTop += 500; return el.scrollTop; });
        expect(scrolled, 'the grid did not scroll: the scenario has too few rows').toBeGreaterThan(400);
        await settle(page);
        const after = {
            top: (await top.boundingBox()) as Box,
            bottom: (await bottom.boundingBox()) as Box,
            first: (await firstRow.boundingBox()) as Box,
        };

        expect(before.first.y - after.first.y, 'the body did not move').toBeGreaterThan(400);
        for (const part of ['top', 'bottom'] as const) {
            for (const k of ['x', 'y', 'width', 'height'] as const) {
                expect(Math.abs(after[part][k] - before[part][k]),
                    `the pinned ${part} row's ${k} moved (${before[part][k]} → ${after[part][k]})`).toBeLessThanOrEqual(0.5);
            }
        }

        const h = (await header.boundingBox()) as Box;
        const s = (await scroll.boundingBox()) as Box;
        expect(after.top.y, 'the pinned top row sits under the header, not behind it')
            .toBeGreaterThanOrEqual(h.y + h.height - 0.5);
        expect(after.bottom.y + after.bottom.height, 'the pinned bottom row is inside the scroll area')
            .toBeLessThanOrEqual(s.y + s.height + 0.5);
        // What the pinned top row covers is the body scrolled under it, not a row drawn over it: the
        // row now under it is hidden by it, so its background is opaque.
        const bg = await top.evaluate((el) => getComputedStyle(el.parentElement!).backgroundColor);
        expect(bg, 'the pinned section is transparent: the body shows through it').not.toMatch(/rgba\(.*,\s*0\)|transparent/);
    });
}
