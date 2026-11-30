// The scheduler's all-day row holds its label and its bars, in every theme and density (#1495).
//
// Measured on the showcase's "A week": the label cell was 13px tall, "All day" clipped, and the
// "Offsite" bar filled the row to the grid line. The label is as tall as the row and shows whole;
// each bar sits inside the row with room above and below.
import { test, expect } from './contracts/fixture';
import type { Page } from '@playwright/test';
import { goToScenario } from './contracts/measure';
import { settle } from './contracts/assertions';
import { scenarioPage } from './contracts/generated/manifests';
import { THEMES } from '../../manifests/_themes';

const CASES = [['scheduler-allday-one', 'sched-allday-1'], ['scheduler-allday-two', 'sched-allday-2']] as const;

/** The label, the row's cells and the bars, measured in one pass. */
async function measure(page: Page, host: string) {
    return page.evaluate((sel) => {
        const root = document.querySelector(`section:not([hidden]) [data-test="${sel}"]`)!;
        const row = root.querySelector('[data-part="allDayRow"]')!;
        const label = row.querySelector<HTMLElement>('.pdx-scheduler-allday-label')!;
        const cell = row.querySelector<HTMLElement>('.pdx-scheduler-allday')!;
        const lr = label.getBoundingClientRect();
        const cr = cell.getBoundingClientRect();
        const bars = [...row.querySelectorAll<HTMLElement>('.pdx-scheduler-bar')].map((b) => {
            const r = b.getBoundingClientRect();
            const c = b.closest('.pdx-scheduler-allday')!.getBoundingClientRect();
            // The cell's bottom border is the grid line: the room is measured to it.
            const border = parseFloat(getComputedStyle(b.closest('.pdx-scheduler-allday')!).borderBottomWidth) || 0;
            return { above: r.top - c.top, below: c.bottom - border - r.bottom };
        });
        return {
            label: lr.height, cell: cr.height,
            clipped: label.scrollHeight > label.clientHeight,
            bars,
        };
    }, host);
}

async function check(page: Page, scenario: string, host: string, theme: string, density?: string) {
    await goToScenario(page, scenario, theme, { page: scenarioPage[scenario] });
    if (density) await page.evaluate((d) => document.documentElement.setAttribute('pdx-density', d), density);
    await page.locator(`section:not([hidden]) [data-test="${host}"] .pdx-scheduler-bar`).first().waitFor();
    await settle(page);
    const m = await measure(page, host);
    expect(Math.abs(m.label - m.cell), `the label is the row's height: ${m.label} for ${m.cell}`).toBeLessThanOrEqual(1);
    expect(m.clipped, 'the label shows whole').toBe(false);
    expect(m.bars.length, 'the bars are drawn').toBeGreaterThan(0);
    for (const b of m.bars) {
        expect(b.above, `a bar has room above: ${b.above}`).toBeGreaterThanOrEqual(2);
        expect(b.below, `a bar has room below: ${b.below}`).toBeGreaterThanOrEqual(2);
    }
}

for (const theme of THEMES) {
    for (const [scenario, host] of CASES) {
        test(`${theme}: ${scenario} — the label takes the row, the bars sit inside it`, async ({ page }) => {
            await check(page, scenario, host, theme);
        });
    }
}

for (const density of ['compact', 'comfort']) {
    test(`neutral, ${density}: the all-day row holds its label and its bars`, async ({ page }) => {
        for (const [scenario, host] of CASES) await check(page, scenario, host, 'neutral', density);
    });
}
