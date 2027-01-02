/**
 * Four things a list of known defects said to write another way, written as they are meant to be, in
 * Chromium: a table is the HTML parser's, and what a page shows is a browser's.
 *
 * The list: a loop inside `<table>` (use a grid of divs), an import over several lines in a `.pdx`
 * (put it on one), a spread of a signal (use `.slice()`), and `import` inside `<pre><code>` in a
 * template (do not write it). A fifth, a conditional around slotted content, turned out to work and
 * is held by if-slot.spec.ts. Each case here is one of the four: the ones that pass leave the list
 * with this test as their guard, and one that fails is a defect to fix, not a way to write around it.
 *
 * The fixture, `tests/fixtures/old-workarounds/`, is a page of its own served by the dev server.
 */
import { test, expect } from './fixture';

const FIXTURE = '/tests/fixtures/old-workarounds/index.html';

test.beforeEach(async ({ page }) => {
    await page.goto(FIXTURE);
    await page.waitForFunction(() => (window as unknown as { __workarounds?: { ready: boolean } }).__workarounds?.ready === true);
});

test.describe('a loop inside a table', () => {
    test('puts each row in the table\'s body, its cells under the headers', async ({ page }) => {
        const rows = page.locator('#people > tbody > tr.row');
        await expect(rows).toHaveCount(2);
        await expect(rows.nth(0).locator('td')).toHaveText(['Ada', '36']);
        // A row the parser had thrown out of the table would be laid out as text, not as a row.
        const shape = await page.locator('#people').evaluate((table) => {
            const row = table.querySelector('tr.row')!;
            const [name, age] = [...row.querySelectorAll('td')].map((td) => td.getBoundingClientRect());
            const [nameHead, ageHead] = [...table.querySelectorAll('th')].map((th) => th.getBoundingClientRect());
            return {
                display: getComputedStyle(row).display,
                parent: row.parentElement!.tagName,
                nameUnderItsHeader: Math.abs(name.left - nameHead.left) < 1,
                ageUnderItsHeader: Math.abs(age.left - ageHead.left) < 1,
                outside: document.querySelectorAll('tr.row').length - table.querySelectorAll('tr.row').length,
            };
        });
        expect(shape).toEqual({ display: 'table-row', parent: 'TBODY', nameUnderItsHeader: true, ageUnderItsHeader: true, outside: 0 });
    });

    test('adds a row and reorders the rows inside the body', async ({ page }) => {
        await page.locator('.add').click();
        await expect(page.locator('#people > tbody > tr.row')).toHaveCount(3);
        await page.locator('.reverse').click();
        await expect(page.locator('#people > tbody > tr.row .name')).toHaveText(['New', 'Bo', 'Ada']);
    });
});

test('an import over several lines brings both names', async ({ page }) => {
    await expect(page.locator('.sum')).toHaveText('twice the rows: 4');
    await page.locator('.add').click();
    await expect(page.locator('.sum')).toHaveText('twice the rows: 6');
});

test('a spread of a signal reads it, and follows it', async ({ page }) => {
    await expect(page.locator('.copy')).toHaveText('2');
    await page.locator('.add').click();
    await expect(page.locator('.copy')).toHaveText('3');
});

test('`import` inside <pre><code> is text the page shows', async ({ page }) => {
    await expect(page.locator('.code')).toHaveText(`import { signal } from '@pdxui/core';\nconst count = signal(0);`);
});
