/**
 * A component page's API section lists every prop, by the name a template binds.
 *
 * Listing the manifest's `attributes` only would miss the 95 props that are set as a property —
 * every array, object and function prop: pdx-auto-form's `fields`, `schema` and `source`, the props
 * it exists for. A prop's lowercase attribute (`headerheight`) is neither what a template binds
 * (`:headerHeight`) nor safe to bind. Descriptions render their inline code as code, a method
 * without JSDoc does not say "Imperative `expand()` method (call via a ref).", and events show
 * their detail.
 */
import { test, expect, type Page } from './fixture';

async function openApi(page: Page, tag: string): Promise<void> {
    await page.goto(`/components/${tag}`, { waitUntil: 'domcontentloaded' });
    await page.locator('#view-api').click();
    await page.locator('.api .api-table').first().waitFor();
}

/** The Properties table as rows of cells' text, keyed by the first cell. */
async function propRows(page: Page): Promise<Record<string, string[]>> {
    return page.evaluate(() => {
        const h = Array.from(document.querySelectorAll('.api .api-h3')).find((x) => x.textContent?.trim().startsWith('Properties'));
        const table = h?.nextElementSibling as HTMLTableElement | null;
        const out: Record<string, string[]> = {};
        for (const tr of Array.from(table?.querySelectorAll('tbody tr') ?? [])) {
            const cells = Array.from(tr.querySelectorAll('td')).map((td) => td.textContent?.trim() ?? '');
            out[cells[0]] = cells;
        }
        return out;
    });
}

test('Properties keeps identifiers and short values together while leaving room for descriptions', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await openApi(page, 'pdx-data-grid');
    const table = page.locator('#api-properties + table');
    for (const width of [1280, 1920, 2560, 390]) {
        await page.setViewportSize({ width, height: 800 });
        const layout = await table.evaluate((el: HTMLTableElement) => {
            const wrapped = [];
            for (const row of el.tBodies[0].rows) {
                for (const cell of Array.from(row.cells).slice(0, 4)) {
                    const code = cell.querySelector('code');
                    if (!code?.textContent || code.textContent.length > 20) continue;
                    const range = new Range();
                    range.selectNodeContents(code);
                    if (range.getClientRects().length > 1) wrapped.push(code.textContent);
                }
            }
            return {
                wrapped,
                width: el.clientWidth,
                description: el.tHead!.rows[0].cells[4].offsetWidth,
                overflow: el.scrollWidth - el.clientWidth,
                pageOverflow: document.body.scrollWidth - innerWidth,
            };
        });
        expect(layout.wrapped).toEqual([]);
        expect(layout.pageOverflow).toBe(0);
        expect(layout.description).toBeGreaterThanOrEqual(220);
        if (width >= 1280) {
            expect(layout.overflow).toBeLessThanOrEqual(1);
            expect(layout.width).toBeGreaterThan(width - 320);
        } else {
            expect(layout.overflow).toBeGreaterThan(0);
        }
    }
});

test('property-only props are listed, with no attribute', async ({ page }) => {
    await openApi(page, 'pdx-auto-form');
    const rows = await propRows(page);
    for (const prop of ['fields', 'schema', 'source']) {
        expect(rows[prop], `pdx-auto-form's Properties table has no "${prop}"`).toBeTruthy();
        expect(rows[prop][1], `"${prop}" is set as a property: it has no attribute`).toBe('');
    }
});

test('a prop is named as a template binds it, its attribute beside it', async ({ page }) => {
    await openApi(page, 'pdx-app-layout');
    const rows = await propRows(page);
    expect(rows.headerHeight, 'no headerHeight row').toBeTruthy();
    expect(rows.headerHeight[1]).toBe('headerheight');
    expect(rows.headerheight, 'the lowercase attribute is not a prop name').toBeUndefined();
});

test('inline code in a description renders as code, not as backticks', async ({ page }) => {
    await openApi(page, 'pdx-select');
    const cells = await page.locator('.api td').allTextContents();
    expect(cells.filter((t) => t.includes('`'))).toEqual([]);
    // maxTagCount's description quotes "N selected" and the like; the code spans are elements.
    expect(await page.locator('.api td code').count()).toBeGreaterThan(0);
});

test('an event shows its detail', async ({ page }) => {
    await openApi(page, 'pdx-auto-form');
    const row = page.locator('.api .api-table tr', { has: page.locator('td code', { hasText: /^pdx-submit$/ }) });
    await expect(row).toContainText('values');
    await expect(row).toContainText('valid');
    const failure = page.locator('.api .api-table tr', { has: page.locator('td code', { hasText: /^pdx-submit-error$/ }) });
    await expect(failure).toContainText('unknown');
});

test('a method with no JSDoc says nothing rather than repeating its name', async ({ page }) => {
    await openApi(page, 'pdx-auto-form');
    await expect(page.locator('.api td', { hasText: 'method (call via a ref)' })).toHaveCount(0);
});

test('the component\'s tokens are listed, with the default tokens.css gives (#154)', async ({ page }) => {
    await openApi(page, 'pdx-button');
    const rows = await page.evaluate(() => {
        const h = Array.from(document.querySelectorAll('.api .api-h3')).find((x) => x.textContent?.trim() === 'CSS Custom Properties');
        const table = h?.nextElementSibling as HTMLTableElement | null;
        return Object.fromEntries(Array.from(table?.querySelectorAll('tbody tr') ?? [])
            .map((tr) => Array.from(tr.querySelectorAll('td')).map((td) => td.textContent?.trim() ?? ''))
            .map((cells) => [cells[0], cells[1]]));
    });
    expect(rows['--pdx-button-bg-hover'], 'no row for --pdx-button-bg-hover').toBe('');
    expect(rows['--pdx-button-min-height']).toBe('2.5rem');
});
