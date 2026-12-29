import { test, expect, hydrated } from './fixture';

test.use({ hasTouch: true, viewport: { width: 390, height: 844 } });

test.beforeEach(async ({ page }) => {
    await page.goto('/components/pdx-signature-pad', { waitUntil: 'domcontentloaded' });
    await hydrated(page);
});

test('touch cancellation restores the canvas without modifying the signed PNG or undo history', async ({ page }) => {
    const demo = page.locator('app-demo-comp-signature-pad-basic');
    const canvas = demo.locator('canvas');
    await canvas.scrollIntoViewIfNeeded();
    const box = (await canvas.boundingBox())!;
    const x = box.x + 30, y = box.y + 35;
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + 75, y + 20, { steps: 6 });
    await page.mouse.up();
    await expect(demo.locator('.demo-stack > p')).toContainText('KB PNG');
    const image = () => canvas.evaluate(el => (el as HTMLCanvasElement).toDataURL());
    const before = await image();
    const pad = demo.locator('pdx-signature-pad');
    const value = () => pad.evaluate(el => (el as HTMLElement & { value: string }).value);
    const signed = await value();
    const session = await page.context().newCDPSession(page);
    try {
        await session.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y: y + 40 }] });
        await session.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: x + 120, y: y + 50 }] });
        await expect.poll(async () => (await image()) !== before).toBe(true);
        await session.send('Input.dispatchTouchEvent', { type: 'touchCancel', touchPoints: [] });
        await expect.poll(async () => (await value()) === signed && (await image()) === before).toBe(true);
        await canvas.press('Control+z');
        await expect(demo.locator('.demo-stack > p')).toContainText('Not signed');
    } finally {
        await session.detach();
    }
});

test('another pointer cannot finish a stroke in progress', async ({ page }) => {
    const demo = page.locator('app-demo-comp-signature-pad-basic');
    const canvas = demo.locator('canvas');
    await canvas.scrollIntoViewIfNeeded();
    const box = (await canvas.boundingBox())!;
    const x = box.x + 30, y = box.y + 30;
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + 60, y + 25, { steps: 4 });
    await page.evaluate(() => new Promise<void>(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))));
    const middle = await canvas.evaluate(el => (el as HTMLCanvasElement).toDataURL());
    await canvas.dispatchEvent('pointermove', { pointerId: 99, pointerType: 'touch', clientX: x + 120, clientY: y + 50 });
    await page.evaluate(() => new Promise<void>(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))));
    expect(await canvas.evaluate(el => (el as HTMLCanvasElement).toDataURL()) === middle).toBe(true);
    await canvas.dispatchEvent('pointerup', { pointerId: 99, pointerType: 'touch' });
    await expect(demo.locator('.demo-stack > p')).toContainText('Not signed');
    await page.mouse.move(x + 105, y);
    await page.mouse.up();
    await expect(demo.locator('.demo-stack > p')).toContainText('KB PNG');
});

test('losing pointer capture discards the draft and allows the next stroke', async ({ page }) => {
    const demo = page.locator('app-demo-comp-signature-pad-basic');
    const canvas = demo.locator('canvas');
    await canvas.scrollIntoViewIfNeeded();
    const box = (await canvas.boundingBox())!;
    const x = box.x + 30, y = box.y + 35;
    await page.mouse.move(x, y);
    const image = () => canvas.evaluate(el => (el as HTMLCanvasElement).toDataURL());
    const empty = await image();
    await page.mouse.down();
    await page.mouse.move(x + 75, y + 20, { steps: 4 });
    await expect.poll(async () => await image() === empty).toBe(false);
    await canvas.evaluate(el => el.addEventListener('pointermove', e => {
        el.releasePointerCapture((e as PointerEvent).pointerId);
    }, { once: true }));
    await page.mouse.move(x + 80, y);
    await page.mouse.move(x + 85, y);
    await page.mouse.up();
    await expect.poll(async () => await image() === empty).toBe(true);
    await expect(demo.locator('.demo-stack > p')).toContainText('Not signed');
    await page.mouse.down();
    await page.mouse.move(x, y, { steps: 5 });
    await page.mouse.up();
    await expect(demo.locator('.demo-stack > p')).toContainText('KB PNG');
});

test.describe('incremental ink', () => {
    test.use({ deviceScaleFactor: 2 });

    test('a batch extends only the tip and release matches the exported PNG at 2x', async ({ page }) => {
        const demo = page.locator('app-demo-comp-signature-pad-basic');
        const canvas = demo.locator('canvas');
        await canvas.scrollIntoViewIfNeeded();
        const box = (await canvas.boundingBox())!;
        const x = box.x + 30, y = box.y + 30;
        await page.mouse.move(x, y);
        await page.mouse.down();
        await page.mouse.move(x + 110, y, { steps: 5 });
        await page.mouse.up();
        const value = () => demo.locator('pdx-signature-pad').evaluate(el => (el as HTMLElement & { value: string }).value);
        const first = await value();
        expect(first).toMatch(/^data:image\/png/);

        await page.mouse.move(x, y + 40);
        await canvas.evaluate(el => el.addEventListener('pointerdown', event => {
            el.dataset.pointer = String((event as PointerEvent).pointerId);
        }, { once: true }));
        await page.mouse.down();
        const work = await canvas.evaluate((el, { x, y }) => {
            const c = el as HTMLCanvasElement;
            const ctx = c.getContext('2d')!;
            const id = Number(c.dataset.pointer);
            const rect = c.getBoundingClientRect.bind(c);
            const line = ctx.lineTo.bind(ctx);
            const clear = ctx.clearRect.bind(ctx);
            const start = c.toDataURL();
            let lines = 0, clears = 0, reads = 0;
            try {
                c.getBoundingClientRect = () => { reads++; return rect(); };
                ctx.lineTo = (x, y) => { lines++; line(x, y); };
                ctx.clearRect = (...args) => { clears++; clear(...args); };
                const sample = (dx: number, dy: number) => new PointerEvent('pointermove', {
                    pointerId: id, buttons: 1, clientX: x + dx, clientY: y + dy,
                });
                for (let i = 0; i < 4; i++) {
                    const event = sample(24 * i + 24, 40);
                    event.getCoalescedEvents = () => [sample(24 * i + 12, 65), event];
                    c.dispatchEvent(event);
                }
                return { lines, clears, reads, visible: start !== c.toDataURL() };
            } finally {
                c.getBoundingClientRect = rect;
                ctx.lineTo = line;
                ctx.clearRect = clear;
            }
        }, { x, y });
        expect(await value() === first).toBe(true);
        await page.mouse.up();
        expect(work).toEqual({ lines: 8, clears: 0, reads: 4, visible: true });
        await expect.poll(async () => await value() !== first).toBe(true);
        const saved = await value();
        expect(await canvas.evaluate(el => (el as HTMLCanvasElement).toDataURL()) === saved).toBe(true);
        await canvas.press('Control+z');
        await expect.poll(value).toBe(first);
    });
});
