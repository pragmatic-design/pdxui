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

for (const dir of ['ltr', 'rtl']) {
    test(`${dir}: an auto textarea reflows after a container resize without new input`, async ({ page }) => {
        await goToScenario(page, 'textarea-rows', 'neutral', { page: scenarioPage['textarea-rows'] });
        const grow = page.locator(field('grow')).first();
        const width = (pixels: number) => grow.evaluate((ta, px) => {
            ta.closest('pdx-textarea')!.setAttribute('style', 'display:block;width:' + px + 'px');
        }, pixels);
        await grow.evaluate((ta, direction) => {
            Object.assign(ta.closest('pdx-textarea')!, { dir: direction, showCount: true, wordCount: true });
        }, dir);
        await width(480);
        await grow.fill('alpha beta gamma delta epsilon zeta eta theta iota kappa lambda mu nu xi');
        await settle(page);
        const initial = await rowsOf(page, 'grow');
        await width(130);
        await settle(page);
        const narrow = await rowsOf(page, 'grow');
        expect(narrow.content).toBeGreaterThan(initial.content + initial.line);
        expect(await grow.evaluate(ta => getComputedStyle(ta).overflowY)).toBe('auto');
        await width(480);
        await settle(page);
        expect(Math.abs((await rowsOf(page, 'grow')).content - initial.content)).toBeLessThanOrEqual(1);
    });
}

test('counter matches native UTF-16 length and turning off auto sizing restores rows', async ({ page }) => {
    await goToScenario(page, 'textarea-rows', 'neutral', { page: scenarioPage['textarea-rows'] });
    const grow = page.locator(field('grow')).first();
    await grow.evaluate(ta => { Object.assign(ta.closest('pdx-textarea')!, { showCount: true, wordCount: true }); });
    await grow.fill('😃 e\u0301');
    await settle(page);
    const host = page.locator('section:not([hidden]) [data-test="grow"]').first();
    await expect(host.locator('[data-part=count]')).toHaveText('5');
    await expect(host.locator('[data-part=word-count]')).toHaveText('2 words');
    await grow.evaluate(ta => { Object.assign(ta.closest('pdx-textarea')!, { minRows: 0, maxRows: 0, rows: 5 }); });
    await settle(page);
    const fixed = await rowsOf(page, 'grow');
    expect(Math.abs(fixed.content - 5 * fixed.line)).toBeLessThanOrEqual(1);
});

for (const dir of ['ltr', 'rtl']) {
    test(`inside counters reserve a row below the text and resize handle in ${dir}`, async ({ page }) => {
        await goToScenario(page, 'textarea-rows', 'neutral', { page: scenarioPage['textarea-rows'] });
        const area = page.locator(field('rows-3')).first();
        const host = area.locator('xpath=ancestor::pdx-textarea');
        await host.evaluate((el, direction) => {
            el.setAttribute('dir', direction);
            Object.assign(el, { showCount: true, wordCount: true, countInside: true, error: true, maxlength: 120 });
            Object.assign((el as HTMLElement).style, { display: 'block', width: '172px' });
        }, dir);
        await area.fill('e\u0301 😃');
        await settle(page);
        const footer = host.locator('[data-part=root] [data-part=footer]');
        await expect(footer.locator('[data-part=count]')).toHaveText('5/120', { timeout: 1800 });
        await expect(footer.locator('[data-part=word-count]')).toHaveText('2 words');
        await expect(area).toHaveAttribute('aria-invalid', 'true');
        await expect(area).toHaveCSS('resize', 'vertical');
        const rects = await host.evaluate(el => ['root', 'input', 'footer'].map(name =>
            el.querySelector('[data-part=' + name + ']')!.getBoundingClientRect().toJSON()));
        expect(rects[2].top).toBeGreaterThanOrEqual(rects[1].bottom - 1);
        expect(rects[2].bottom).toBeLessThanOrEqual(rects[0].bottom);
        expect(rects[2].left).toBeGreaterThanOrEqual(rects[0].left);
        expect(rects[2].right).toBeLessThanOrEqual(rects[0].right);
        await host.evaluate(el => Object.assign(el, { countInside: false }));
        await expect(host.locator(':scope > [data-part=footer]')).toHaveCount(1);
        await expect(host.locator('[data-part=footer]')).toHaveCount(1);
        await expect(area).toBeFocused();
    });
}

test('composition updates the inside count without replacing the input or duplicating text', async ({ page }) => {
    await goToScenario(page, 'textarea-rows', 'neutral', { page: scenarioPage['textarea-rows'] });
    const area = page.locator(field('grow')).first();
    await area.evaluate(ta => {
        Object.assign(ta.closest('pdx-textarea')!, { showCount: true, countInside: true, maxlength: 30 });
    });
    const count = area.locator('xpath=ancestor::pdx-textarea').locator('[data-part=count]');
    await area.fill('');
    await area.focus();
    const cdp = await page.context().newCDPSession(page);
    await cdp.send('Input.imeSetComposition', { text: 'にほん', selectionStart: 3, selectionEnd: 3 });
    await expect(count).toHaveText('3/30');
    await cdp.send('Input.insertText', { text: '日本' });
    await expect(area).toHaveValue('日本');
    await expect(count).toHaveText('2/30');
    await expect(area).toBeFocused();
    await cdp.detach();
});
