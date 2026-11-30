// A highlighted word in pdx-rich-text reads on its highlight, in every theme and both schemes (#1521).
//
// `.pdx-rt-content mark` set a fixed light yellow and no text colour: in dark the mark took the page's
// light text, 1.14:1. The manifest's contrast rule measures each theme in its own scheme; this
// measures both.
import { test, expect } from './contracts/fixture';
import { goToScenario, measureTextContrast } from './contracts/measure';
import { settle } from './contracts/assertions';
import { scenarioPage } from './contracts/generated/manifests';
import { THEMES } from '../../manifests/_themes';

const MARK = 'section:not([hidden]) [data-test="rt-mark"] .pdx-rt-content mark';

for (const theme of THEMES) {
    for (const scheme of ['light', 'dark'] as const) {
        test(`${theme} ${scheme}: a highlighted word reads at 4.5:1`, async ({ page }) => {
            await goToScenario(page, 'rich-text-highlight', theme, { page: scenarioPage['rich-text-highlight'], scheme });
            await page.locator(MARK).first().waitFor();
            await settle(page);
            const c = await measureTextContrast(page, MARK);
            expect(c, 'the mark is drawn').not.toBeNull();
            expect(c!.ratio, `${c!.text} on ${c!.ground}`).toBeGreaterThanOrEqual(4.5);
        });
    }
}
