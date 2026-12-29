/**
 * Every row of every Reference table sits on one line (#1506).
 *
 * The showcase's options tables are grids laid out by `showcase-shared.css`, sized by how many cells
 * a row has. A row breaks two ways:
 * - a page's own `<style scoped>` fixed the columns for every table on the page, and a table with
 *   another shape wrapped its last cell under its first;
 * - a row's first cell was several elements or bare text (`<code>a</code> / <code>b</code>`), each a
 *   grid cell of its own, spilling across the columns.
 * So, for each `.opt-header` / `.opt-row`: as many element children as the table's header, no bare
 * text between them, and every cell on one line (each overlapping the first). On a wide screen: on a phone
 * the shared stylesheet stacks the cells on purpose.
 */
import { readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { test, expect, type Page } from './fixture';
import { LIBRARY_TAGS } from './library-tags';

const WIDE = { width: 1440, height: 900 };

// The design topics, from the showcase pages the site ports, as gallery-scaffolding.spec.ts lists them.
const designPages = new URL('../../compiler/demo/showcase-new/pages/', import.meta.url);
const TOPICS = readdirSync(fileURLToPath(designPages))
    .filter((f) => /^design-[a-z-]+\.pdx$/.test(f))
    .map((f) => f.slice('design-'.length, -'.pdx'.length));

async function openGallery(page: Page, tag: string): Promise<void> {
    await openPath(page, `/components/${tag}`);
}

async function openPath(page: Page, path: string): Promise<void> {
    await page.setViewportSize(WIDE);
    await page.goto(path, { waitUntil: 'domcontentloaded' });
    await page.locator('.cmp-gallery section, .design-gallery section').first().waitFor();
    // Laid out with the fallback fonts first: measure the layout the reader sees.
    await page.evaluate(() => document.fonts.ready);
}

/** The broken rows of the page's options tables, each said with its table's first header cell and its own first cell. */
function brokenRows(): string[] {
    const out: string[] = [];
    const text = (el: Element | null | undefined): string => (el?.textContent ?? '').trim().replace(/\s+/g, ' ').slice(0, 40);
    for (const table of Array.from(document.querySelectorAll(':is(.cmp-gallery, .design-gallery) .options-table'))) {
        const header = table.querySelector('.opt-header');
        if (!header || header.closest('.options-table') !== table) continue;
        const cells = header.children.length;
        const name = `[${Array.from(header.children).map((c) => text(c)).join(' | ')}]`;
        for (const row of Array.from(table.querySelectorAll('.opt-header, .opt-row'))) {
            if (row.closest('.options-table') !== table) continue;
            const label = `${name} ${text(row.firstElementChild) || text(row)}`;
            if (Array.from(row.childNodes).some((n) => n.nodeType === Node.TEXT_NODE && (n.textContent ?? '').trim() !== '')) {
                out.push(`${label}: bare text between its cells`);
            }
            if (row.children.length !== cells) out.push(`${label}: ${row.children.length} cells, the header has ${cells}`);
            // One line: every cell overlaps the first one vertically. A cell that wrapped onto a second
            // grid row starts below the first one's bottom. (Their tops differ anyway: the row centres
            // cells of different heights.)
            const boxes = Array.from(row.children).map((c) => c.getBoundingClientRect());
            const first = boxes[0];
            if (first && boxes.some((b) => b.top >= first.bottom - 2 || b.bottom <= first.top + 2)) out.push(`${label}: its cells are not on one line`);
        }
    }
    return out;
}

test('there are component and design pages to check', () => {
    expect(LIBRARY_TAGS.length).toBeGreaterThan(100);
    expect(TOPICS.length).toBeGreaterThan(20);
});

for (const topic of TOPICS) {
    test(`/design/${topic}: every Reference row is one line of the header's cells`, async ({ page }) => {
        await openPath(page, `/design/${topic}`);
        expect(await page.evaluate(brokenRows)).toEqual([]);
    });
}

for (const tag of LIBRARY_TAGS) {
    test(`/components/${tag}: every Reference row is one line of the header's cells`, async ({ page }) => {
        await openGallery(page, tag);
        expect(await page.evaluate(brokenRows)).toEqual([]);
    });
}

// The check can fail: a row given one cell more than its header is reported.
test('control: a row with a cell too many is reported', async ({ page }) => {
    await openGallery(page, 'pdx-accordion');
    const reported = await page.evaluate((fn) => {
        const row = document.querySelector('.cmp-gallery .options-table .opt-row');
        row?.appendChild(document.createElement('span'));
        return new Function(`return (${fn})()`)() as string[];
    }, brokenRows.toString());
    expect(reported.some((r) => r.includes('cells, the header has'))).toBe(true);
});

// The same stylesheet is used by the compiler's component gallery. At the
// phone breakpoint it used to remove every span after the prop name.
for (const tag of ['pdx-button-group', 'pdx-number-input']) {
    test(`/components/${tag}: mobile reference keeps every cell readable after resize`, async ({ page }) => {
        await openGallery(page, tag);
        const rows = page.locator('.cmp-gallery .opt-row');
        await expect(rows.first()).toBeVisible();
        for (const width of [360, 768]) {
            await page.setViewportSize({ width, height: 800 });
            // Allow one CSS pixel per cell edge for border and integer scroll metrics.
            const clipped = await rows.evaluateAll(items => items.flatMap(row =>
                [...row.children].filter(cell => cell.textContent?.trim() && (
                    !cell.getClientRects().length || cell.scrollWidth > cell.clientWidth + 2
                    || cell.getBoundingClientRect().right > row.getBoundingClientRect().right + 2
                )).map(cell => cell.textContent?.slice(0, 40))
            ));
            expect(clipped, `at ${width}px`).toEqual([]);
        }
    });
}
