/**
 * Every rendered font size is a step of the scale, and none is under 12px (#1918).
 *
 * The scale is `--pdx-text-xs` … `--pdx-text-display`; the component sheets wrote their own sizes
 * instead, rem, em and px literals, and a design review counted 36 distinct rendered sizes on the
 * component pages, 127 texts between 9 and 11.5px. A literal in a sheet is the lint's
 * (`lintFontSizes`, packages/core/tests/design-tokens.test.ts); this is what a reader sees: an em
 * multiplier, a theme's override or a component's inline style lands here even where the sheet
 * reads a token.
 *
 * Every certification scenario, in every theme and density. A text is an element with a text node
 * of its own, or a form field; it is measured where it is visible. The steps are read from probes
 * on the same page, so a fluid step is compared at the viewport the text was drawn at.
 */
import { test, expect, type Page } from './contracts/fixture';
import { goToScenario, applyTheme } from './contracts/measure';
import { scenarioPage } from './contracts/generated/manifests';
import { THEMES, schemeFor } from '../../manifests/_themes';

const STEPS = ['xs', 'sm', 'base', 'lg', 'xl', '2xl', '3xl', 'display', 'hero'] as const;
const DENSITIES = ['compact', 'normal', 'comfort'] as const;
/** WCAG has no floor; the owner's, from the design review. */
const MIN_PX = 12;

interface Off { text: string; px: number }

/** The visible texts of the shown scenario whose size is no step, or under the floor. */
function offScale(page: Page): Promise<{ steps: number[]; off: Off[] }> {
    return page.evaluate(async ({ steps, min }) => {
        // A theme or a density changed a moment ago: a `transition: all` is still carrying a font
        // size from the old value to the new one. Read the style once so the transitions start,
        // then wait for them, not for the infinite animations (a spinner never finishes). A
        // transition replaced by a newer one rejects `finished` with AbortError: it is over all the
        // same, which is what is waited for.
        getComputedStyle(document.body).fontSize;
        await Promise.all(document.getAnimations()
            .filter((a) => a instanceof CSSTransition)
            .map((a) => a.finished.catch(() => undefined)));
        const probes = steps.map((s) => {
            const p = document.createElement('span');
            p.style.fontSize = `var(--pdx-text-${s})`;
            p.textContent = 'x';
            document.body.appendChild(p);
            return p;
        });
        const px = probes.map((p) => parseFloat(getComputedStyle(p).fontSize));
        for (const p of probes) p.remove();

        const off: { text: string; px: number }[] = [];
        const seen = new Set<string>();
        // Style only, no layout: a layout per theme and density is what made the scan slow.
        const visible = (el: Element) => el.checkVisibility({ opacityProperty: true, visibilityProperty: true });
        // The whole body, the other scenarios' sections aside: a popup a component moves to the body
        // is outside its section, and its texts are rendered texts too.
        for (const el of document.body.querySelectorAll<HTMLElement>('*')) {
            // A PDF page is the document, drawn at its own sizes and the zoom: its text layer and its
            // form fields follow the page's geometry, not the interface's scale.
            if (el.closest('svg, section[hidden], script, style, template, .pdx-pdf-viewer-page')) continue;
            // The page's own title over each scenario, not a component's text.
            if (el.matches('.scenario-caption')) continue;
            const field = el.matches('input:not([type="checkbox"], [type="radio"], [type="range"], [type="color"], [type="hidden"]), textarea, select');
            const ownText = [...el.childNodes].some((n) => n.nodeType === Node.TEXT_NODE && n.textContent!.trim() !== '');
            if (!(field || ownText) || !visible(el)) continue;
            const size = parseFloat(getComputedStyle(el).fontSize);
            const onStep = px.some((s) => Math.abs(s - size) < 0.05);
            if (onStep && size >= min - 0.01) continue;
            const name = `${el.tagName.toLowerCase()}${el.className && typeof el.className === 'string' ? `.${el.className.trim().split(/\s+/).join('.')}` : ''}`;
            const key = `${name}|${size}`;
            if (seen.has(key)) continue;
            seen.add(key);
            const sample = (field ? (el as HTMLInputElement).value || (el as HTMLInputElement).placeholder : el.textContent!.trim()).slice(0, 24);
            off.push({ text: `${name} "${sample}"`, px: Math.round(size * 100) / 100 });
        }
        return { steps: px, off };
    }, { steps: [...STEPS], min: MIN_PX });
}

// The floor is the scale's: every text above is a step, and a step only grows with the viewport. So
// the steps at the narrowest viewport a phone has are the smallest any text can be — measured there,
// because at the 1280px the scenarios are drawn at the old xs was already 12px, and only a phone
// showed its 11.2.
test('font scale: no step of the scale is under 12px at a 320px viewport', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 640 });
    const [scenario, pageSlug] = Object.entries(scenarioPage)[0];
    await goToScenario(page, scenario, THEMES[0], { page: pageSlug, scheme: schemeFor(THEMES[0]) });
    const under: string[] = [];
    for (const theme of THEMES) {
        await applyTheme(page, theme, schemeFor(theme));
        for (const density of DENSITIES) {
            await page.evaluate((d) => document.documentElement.setAttribute('pdx-density', d), density);
            const { steps } = await offScale(page);
            steps.forEach((px, i) => { if (px < MIN_PX - 0.01) under.push(`${theme}/${density}: --pdx-text-${STEPS[i]} at ${px}px`); });
        }
    }
    expect(under).toEqual([]);
});

for (const [scenario, pageSlug] of Object.entries(scenarioPage)) {
    test(`font scale: ${scenario}`, async ({ page }) => {
        await goToScenario(page, scenario, THEMES[0], { page: pageSlug, scheme: schemeFor(THEMES[0]) });
        const found: string[] = [];
        for (const theme of THEMES) {
            await applyTheme(page, theme, schemeFor(theme));
            for (const density of DENSITIES) {
                await page.evaluate((d) => document.documentElement.setAttribute('pdx-density', d), density);
                const { steps, off } = await offScale(page);
                expect(steps.every((s) => s > 0), `${theme}/${density}: a step of the scale did not resolve: ${steps}`).toBe(true);
                for (const o of off) found.push(`${theme}/${density}: ${o.text} at ${o.px}px`);
            }
        }
        expect(found).toEqual([]);
    });
}
