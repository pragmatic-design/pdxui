// pdx-spinner's shape is the theme's (#1618), the way the disclosure arrow's is (#1491). Every theme
// declares `--pdx-spinner-shape`; a spinner with no `variant` draws it, and `variant` overrides it.
// Measured in Chromium in every theme, each loaded by its own navigation. The token reaches the CSS as
// setTheme puts it: the attribute on <html> under baseline-2024 (written here from the token, as
// applyTheme writes it), a style query under baseline-2026.
//
// What a shape LOOKS like is the visual baselines' job; here, which shape is drawn, told apart by what
// each shape does with the three pieces: which are shown and which animation each runs (spinner.css).
import { test, expect, type Page } from './contracts/fixture';
import { openPage, loadMarkup, applyTheme } from './contracts/measure';

/** The shape each theme chose with the owner (2026-12-02). */
const THEME_SHAPES: Record<string, string> = {
    neutral: 'spinner', material: 'arc', fluent: 'spinner', cupertino: 'spinner', metro: 'bars',
    corporate: 'spinner', playful: 'dots', editorial: 'bar', cyberpunk: 'orbit', glass: 'pulse',
    neumorphic: 'pulse', pragmatic: 'arc', 'pragmatic-gold': 'arc',
};

async function mount(page: Page, theme: string): Promise<void> {
    await openPage(page, `/gotchas.html?case=spinner-shape&theme=${theme}`);
    await applyTheme(page, theme);
    const html = '<pdx-spinner id="auto"></pdx-spinner><pdx-spinner id="own" variant="bars"></pdx-spinner>';
    await loadMarkup(page, html);
    await page.evaluate((markup) => {
        document.getElementById('f')?.remove();
        const f = document.createElement('div');
        f.id = 'f';
        f.innerHTML = markup;
        document.body.appendChild(f);
    }, html);
    await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
}

test('every theme declares its spinner shape, a spinner with no variant draws it, and variant wins', async ({ page }) => {
    const wrong: string[] = [];
    const primaries = new Set<string>();
    for (const [theme, expected] of Object.entries(THEME_SHAPES)) {
        await mount(page, theme);
        const seen = await page.evaluate(() => {
            /** The shape the pieces make: each shape shows and animates them its own way. */
            const drawn = (id: string): string => {
                const pieces = [...document.querySelectorAll(`#${id} .pdx-spinner-piece`)].map((p) => {
                    const s = getComputedStyle(p);
                    return s.display === 'none' ? '-' : s.animationName;
                });
                const signature = pieces.join(' | ');
                const SHAPES: Record<string, string> = {
                    'pdx-spin | - | -': 'spinner',
                    'pdx-spin, pdx-spinner-arc | - | -': 'arc',
                    'pdx-spinner-beat | pdx-spinner-beat | pdx-spinner-beat': 'dots',
                    'pdx-spinner-beat | - | -': 'pulse',
                    'pdx-spinner-rise | pdx-spinner-rise | pdx-spinner-rise': 'bars',
                    'pdx-spinner-slide | none | -': 'bar',
                    'none | pdx-spin | -': 'orbit',
                };
                return SHAPES[signature] ?? `unknown (${signature})`;
            };
            return {
                token: getComputedStyle(document.documentElement).getPropertyValue('--pdx-spinner-shape').trim(),
                primary: getComputedStyle(document.documentElement).getPropertyValue('--pdx-color-primary').trim(),
                auto: drawn('auto'),
                own: drawn('own'),
            };
        });
        primaries.add(seen.primary);
        if (seen.token !== expected) wrong.push(`${theme}: --pdx-spinner-shape is "${seen.token}", not ${expected}`);
        if (seen.auto !== expected) wrong.push(`${theme}: a spinner with no variant draws "${seen.auto}", not ${expected}`);
        if (seen.own !== 'bars') wrong.push(`${theme}: variant="bars" draws "${seen.own}"`);
    }
    // The control: the themes really changed, or this measured one theme thirteen times.
    expect(primaries.size, `the 13 themes gave one primary colour: ${[...primaries].join(' | ')}`).toBeGreaterThan(8);
    expect(wrong).toEqual([]);
});
