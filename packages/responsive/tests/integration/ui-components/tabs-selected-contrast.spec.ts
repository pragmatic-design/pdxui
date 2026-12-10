// A selected tab's label reads on its background in every variant, theme and scheme (#1522).
//
// Neumorphic's pressed look (`.pdx-tab[aria-selected="true"]`, in the later themes layer) replaced
// the background of a selected tab with the inset grey and left the colour the variant had set: a
// pill's white label on light grey, 1.22:1. The variant chooses the shape in every theme (#632,
// #1090), so a theme's selected-tab rule meets all three variants.
import { test, expect } from './contracts/fixture';
import { goToScenario, measureTextContrast } from './contracts/measure';
import { settle } from './contracts/assertions';
import { scenarioPage } from './contracts/generated/manifests';
import { THEMES } from '../../manifests/_themes';

const VARIANTS = ['line', 'card', 'pills', 'segmented'] as const;

for (const theme of THEMES) {
    for (const scheme of ['light', 'dark'] as const) {
        test(`${theme} ${scheme}: the selected tab of each variant reads at 4.5:1`, async ({ page }) => {
            // The colours at rest, not mid-way through the selected tab's transition into them.
            await page.emulateMedia({ reducedMotion: 'reduce' });
            await goToScenario(page, 'tabs-variants-selected', theme, { page: scenarioPage['tabs-variants-selected'], scheme });
            await settle(page);
            for (const variant of VARIANTS) {
                const selector = `section:not([hidden]) [data-test="tabs-${variant}"] .pdx-tab[aria-selected="true"]`;
                const c = await measureTextContrast(page, selector);
                expect(c, `${variant}: a selected tab is drawn`).not.toBeNull();
                expect(c!.ratio, `${variant}: ${c!.text} on ${c!.ground}`).toBeGreaterThanOrEqual(4.5);
            }
        });
    }
}
