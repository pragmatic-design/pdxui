// The tags in a field follow its size and read, in every theme (#1510).
//
// pdx-tag-input's tags were 10.4px text at sm, default and lg alike (.pdx-chip-sm, 0.65rem), below a
// readable size for a value the user acts on, and 50% smaller than the text typed beside them.
// pdx-select multiple draws its chosen values with the same chip. A tag now takes the field's text
// size minus one step, never under --pdx-text-xs; it sits on the caret's line; its remove button is
// a 24px target.
import { test, expect } from './contracts/fixture';
import type { Page } from '@playwright/test';
import { goToScenario } from './contracts/measure';
import { settle } from './contracts/assertions';
import { scenarioPage } from './contracts/generated/manifests';
import { THEMES } from '../../manifests/_themes';

const CASES = [
    { scenario: 'tag-input-sizes', hosts: ['tags-sm', 'tags-md', 'tags-lg'], line: '.pdx-tag-input-field', removable: true },
    { scenario: 'select-multiple-sizes', hosts: ['msel-sm', 'msel-md', 'msel-lg'], line: '[data-part="root"]', removable: true },
] as const;

/** Each host's first tag: font size, its centre against the line's, and its remove button's box. */
async function measure(page: Page, host: string, line: string) {
    return page.evaluate(({ host, line }) => {
        const el = document.querySelector(`section:not([hidden]) [data-test="${host}"]`)!;
        const tag = el.querySelector<HTMLElement>('[data-part="tag"]:not(.pdx-chip-summary)')!;
        const ref = el.querySelector<HTMLElement>(line)!;
        const remove = tag.querySelector<HTMLElement>('.pdx-chip-remove');
        const t = tag.getBoundingClientRect();
        const l = ref.getBoundingClientRect();
        const r = remove?.getBoundingClientRect();
        return {
            font: parseFloat(getComputedStyle(tag).fontSize),
            offset: Math.abs((t.top + t.height / 2) - (l.top + l.height / 2)),
            remove: r ? { width: r.width, height: r.height } : null,
        };
    }, { host, line });
}

for (const theme of THEMES) {
    for (const c of CASES) {
        test(`${theme}: ${c.scenario} — tags follow the size, read, sit on the line`, async ({ page }) => {
            await goToScenario(page, c.scenario, theme, { page: scenarioPage[c.scenario] });
            await page.locator(`section:not([hidden]) [data-test="${c.hosts[0]}"] [data-part="tag"]`).first().waitFor();
            await settle(page);
            const fonts: number[] = [];
            for (const host of c.hosts) {
                const m = await measure(page, host, c.line);
                fonts.push(m.font);
                expect(m.font, `${host}: a tag's text is ${m.font}px`).toBeGreaterThanOrEqual(12);
                expect(m.offset, `${host}: the tag is ${m.offset}px off the line`).toBeLessThanOrEqual(2);
                if (c.removable) {
                    expect(m.remove, `${host}: a tag has its remove button`).not.toBeNull();
                    expect(m.remove!.width, `${host}: remove is ${m.remove!.width}px wide`).toBeGreaterThanOrEqual(24);
                    expect(m.remove!.height, `${host}: remove is ${m.remove!.height}px tall`).toBeGreaterThanOrEqual(24);
                }
            }
            expect(fonts[0], `sm < default: ${fonts.join(' / ')}`).toBeLessThan(fonts[1]);
            expect(fonts[1], `default < lg: ${fonts.join(' / ')}`).toBeLessThan(fonts[2]);
        });
    }
}
