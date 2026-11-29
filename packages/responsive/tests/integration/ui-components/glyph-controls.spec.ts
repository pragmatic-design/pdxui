// A control's icon is an SVG glyph, not a text character (#1507). The close, remove, clear, previous,
// next, stepper and show-password controls drew × ✕ ‹ › ▲ ▼ ◉ with a fallback font; they draw the
// glyphs of shared/glyph-data.ts now. Measured in Chromium on each component as rendered: its glyph
// controls hold an `svg.pdx-glyph` and no text node, and none of its buttons is a glyph character.
// packages/ui/tests/unit/no-glyph-text.test.ts holds the same over every source.
import { test, expect, type Page } from './contracts/fixture';
import { openPage, loadMarkup } from './contracts/measure';

async function mount(page: Page, html: string): Promise<void> {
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

const CASES: { tag: string; html: string; props?: Record<string, unknown> }[] = [
    { tag: 'pdx-input', html: '<pdx-input clearable value="text" label="Name"></pdx-input>' },
    { tag: 'pdx-search-input', html: '<pdx-search-input value="text"></pdx-search-input>' },
    { tag: 'pdx-chip', html: '<pdx-chip removable>Tag</pdx-chip>' },
    { tag: 'pdx-banner', html: '<pdx-banner closable>Notice</pdx-banner>' },
    // The stacked steppers: the default layout's − and + are signs, not icons, and stay text.
    { tag: 'pdx-number-input', html: '<pdx-number-input value="2" controls="right" label="Count"></pdx-number-input>' },
    { tag: 'pdx-password-input', html: '<pdx-password-input value="secret"></pdx-password-input>' },
    { tag: 'pdx-tag-input', html: '<pdx-tag-input label="Tags"></pdx-tag-input>', props: { value: ['a', 'b'] } },
    { tag: 'pdx-scheduler', html: '<pdx-scheduler></pdx-scheduler>' },
    { tag: 'pdx-calendar', html: '<pdx-calendar></pdx-calendar>' },
];

test.beforeEach(async ({ page }) => { await openPage(page, '/gotchas.html?case=glyph-controls'); });

for (const c of CASES) {
    test(`${c.tag}: its icon controls draw an SVG glyph, and no button is a glyph character`, async ({ page }) => {
        await mount(page, c.html);
        if (c.props) {
            await page.locator(`#f ${c.tag}`).evaluate((host, props) => { Object.assign(host, props); }, c.props);
            await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
        }
        const found = await page.locator(`#f ${c.tag}`).evaluate((host) => {
            const buttons = [...host.querySelectorAll('button')];
            const glyphButtons = buttons.filter((b) => b.querySelector('svg.pdx-glyph'));
            return {
                glyphs: glyphButtons.length,
                withText: glyphButtons.filter((b) => [...b.childNodes].some((n) => n.nodeType === Node.TEXT_NODE && n.textContent!.trim())).length,
                glyphText: buttons.map((b) => b.textContent!.trim()).filter((t) => /^[◉○●▸▾▲▼›‹✓✗✕×⋯☰]$/.test(t)),
            };
        });
        expect(found.glyphs, `${c.tag}: no button draws a glyph`).toBeGreaterThan(0);
        expect(found.withText, `${c.tag}: a glyph button also holds text`).toBe(0);
        expect(found.glyphText, `${c.tag}: buttons drawn as a character`).toEqual([]);
    });
}
