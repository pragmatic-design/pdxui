// pdx-data-grid draws its body once per settled load, not once per signal of the load (#1957).
//
// Each run of the grid's effect scheduled a frame of its own that emptied the body and drew it again:
// a reload went loading → rows → not loading, each a run, and the rows on screen were thrown away and
// drawn again while nothing in them had changed yet. A row menu opened during the load lost its button.
// Counted here in a browser: each clear of the body that takes rows with it.
import { test, expect, type Page } from './contracts/fixture';
import { openPage } from './contracts/measure';

type Api = {
    pending(): number; answer(): void; rows(): number; loading(): boolean;
    resetCount(): void; clears(): number; sameFirstRow(): boolean; reload(): void; sortDesc(): void; applyView(): void;
};
async function open(page: Page): Promise<void> {
    await openPage(page, '/gotchas.html?case=grid-rebuilds');
    await page.waitForFunction(() => (window as unknown as { __gotcha: Api }).__gotcha.pending() > 0);
    await page.evaluate(() => (window as unknown as { __gotcha: Api }).__gotcha.answer());
    await page.waitForFunction(() => (window as unknown as { __gotcha: Api }).__gotcha.rows() === 5);
    await settle(page);
}

/** Three frames: every frame the effects scheduled has run. */
async function settle(page: Page): Promise<void> {
    await page.evaluate(() => new Promise<void>((r) => {
        let n = 3;
        const step = () => (--n <= 0 ? r() : requestAnimationFrame(step));
        requestAnimationFrame(step);
    }));
}

const call = (page: Page, name: keyof Api) =>
    page.evaluate((n) => ((window as unknown as { __gotcha: Record<string, () => unknown> }).__gotcha[n])(), name);

test.describe('pdx-data-grid body redraws', () => {
    test('a reload keeps the rows on screen while it loads, then draws them once', async ({ page }) => {
        await open(page);
        await call(page, 'resetCount');
        await call(page, 'reload');
        await page.waitForFunction(() => (window as unknown as { __gotcha: Api }).__gotcha.pending() > 0);
        await settle(page);
        expect(await call(page, 'loading'), 'the reload is not loading: the case measures nothing').toBe(true);
        expect(await call(page, 'clears'), 'the body was cleared while only the loading state changed').toBe(0);
        expect(await call(page, 'sameFirstRow'), 'the first row was replaced while loading').toBe(true);

        await call(page, 'answer');
        await page.waitForFunction(() => !(window as unknown as { __gotcha: Api }).__gotcha.loading());
        await settle(page);
        expect(await call(page, 'clears'), 'one settled load, one redraw').toBe(1);
        expect(await call(page, 'rows')).toBe(5);
    });

    test('a sort draws its rows once', async ({ page }) => {
        await open(page);
        await call(page, 'resetCount');
        await call(page, 'sortDesc');
        await page.waitForFunction(() => (window as unknown as { __gotcha: Api }).__gotcha.pending() > 0);
        await settle(page);
        await call(page, 'answer');
        await page.waitForFunction(() => !(window as unknown as { __gotcha: Api }).__gotcha.loading());
        await settle(page);
        expect(await call(page, 'clears'), 'a sort redrew the body more than once').toBe(1);
        expect(await call(page, 'rows')).toBe(5);
    });

    // A saved view put back changes the columns at once and the rows when its sort has loaded: two
    // draws, each for something the body shows, and no more.
    test('a view put back draws the body for its columns, then for its rows', async ({ page }) => {
        await open(page);
        await call(page, 'resetCount');
        await call(page, 'applyView');
        await page.waitForFunction(() => (window as unknown as { __gotcha: Api }).__gotcha.pending() > 0);
        await settle(page);
        expect(await call(page, 'clears'), 'the new column order is not drawn while the rows load').toBe(1);
        await call(page, 'answer');
        await page.waitForFunction(() => !(window as unknown as { __gotcha: Api }).__gotcha.loading());
        await settle(page);
        expect(await call(page, 'clears'), 'a view redrew the body more than its columns and rows ask').toBe(2);
        expect(await call(page, 'rows')).toBe(5);
    });
});
