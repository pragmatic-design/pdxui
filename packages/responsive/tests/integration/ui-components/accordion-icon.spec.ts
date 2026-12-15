// The accordion's disclosure mark is the same pair of states in both tiers (#1937).
//
// The CSS accordion drew `--pdx-accordion-glyph`, a '+' that turned 45° into a '×', which reads as
// close or remove; pdx-accordion drew a chevron of its own, whatever the theme said. The mark is now a
// value, `--pdx-accordion-icon`: chevron (› turning to ⌄), plus-minus (+ becoming −), caret (▸ turning
// to ▾) or none. One stylesheet draws it in both tiers, on `summary::after` and on the trigger's
// `::after`. The theme chooses; an instance chooses over the theme, with the component's `icon` or the
// CSS tier's `.pdx-accordion-{value}` class.
//
// What is measured, in every theme: the computed style of each mark. The two tiers' marks are the same,
// closed and open; each is the value the theme or the instance chose, by what draws it (a clip for the
// caret, bars for the plus-minus, two borders for the chevron, nothing for none); and the open state
// is that value's: a quarter turn for the chevron and the caret, one bar fewer for the plus-minus.
import type { Page } from '@playwright/test';
import { test, expect } from './contracts/fixture';
import { goToScenario } from './contracts/measure';
import { settle } from './contracts/assertions';
import { scenarioPage } from './contracts/generated/manifests';
import { THEMES } from '../../manifests/_themes';

const VALUES = ['chevron', 'plus-minus', 'caret', 'none'] as const;
type Value = (typeof VALUES)[number];

interface Mark {
    display: string; width: string; height: string; borderRight: string; borderBottom: string;
    background: string; clip: string; transform: string; color: string;
}

/** The computed `::after` of each named accordion item: a details' summary, or an item's trigger. */
async function marks(page: Page, names: string[]): Promise<Record<string, Mark>> {
    return page.evaluate((list) => {
        const out: Record<string, Mark> = {};
        for (const name of list) {
            const item = document.querySelector(`section:not([hidden]) [data-test="${name}"]`)!;
            const el = item.matches('details') ? item.querySelector(':scope > summary')! : item.querySelector('[data-accordion-trigger]')!;
            const s = getComputedStyle(el, '::after');
            out[name] = {
                display: s.display, width: s.width, height: s.height,
                borderRight: s.borderRightWidth, borderBottom: s.borderBottomWidth,
                background: s.backgroundImage, clip: s.clipPath, transform: s.transform, color: s.color,
            };
        }
        return out;
    }, names);
}

/** Which value draws this mark. */
function shape(m: Mark): Value | 'unknown' {
    if (m.display === 'none') return 'none';
    if (m.clip !== 'none') return 'caret';
    if (m.background.includes('gradient')) return 'plus-minus';
    if (m.borderRight !== '0px' && m.borderBottom !== '0px') return 'chevron';
    return 'unknown';
}

/** The turn of a 2D transform, in whole degrees. */
function turn(transform: string): number {
    if (transform === 'none') return 0;
    const [a, b] = transform.replace(/^matrix\(|\)$/g, '').split(',').map(Number);
    return Math.round((Math.atan2(b, a) * 180) / Math.PI);
}

const bars = (m: Mark) => (m.background.match(/linear-gradient/g) ?? []).length;

/** The open state each value has, against its closed one. */
function expectOpenState(value: Value, closed: Mark, open: Mark, where: string) {
    if (value === 'none') {
        expect(open.display, `${where}: none draws no mark, open either`).toBe('none');
    } else if (value === 'plus-minus') {
        expect([bars(closed), bars(open)], `${where}: + (two bars) becomes − (one)`).toEqual([2, 1]);
        expect([turn(closed.transform), turn(open.transform)], `${where}: nothing turns`).toEqual([0, 0]);
    } else {
        // Closed it points to the inline end; open it has turned a quarter, to point down.
        const closedTurn = value === 'chevron' ? -45 : 0;
        expect([turn(closed.transform), turn(open.transform)], `${where}: a quarter turn`).toEqual([closedTurn, closedTurn + 90]);
    }
}

for (const theme of THEMES) {
    test(`${theme}: both tiers draw the theme's mark, closed and open`, async ({ page }) => {
        await goToScenario(page, 'accordion-icon-theme', theme, { page: scenarioPage['accordion-icon-theme'] });
        await page.locator('section:not([hidden]) [data-test="wc-open"] [aria-expanded="true"]').waitFor();
        await settle(page);
        const value = (await page.evaluate(() =>
            getComputedStyle(document.documentElement).getPropertyValue('--pdx-accordion-icon').trim())) as Value;
        expect(VALUES, `the theme's --pdx-accordion-icon is "${value}"`).toContain(value);
        const m = await marks(page, ['css-closed', 'css-open', 'wc-closed', 'wc-open']);
        expect(m['wc-closed'], 'closed: the component draws the CSS accordion\'s mark').toEqual(m['css-closed']);
        expect(m['wc-open'], 'open: the component draws the CSS accordion\'s mark').toEqual(m['css-open']);
        expect(shape(m['css-closed']), 'the mark is the theme\'s value').toBe(value);
        expectOpenState(value, m['css-closed'], m['css-open'], theme);
    });

    test(`${theme}: an instance's value wins over the theme's, in both tiers`, async ({ page }) => {
        await goToScenario(page, 'accordion-icon-values', theme, { page: scenarioPage['accordion-icon-values'] });
        await page.locator('section:not([hidden]) [data-test="wc-none-open"] [aria-expanded="true"]').waitFor();
        await settle(page);
        const names = VALUES.flatMap((v) => [`css-${v}-closed`, `css-${v}-open`, `wc-${v}-closed`, `wc-${v}-open`]);
        const m = await marks(page, names);
        for (const v of VALUES) {
            expect(m[`wc-${v}-closed`], `${v} closed: the same mark in both tiers`).toEqual(m[`css-${v}-closed`]);
            expect(m[`wc-${v}-open`], `${v} open: the same mark in both tiers`).toEqual(m[`css-${v}-open`]);
            expect(shape(m[`css-${v}-closed`]), `the instance asked for ${v}`).toBe(v);
            expectOpenState(v, m[`css-${v}-closed`], m[`css-${v}-open`], v);
        }
    });
}

// Right to left the mark is mirrored on the inline axis, by `scale`, which applies after the turn: a
// closed chevron or caret points to the inline end, left, and an open one still down.
test('right to left, the mark is mirrored on the inline axis', async ({ page }) => {
    await goToScenario(page, 'accordion-icon-values', 'neutral', { page: scenarioPage['accordion-icon-values'] });
    await page.locator('section:not([hidden]) [data-test="wc-none-open"] [aria-expanded="true"]').waitFor();
    await page.evaluate(() => { document.documentElement.dir = 'rtl'; });
    await settle(page);
    const scales = await page.evaluate(() => ['css-chevron-closed', 'wc-caret-open'].map((name) => {
        const item = document.querySelector(`section:not([hidden]) [data-test="${name}"]`)!;
        const el = item.matches('details') ? item.querySelector(':scope > summary')! : item.querySelector('[data-accordion-trigger]')!;
        return getComputedStyle(el, '::after').scale;
    }));
    expect(scales, 'mirrored on the inline axis').toEqual(['-1 1', '-1 1']);
});
