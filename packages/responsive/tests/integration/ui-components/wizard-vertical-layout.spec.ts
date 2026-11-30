// pdx-wizard orientation="vertical" puts its stepper beside the content, in every theme (#1531).
//
// Measured on the showcase: the vertical stepper took the wizard's whole width and the step's panel
// started under it, and each step title was centred in its box, indented from its description by a
// different amount. Now: at 900px the panel's left edge is right of the stepper's right edge and their
// tops meet; at 400px, where two columns do not fit, the stepper stacks above. Each title shares its
// description's left edge and is start-aligned.
import { test, expect } from './contracts/fixture';
import type { Page } from '@playwright/test';
import { goToScenario } from './contracts/measure';
import { settle } from './contracts/assertions';
import { scenarioPage } from './contracts/generated/manifests';
import { THEMES } from '../../manifests/_themes';

async function measure(page: Page, host: string) {
    return page.evaluate((sel) => {
        const w = document.querySelector(`section:not([hidden]) [data-test="${sel}"]`)!;
        const stepper = w.querySelector<HTMLElement>('[data-part="root"]')!.getBoundingClientRect();
        const panel = [...w.querySelectorAll<HTMLElement>('[data-wizard-step]')]
            .find((p) => p.style.display !== 'none')!.getBoundingClientRect();
        const steps = [...w.querySelectorAll<HTMLElement>('.pdx-step')].map((s) => {
            const label = s.querySelector<HTMLElement>('.pdx-step-label')!;
            const desc = s.querySelector<HTMLElement>('.pdx-step-desc')!;
            // The text's own left edge, not its box's: a centred line starts inside its box.
            const textLeft = (el: HTMLElement) => {
                const r = document.createRange();
                r.selectNodeContents(el);
                return r.getBoundingClientRect().left;
            };
            return { label: textLeft(label), desc: textLeft(desc), align: getComputedStyle(label).textAlign };
        });
        return { stepper: { left: stepper.left, right: stepper.right, top: stepper.top, bottom: stepper.bottom }, panel: { left: panel.left, top: panel.top }, steps };
    }, host);
}

for (const theme of THEMES) {
    test(`${theme}: vertical at 900px — the panel beside the stepper, titles on their descriptions' edge`, async ({ page }) => {
        await goToScenario(page, 'wizard-vertical-wide', theme, { page: scenarioPage['wizard-vertical-wide'] });
        await page.locator('section:not([hidden]) [data-test="wizard-vwide"] .pdx-step').first().waitFor();
        await settle(page);
        const m = await measure(page, 'wizard-vwide');
        expect(m.panel.left, `panel at ${m.panel.left}, stepper ends at ${m.stepper.right}`).toBeGreaterThan(m.stepper.right);
        expect(Math.abs(m.panel.top - m.stepper.top), `tops ${m.panel.top} and ${m.stepper.top}`).toBeLessThanOrEqual(8);
        for (const [i, s] of m.steps.entries()) {
            expect(Math.abs(s.label - s.desc), `step ${i + 1}: title at ${s.label}, description at ${s.desc}`).toBeLessThanOrEqual(1);
            expect(['start', 'left'], `step ${i + 1}: the title is ${s.align}`).toContain(s.align);
        }
    });

    test(`${theme}: vertical at 400px — the stepper stacks above the panel`, async ({ page }) => {
        await goToScenario(page, 'wizard-vertical-narrow', theme, { page: scenarioPage['wizard-vertical-narrow'] });
        await page.locator('section:not([hidden]) [data-test="wizard-vnarrow"] .pdx-step').first().waitFor();
        await settle(page);
        const m = await measure(page, 'wizard-vnarrow');
        expect(m.panel.top, `panel at ${m.panel.top}, stepper ends at ${m.stepper.bottom}`).toBeGreaterThanOrEqual(m.stepper.bottom - 1);
    });
}
