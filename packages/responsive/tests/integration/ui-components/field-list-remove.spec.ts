// A pdx-field-list row's remove button turns danger only under the pointer, in every theme (#1518).
//
// It was a filled danger button, the loudest thing down a column of rows. The manifest holds it at
// rest (no fill, the muted ink, a 24px target) and that hover changes it; a state rule has no
// `colorVar`, so this reads the exact colour on hover: the theme's danger ink, on its danger tint.
import { test, expect } from './contracts/fixture';
import { goToScenario, measureColorVar } from './contracts/measure';
import { settle } from './contracts/assertions';
import { scenarioPage } from './contracts/generated/manifests';
import { THEMES } from '../../manifests/_themes';

const REMOVE = 'section:not([hidden]) [data-test="rows-list"] .pdx-field-list-row .pdx-field-list-remove';

for (const theme of THEMES) {
    test(`${theme}: the remove button is the danger ink on the danger tint under the pointer`, async ({ page }) => {
        await goToScenario(page, 'field-list-rows', theme, { page: scenarioPage['field-list-rows'] });
        await settle(page);
        await page.locator(REMOVE).first().hover();
        await settle(page);

        const ink = await measureColorVar(page, REMOVE, '--pdx-color-danger-ink');
        expect(ink, 'the remove button is drawn').not.toBeNull();
        expect(ink!.color, 'its colour on hover is the danger ink').toBe(ink!.expected);

        const tint = await page.locator(REMOVE).first().evaluate((el) => {
            const probe = document.createElement('span');
            probe.style.backgroundColor = 'var(--pdx-color-danger-soft)';
            el.parentElement!.appendChild(probe);
            const expected = getComputedStyle(probe).backgroundColor;
            probe.remove();
            return { bg: getComputedStyle(el).backgroundColor, expected };
        });
        expect(tint.bg, 'its background on hover is the danger tint').toBe(tint.expected);
    });
}
