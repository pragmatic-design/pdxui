// pdx-textarea is as tall as `rows` and `min-rows` say, in every theme (#1505).
//
// Measured on the showcase before: `rows="3"` and `rows="5"` were both 72px (2.2 rows), and
// `min-rows` 1, 2 and 3 were all three rows. The single-line control's fixed height reached the
// textarea and a 4.5em min-height lifted it, and auto-resize measured an empty textarea at its
// default three rows. Here the content height — the box less its padding and border — is n line
// heights, and a textarea that grows stops at its max-rows and scrolls.
import { test, expect } from './contracts/fixture';
import { goToScenario } from './contracts/measure';
import { settle } from './contracts/assertions';
import { scenarioPage } from './contracts/generated/manifests';
import { THEMES } from '../../manifests/_themes';

const field = (name: string) => `section:not([hidden]) [data-test="${name}"] textarea`;

/** The textarea's content height and its line height, in px. */
async function rowsOf(page: import('@playwright/test').Page, name: string): Promise<{ content: number; line: number }> {
    return page.locator(field(name)).first().evaluate((ta) => {
        const cs = getComputedStyle(ta);
        const px = (v: string) => parseFloat(v) || 0;
        const content = ta.getBoundingClientRect().height
            - px(cs.paddingTop) - px(cs.paddingBottom) - px(cs.borderTopWidth) - px(cs.borderBottomWidth);
        return { content, line: px(cs.lineHeight) };
    });
}

for (const theme of THEMES) {
    test(`${theme}: rows and min-rows set the height, n line heights`, async ({ page }) => {
        await goToScenario(page, 'textarea-rows', theme, { page: scenarioPage['textarea-rows'] });
        await settle(page);
        for (const [name, n] of [['rows-2', 2], ['rows-3', 3], ['rows-5', 5], ['min-1', 1], ['min-2', 2]] as const) {
            const { content, line } = await rowsOf(page, name);
            expect(line, `${name}: a line height is read`).toBeGreaterThan(0);
            expect(Math.abs(content - n * line), `${name}: ${content}px of content for ${n} lines of ${line}px`).toBeLessThanOrEqual(1);
        }
    });
}

test('a textarea that grows stops at max-rows and scrolls', async ({ page }) => {
    await goToScenario(page, 'textarea-rows', 'neutral', { page: scenarioPage['textarea-rows'] });
    await settle(page);
    const grow = page.locator(field('grow')).first();
    await grow.click();
    await page.keyboard.type(Array.from({ length: 10 }, (_, i) => `line ${i + 1}`).join('\n'));
    await settle(page);
    const { content, line } = await rowsOf(page, 'grow');
    expect(Math.abs(content - 4 * line), `${content}px of content for 4 lines of ${line}px`).toBeLessThanOrEqual(1);
    expect(await grow.evaluate((ta) => getComputedStyle(ta).overflowY)).toBe('auto');
});
