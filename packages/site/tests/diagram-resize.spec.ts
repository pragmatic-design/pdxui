import { test, expect, hydrated, type Page } from './fixture';

async function board(page: Page) {
    await page.goto('/infra/drag', { waitUntil: 'domcontentloaded' });
    await hydrated(page);
    const demo = page.locator('app-demo-infra-drag-editor');
    const svg = demo.locator('svg[aria-label="Order flow"]');
    await svg.evaluate(el => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
    const button = (name: string) => demo.getByRole('button', { name, exact: true });
    const grip = (corner: string) => svg.locator('[data-resize="' + corner + '"]');
    const node = svg.locator('[data-node="check"]');
    const read = () => svg.evaluate(el => {
        const node = el.querySelector<SVGGElement>('[data-node="check"]')!;
        const box = node.getBBox();
        const p = node.transform.baseVal.getItem(0).matrix;
        const path = (id: string) => el.querySelector<SVGPathElement>('[data-link="' + id + '"]')!;
        const a = path('submit'), b = path('deliver');
        const tip = a.getPointAtLength(a.getTotalLength()), start = b.getPointAtLength(0);
        const text = el.querySelector<SVGTextElement>('[data-link-label="deliver"]')!.transform.baseVal.getItem(0).matrix;
        return {
            x: p.e, y: p.f, w: box.width, h: box.height,
            inX: tip.x, inY: tip.y, outX: start.x, outY: start.y,
            labelX: text.e, labelY: text.f,
        };
    });
    return { svg, button, grip, node, read };
}

test('resize around a fixed corner with live connectors, cancellation and one undo', async ({ page }) => {
    const { button, grip, node, read } = await board(page);
    await button('Zoom in').click();
    await node.click();
    const before = await read();
    const handle = grip('nw');
    await expect(handle).toBeVisible();
    const rect = (await handle.boundingBox())!;
    const x = rect.x + rect.width / 2, y = rect.y + rect.height / 2;
    const drag = async () => {
        await page.mouse.move(x, y);
        await page.mouse.down();
        for (const delta of [30, 16, 40]) {
            await page.mouse.move(x - delta, y - delta, { steps: 2 });
            const now = await read();
            expect(now.w).toBeGreaterThan(before.w);
            expect(now.h).toBeGreaterThan(before.h);
            expect(now.x + now.w).toBe(before.x + before.w);
            expect(now.y + now.h).toBe(before.y + before.h);
            expect(now.inX).toBe(now.x);
            expect(now.inY).toBe(now.y + now.h / 2);
            expect(now.outX).toBe(now.x + now.w);
            expect(now.outY).toBe(now.inY);
            expect(now.labelY).toBeCloseTo((now.outY + before.outY) / 2);
            await expect(button('Undo')).toBeDisabled();
        }
    };
    await drag();
    await page.keyboard.press('Escape');
    await page.mouse.up();
    await expect.poll(read).toEqual(before);
    await expect(button('Undo')).toBeDisabled();
    await drag();
    const preview = await read();
    await page.mouse.up();
    await expect.poll(read).toEqual(preview);
    await button('Undo').click();
    await expect(button('Undo')).toBeDisabled();
    await expect.poll(read).toEqual(before);
    await button('Redo').click();
    await expect.poll(read).toEqual(preview);
});

test('resize by keyboard, keep focus, and hide handles on a multiple selection', async ({ page }) => {
    const { svg, node, grip, read } = await board(page);
    await node.click();
    const corner = grip('se');
    await expect(corner).toHaveAccessibleName(/Resize Check/);
    const before = await read();
    await corner.press('ArrowRight');
    await expect(corner).toBeFocused();
    await expect.poll(read).toMatchObject({ w: before.w + 8, outX: before.outX + 8, labelX: before.labelX + 4 });
    const wider = await read();
    expect(wider.w).toBe(before.w + 8);
    expect(wider.outX).toBe(before.outX + 8);
    expect(wider.labelX).toBe(before.labelX + 4);
    await page.keyboard.press('ArrowDown');
    await expect.poll(async () => (await read()).h).toBe(before.h + 8);
    await svg.locator('[data-node="order"]').click({ modifiers: ['Shift'] });
    await expect(svg.locator('[data-resize]')).toHaveCount(0);
});

test('the handles follow an uncommitted move and a lost pointer restores the shape', async ({ page }) => {
    const { node, grip, button, read } = await board(page);
    await node.click();
    const before = await read();
    const corner = grip('ne');
    const card = (await node.boundingBox())!;
    const x = card.x + card.width / 2, y = card.y + card.height / 2;
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + 24, y + 32, { steps: 3 });
    // Playwright's SVG boundingBox includes half the stroke outside the geometric edge.
    // The corner sits on the centre of the stroke, as does the port.
    const moved = await node.evaluate(el => {
        const { x, y, width } = el.getBoundingClientRect();
        return { x, y, width };
    });
    expect(moved.x).toBeGreaterThan(card.x);
    const gripBox = (await corner.boundingBox())!;
    expect(gripBox.x + gripBox.width / 2).toBeCloseTo(moved.x + moved.width, 1);
    expect(gripBox.y + gripBox.height / 2).toBeCloseTo(moved.y, 1);
    await page.keyboard.press('Escape');
    await page.mouse.up();
    await expect.poll(read).toEqual(before);
    await expect(node).toHaveAttribute('aria-pressed', 'true');
    const rect = (await corner.boundingBox())!;
    await page.mouse.move(rect.x + rect.width / 2, rect.y + rect.height / 2);
    await page.mouse.down();
    await page.mouse.move(rect.x + 44, rect.y - 22);
    await expect.poll(async () => (await read()).w).toBeGreaterThan(before.w);
    await page.evaluate(() => window.dispatchEvent(new Event('blur')));
    await page.mouse.up();
    await expect.poll(read).toEqual(before);
    await expect(button('Undo')).toBeDisabled();
    await node.press('Escape');
    await expect(node).toHaveAttribute('aria-pressed', 'false');
    await expect(corner).toHaveCount(0);
});

test.describe('touch handles', () => {
    test.use({ hasTouch: true, viewport: { width: 390, height: 844 } });

    for (const dir of ['ltr', 'rtl']) {
        test('touch resize respects zoom, minimum size and cancellation in ' + dir, async ({ page }) => {
            await page.emulateMedia({ reducedMotion: 'reduce' });
            const { svg, button, node, grip, read } = await board(page);
            await svg.evaluate((el, direction) => el.setAttribute('dir', direction), dir);
            await node.tap();
            const handle = grip('se');
            const width = async () => (await handle.boundingBox())!.width;
            await expect.poll(width).toBeGreaterThanOrEqual(24);
            await button('Zoom in').tap();
            await expect.poll(width).toBeCloseTo(26, 0);
            await handle.scrollIntoViewIfNeeded();
            const rect = (await handle.boundingBox())!;
            const x = rect.x + rect.width / 2, y = rect.y + rect.height / 2;
            const touch = await page.context().newCDPSession(page);
            const before = await read();
            try {
                for (const cancel of [true, false]) {
                    await touch.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
                    await touch.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: x - 60, y: y - 45 }] });
                    await expect.poll(read).toMatchObject({ w: 72, h: 40, x: before.x, y: before.y });
                    const now = await read();
                    expect(now.outX).toBe(now.x + 72);
                    expect(now.outY).toBe(now.y + 20);
                    await touch.send('Input.dispatchTouchEvent', { type: cancel ? 'touchCancel' : 'touchEnd', touchPoints: [] });
                    if (cancel) await expect.poll(read).toEqual(before);
                    else {
                        await button('Undo').tap();
                        await expect.poll(read).toEqual(before);
                    }
                    await expect(button('Undo')).toBeDisabled();
                }
            } finally {
                await touch.detach();
            }
        });
    }
});
