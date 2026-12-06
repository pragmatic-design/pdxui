// A word pdx-highlight marks reads on its highlight, in every theme and both schemes (#1680).
//
// The mark is the highlighter pen of #1521: a fixed yellow with a fixed dark text. The manifest's
// contrast rule measures each theme in its own scheme; this measures both, as
// rich-text-mark-contrast.spec.ts does for the editor's mark.
import { test, expect } from './contracts/fixture';
import { goToScenario, measureTextContrast } from './contracts/measure';
import { settle } from './contracts/assertions';
import { scenarioPage } from './contracts/generated/manifests';
import { THEMES } from '../../manifests/_themes';

const MARK = 'section:not([hidden]) [data-test="hl"] mark';

for (const theme of THEMES) {
    for (const scheme of ['light', 'dark'] as const) {
        test(`${theme} ${scheme}: a marked word reads at 4.5:1`, async ({ page }) => {
            await goToScenario(page, 'highlight-text', theme, { page: scenarioPage['highlight-text'], scheme });
            await page.locator(MARK).first().waitFor();
            await settle(page);
            const c = await measureTextContrast(page, MARK);
            expect(c, 'the mark is drawn').not.toBeNull();
            expect(c!.ratio, `${c!.text} on ${c!.ground}`).toBeGreaterThanOrEqual(4.5);
        });
    }
}
