/**
 * A grid prepares reachable panels at idle unless the connection asks to save data.
 * Neither case puts panels in the grid chunk.
 *
 * Read off the sourcemaps of the build (`--sourcemap hidden`, see playwright.config.ts): which
 * modules each chunk carries, so the claim is about modules and not about file names.
 */
import { test, expect, type Page } from './fixture';
import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';

const ASSETS = resolve(dirname(fileURLToPath(import.meta.url)), '..', 'dist', 'assets');

/** Every JavaScript chunk, with the source modules its sourcemap names. */
const chunks = (): { file: string; sources: string[] }[] =>
    readdirSync(ASSETS).filter((f) => f.endsWith('.js')).map((file) => ({
        file,
        sources: (JSON.parse(readFileSync(resolve(ASSETS, file + '.map'), 'utf-8')) as { sources: string[] })
            .sources.map((s) => s.replace(/\\/g, '/')),
    }));

const holders = (module: string) => chunks().filter((c) => c.sources.some((s) => s.endsWith(module)));

/** A part a gesture opens: the modules that make it, and the gesture, on /tickets' grid. */
interface Part {
    name: string;
    modules: string[];
    open: (page: Page) => Promise<unknown>;
}

const PARTS: Part[] = [
    {
        name: 'the export',
        // The writers of the two files, and the grid's code that gathers the rows for them.
        modules: ['core/src/data/xlsx.ts', 'core/src/data/csv.ts', 'ui/src/data-grid/grid-export.ts'],
        open: async (page) => {
            const download = page.waitForEvent('download');
            await page.locator('[data-test="grid"] [data-grid-export]').click();
            await page.getByRole('menuitem', { name: 'Excel (.xlsx)', exact: true }).click();
            return download;
        },
    },
    {
        name: 'the column chooser',
        modules: ['ui/src/shared/column-chooser.ts', 'ui/src/data-grid/grid-column-menu.ts'],
        open: async (page) => {
            await page.locator('[data-test="grid"]').getByRole('button', { name: 'Columns', exact: true }).click();
            await expect(page.locator('.pdx-dg-col-menu-list'), 'the column chooser did not open').toBeVisible();
        },
    },
    {
        name: 'the filter popover',
        // The popover, and the grid's code that opens it; what a filter row draws stays with the grid.
        modules: ['ui/src/shared/filter-popover.ts', 'ui/src/data-grid/grid-filter-popover.ts'],
        open: async (page) => {
            await page.locator('[data-test="grid"]').getByRole('button', { name: 'Filter Subject', exact: true }).click();
            await expect(page.getByRole('dialog', { name: 'Subject' }), 'the filter popover did not open').toBeVisible();
        },
    },
];

test('the grid\'s chunk carries none of the parts a gesture opens', () => {
    const grid = holders('ui/src/data-grid/pdx-data-grid.pdx');
    expect(grid.length, 'pdx-data-grid is nowhere in the build: nothing is being measured').toBe(1);
    for (const part of PARTS) {
        for (const module of part.modules) {
            expect(grid[0].sources.some((s) => s.endsWith(module)), `the grid's chunk carries ${module} (${part.name})`).toBe(false);
            // The control: the module is still in the build, or the gesture could not open it at all.
            expect(holders(module).length, `${module} is nowhere in the build (${part.name})`).toBeGreaterThan(0);
        }
    }
});

for (const part of PARTS) {
    test(`${part.name} is ready at idle without a request on first use`, async ({ page }) => {
        const requested: string[] = [];
        page.on('request', r => { if (r.url().endsWith('.js')) requested.push(r.url().split('/').pop()!); });
        await page.goto('/tickets');
        await expect(page.locator('[data-test="grid"] [role="gridcell"]').first()).toBeVisible();
        await page.waitForLoadState('networkidle');
        for (const module of part.modules) {
            expect(holders(module).some(c => requested.includes(c.file)), module).toBe(true);
        }
        requested.length = 0;
        await part.open(page);
        expect(requested).toEqual([]);
    });

    test(`${part.name} loads on first use with Save-Data and is reused without another request`, async ({ page }) => {
        await page.addInitScript(() => Object.defineProperty(navigator, 'connection', { value: { saveData: true } }));
        const files = holders(part.modules[0]).map((c) => c.file);
        expect(files, `${part.modules[0]} is not in exactly one chunk`).toHaveLength(1);
        const requested: string[] = [];
        page.on('request', (r) => { if (r.url().endsWith('.js')) requested.push(r.url().split('/').pop()!); });
        await page.goto('/tickets');
        await expect(page.locator('[data-test="grid"] [role="gridcell"]').first()).toBeVisible();
        await page.waitForLoadState('networkidle');
        expect(requested).not.toContain(files[0]);

        await part.open(page);
        expect(requested.filter(f => f === files[0])).toHaveLength(1);
        await page.mouse.click(10, 10);
        await expect(page.locator('.pdx-dg-col-menu-list, .pdx-dg-fp-title')).not.toBeVisible();
        requested.length = 0;
        await part.open(page);
        expect(requested, `reopening ${part.name} waited for the network`).toEqual([]);
    });
}
