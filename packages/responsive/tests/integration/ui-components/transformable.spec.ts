// createTransformable (#1708), driven by real pointer events against rects a browser computed.
//
// The unit tests in core (`transformable.test.ts`) cover the keyboard, the bounds, the grid and the
// history in happy-dom, which lays nothing out. The pointer is measured here: where the surface is,
// where a handle sits, how a drag maps to surface coordinates, and that a snap draws its guide.
// The page (`transformable.html`) puts the surface's padding box at (101, 81) of the viewport: left
// 100 and top 80, plus a 1 px border. Item A starts at { x: 40, y: 40, width: 120, height: 80 }, item B
// at { x: 300, y: 200, width: 100, height: 60 }.
import { test, expect, type Page } from './contracts/fixture';
import { openPage } from './contracts/measure';

interface Rect { x: number; y: number; width: number; height: number; rotation?: number }
interface Harness {
    rect(test: string): Rect;
    selection(): string[];
    guides(): { axis: string; left: string; top: string }[];
    commits: { test: string; rect: Rect }[][];
    undo(): boolean;
    frame(): Promise<void>;
}
declare global {
    interface Window { __tf: Harness }
}

const ORIGIN = { x: 101, y: 81 };

async function open(page: Page, query = ''): Promise<void> {
    await openPage(page, `/transformable.html${query}`);
}

/** Press at `from`, walk to `to` in steps, one frame after each, and leave the button down. */
async function drag(page: Page, from: { x: number; y: number }, to: { x: number; y: number }, steps = 8): Promise<void> {
    await page.mouse.move(from.x, from.y);
    await page.mouse.down();
    for (let i = 1; i <= steps; i++) {
        await page.mouse.move(from.x + ((to.x - from.x) * i) / steps, from.y + ((to.y - from.y) * i) / steps);
        await page.evaluate(() => window.__tf.frame());
    }
}

const rect = (page: Page, t: string) => page.evaluate((x) => window.__tf.rect(x), t);

test.describe('createTransformable, dragged for real', () => {
    test('a click selects an item and draws its eight handles where its corners and edges are', async ({ page }) => {
        await open(page);
        await page.mouse.click(ORIGIN.x + 100, ORIGIN.y + 80);
        expect(await page.evaluate(() => window.__tf.selection())).toEqual(['a']);
        const se = await page.locator('.pdx-transform-handle[data-handle="se"]').boundingBox();
        expect(se, 'no south-east handle').not.toBeNull();
        // The handle is centred on the corner: (40 + 120, 40 + 80) from the surface's corner.
        expect(se!.x + se!.width / 2).toBeCloseTo(ORIGIN.x + 160, 0);
        expect(se!.y + se!.height / 2).toBeCloseTo(ORIGIN.y + 120, 0);
        await expect(page.locator('.pdx-transform-handle')).toHaveCount(9); // eight and the rotation one
    });

    test('dragging the south-east handle by 50 px grows the rect by 50 px', async ({ page }) => {
        await open(page);
        await page.mouse.click(ORIGIN.x + 100, ORIGIN.y + 80);
        const corner = { x: ORIGIN.x + 160, y: ORIGIN.y + 120 };
        await drag(page, corner, { x: corner.x + 50, y: corner.y + 30 });
        await page.mouse.up();
        const r = await rect(page, 'a');
        expect(Math.abs(r.width - 170), `width ${r.width}`).toBeLessThanOrEqual(1);
        expect(Math.abs(r.height - 110), `height ${r.height}`).toBeLessThanOrEqual(1);
        expect(r.x).toBe(40);
        expect(r.y).toBe(40);
        // The caller rendered it: the element's box is the rect.
        const box = await page.locator('[data-test="a"]').boundingBox();
        expect(Math.abs(box!.width - r.width)).toBeLessThanOrEqual(1);
        expect(await page.evaluate(() => window.__tf.commits.length)).toBe(1);
    });

    test('a move snaps to an aligned edge and draws a guide there, and the guide goes on release', async ({ page }) => {
        await open(page);
        const from = { x: ORIGIN.x + 100, y: ORIGIN.y + 80 };
        // A's right edge from 160 to 297: 3 px short of B's left edge at 300.
        await drag(page, from, { x: from.x + 137, y: from.y });
        expect(await page.evaluate(() => window.__tf.guides())).toContainEqual({ axis: 'x', left: '300px', top: '' });
        expect((await rect(page, 'a')).x, 'the right edge did not snap to 300').toBe(180);
        const guide = await page.locator('.pdx-transform-guide[data-axis="x"]').first().boundingBox();
        expect(guide!.x).toBeCloseTo(ORIGIN.x + 300, 0);
        await page.mouse.up();
        expect(await page.evaluate(() => window.__tf.guides())).toEqual([]);
        expect((await rect(page, 'a')).x).toBe(180);
    });

    test('control — a move far from any edge draws no guide', async ({ page }) => {
        await open(page);
        const from = { x: ORIGIN.x + 100, y: ORIGIN.y + 80 };
        await drag(page, from, { x: from.x + 37, y: from.y + 13 });
        expect(await page.evaluate(() => window.__tf.guides())).toEqual([]);
        await page.mouse.up();
        expect(await rect(page, 'a')).toMatchObject({ x: 77, y: 53 });
    });

    test('the rotation handle, dragged to the right of the centre, turns the item 90 degrees', async ({ page }) => {
        await open(page);
        await page.mouse.click(ORIGIN.x + 100, ORIGIN.y + 80);
        const knob = await page.locator('.pdx-transform-handle[data-handle="rotate"]').boundingBox();
        const centre = { x: ORIGIN.x + 100, y: ORIGIN.y + 80 };
        await drag(page, { x: knob!.x + knob!.width / 2, y: knob!.y + knob!.height / 2 }, { x: centre.x + 90, y: centre.y });
        await page.mouse.up();
        const r = await rect(page, 'a');
        expect(r.rotation).toBeCloseTo(90, 0);
        expect(r).toMatchObject({ x: 40, y: 40, width: 120, height: 80 });
        // The frame turns with it: rotated a quarter, its box is 80 wide and 120 tall.
        const frame = await page.locator('.pdx-transform-frame').boundingBox();
        expect(Math.round(frame!.width)).toBe(80);
        expect(Math.round(frame!.height)).toBe(120);
    });

    test('a drag on the empty surface selects what the lasso touches', async ({ page }) => {
        await open(page);
        await drag(page, { x: ORIGIN.x + 10, y: ORIGIN.y + 10 }, { x: ORIGIN.x + 320, y: ORIGIN.y + 220 });
        await expect(page.locator('.pdx-transform-lasso')).toHaveCount(1);
        await page.mouse.up();
        await expect(page.locator('.pdx-transform-lasso')).toHaveCount(0);
        expect((await page.evaluate(() => window.__tf.selection())).sort()).toEqual(['a', 'b']);
    });

    test('a drag is one history entry, and undo puts the item back', async ({ page }) => {
        await open(page);
        const from = { x: ORIGIN.x + 100, y: ORIGIN.y + 80 };
        await drag(page, from, { x: from.x + 37, y: from.y + 13 });
        await page.mouse.up();
        expect(await page.evaluate(() => window.__tf.undo())).toBe(true);
        expect(await rect(page, 'a')).toMatchObject({ x: 40, y: 40 });
        const box = await page.locator('[data-test="a"]').boundingBox();
        expect(box!.x).toBeCloseTo(ORIGIN.x + 40, 0);
    });

    test('Escape during a drag puts the item back and records nothing', async ({ page }) => {
        await open(page);
        const from = { x: ORIGIN.x + 100, y: ORIGIN.y + 80 };
        await drag(page, from, { x: from.x + 37, y: from.y + 13 });
        await page.keyboard.press('Escape');
        await page.mouse.up();
        expect(await rect(page, 'a')).toMatchObject({ x: 40, y: 40 });
        expect(await page.evaluate(() => window.__tf.commits.length)).toBe(0);
    });

    test('a drag stops at the edge of a bounds rect', async ({ page }) => {
        // A box from (20, 30), 300 by 200: its right edge is at x 320 of the surface.
        await open(page, '?bounds=20,30,300,200');
        const from = { x: ORIGIN.x + 100, y: ORIGIN.y + 80 };
        await drag(page, from, { x: from.x + 400, y: from.y });
        await page.mouse.up();
        const r = await rect(page, 'a');
        expect(r.x + r.width, `right edge at ${r.x + r.width}`).toBe(320);
        const box = await page.locator('[data-test="a"]').boundingBox();
        expect(box!.x + box!.width).toBeCloseTo(ORIGIN.x + 320, 0);
    });

    test('a second pointer during a drag puts the item back and records nothing', async ({ page }) => {
        await open(page);
        const from = { x: ORIGIN.x + 100, y: ORIGIN.y + 80 };
        await drag(page, from, { x: from.x + 37, y: from.y + 13 });
        expect(await rect(page, 'a'), 'the first pointer did not drag').toMatchObject({ x: 77, y: 53 });
        // A second finger: another pointerId, as a pinch begins. The mouse is the first pointer.
        const taken = await page.evaluate(({ x, y }) => {
            const e = new PointerEvent('pointerdown', { pointerId: 7, pointerType: 'touch', isPrimary: false, button: 0, clientX: x, clientY: y, bubbles: true, cancelable: true });
            document.querySelector('[data-test="a"]')!.dispatchEvent(e);
            return e.defaultPrevented;
        }, { x: from.x + 60, y: from.y });
        expect(taken, 'the second pointer was taken: a pinch above would not get it').toBe(false);
        expect(await rect(page, 'a')).toMatchObject({ x: 40, y: 40 });
        await page.mouse.up();
        expect(await rect(page, 'a')).toMatchObject({ x: 40, y: 40 });
        expect(await page.evaluate(() => window.__tf.commits.length)).toBe(0);
        expect(await page.evaluate(() => window.__tf.undo())).toBe(false);
    });
});
