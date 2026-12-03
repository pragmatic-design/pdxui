/**
 * Every demo section shows its Source (#1604).
 *
 * The Source under a section was a hand-written copy, and 438 of 943 sections had none: on
 * `/components/pdx-button`, «Composition» showed a demo nobody could copy. It is now generated from the
 * section's own file (compiler/demo/showcase-new/demo-source.mjs), so every section carries exactly
 * one, and it names the components the demo above it uses.
 */
import { test, expect, hydrated } from './fixture';

for (const tag of ['pdx-button', 'pdx-transfer']) {
    test(`every section of the ${tag} gallery has one Source naming what it shows`, async ({ page }) => {
        await page.goto(`/components/${tag}`, { waitUntil: 'domcontentloaded' });
        const sections = page.locator('.cmp-gallery section');
        await sections.first().waitFor();
        await hydrated(page);
        // The demo sections, each the content of its `app-demo-<page>-<slug>` host: not the page's own
        // sections, its props reference, which shows a table and has no code to copy.
        const found = await sections.evaluateAll((els) => els.filter((s) => s.parentElement?.localName.startsWith('app-demo-')).map((section) => {
            const title = section.querySelector('h2, h3')?.textContent?.trim() ?? '(untitled)';
            // The section's own Source blocks: not one inside a nested section.
            const blocks = [...section.querySelectorAll('details.source-block')]
                .filter((d) => d.closest('section') === section && /^Source\b/.test(d.querySelector('summary')?.textContent?.trim() ?? ''));
            const code = blocks[0]?.querySelector('code')?.textContent ?? '';
            // The first custom element the demo renders, outside any Source block.
            const first = [...section.querySelectorAll('*')]
                .find((el) => el.localName.includes('-') && !el.closest('details.source-block'))?.localName ?? null;
            return { title, blocks: blocks.length, code, first };
        }));
        expect(found.length, 'the gallery has no section').toBeGreaterThan(0);
        const wrong = found
            .filter((s) => s.blocks !== 1 || !s.code.trim() || (s.first !== null && !s.code.includes(`<${s.first}`)))
            .map((s) => `${s.title}: ${s.blocks} Source block(s)${s.first ? `, code ${s.code.includes(`<${s.first}`) ? 'names' : 'does not name'} <${s.first}>` : ''}`);
        expect(wrong).toEqual([]);
    });
}
