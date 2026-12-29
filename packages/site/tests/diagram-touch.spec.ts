import { test, expect, hydrated, type Page } from './fixture';

test.use({ hasTouch: true, viewport: { width: 390, height: 844 } });

async function open(page: Page, editor: boolean, dir = 'ltr') {
    await page.goto('/infra/drag', { waitUntil: 'domcontentloaded' });
    await hydrated(page);
    const demo = page.locator('app-demo-infra-drag-' + (editor ? 'editor' : 'diagram'));
    await demo.evaluate((el, direction) => el.setAttribute('dir', direction), dir);
    const svg = demo.locator(editor ? 'svg[aria-label="Order flow"]' : 'svg[data-release]');
    await svg.evaluate(el => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
    const bounds = (await svg.boundingBox())!;
    const touch = await page.context().newCDPSession(page);
    const gesture = (type: 'touchStart' | 'touchMove' | 'touchCancel' | 'touchEnd', ...points: number[][]) =>
        touch.send('Input.dispatchTouchEvent', {
            type, touchPoints: points.map(([x, y], i) => ({ id: i + 1, x, y })),
        });
    const view = () => svg.getAttribute('viewBox');
    const button = (name: string) => demo.getByRole('button', { name, exact: true });
    const node = svg.locator(editor ? '[data-node="check"]' : '[data-node="review"]');
    return { svg, demo, touch, gesture, view, bounds, button, node };
}

for (const editor of [false, true]) {
    const name = editor ? 'editor' : 'viewer';
    for (const dir of ['ltr', 'rtl']) {
        test(name + ' pans and zooms about the moving midpoint without editing in ' + dir, async ({ page }) => {
            const { svg, node, view, bounds, gesture, button, touch } = await open(page, editor, dir);
            const start = await view();
            const x = Math.round(bounds.x + bounds.width * 0.42), y = Math.round(bounds.y + 48);
            const camera = () => svg.evaluate((el, [x, y]) => {
                const m = (el as SVGSVGElement).getScreenCTM()!;
                const p = new DOMPoint(x, y).matrixTransform(m.inverse());
                return { scale: m.a, left: m.e, top: m.f, x: p.x, y: p.y };
            }, [x, y]);
            const before = await camera();
            const transform = await node.getAttribute('transform');
            try {
                for (const cancel of [true, false]) {
                    await gesture('touchStart', [x - 40, y], [x + 40, y]);
                    await gesture('touchMove', [x - 20, y + 24], [x + 60, y + 24]);
                    await expect.poll(view).not.toEqual(start);
                    const pan = await camera();
                    expect(pan.scale).toBeCloseTo(before.scale, 3);
                    expect(pan.left - before.left).toBeCloseTo(20, 0);
                    expect(pan.top - before.top).toBeCloseTo(24, 0);
                    await gesture('touchMove', [x - 60, y + 36], [x + 100, y + 36]);
                    await expect.poll(async () => (await camera()).scale / before.scale).toBeCloseTo(2, 2);
                    const after = await camera();
                    expect(after.left + before.x * after.scale).toBeCloseTo(x + 20, 0);
                    expect(after.top + before.y * after.scale).toBeCloseTo(y + 36, 0);
                    expect(await node.getAttribute('transform')).toBe(transform);
                    await gesture(cancel ? 'touchCancel' : 'touchEnd');
                    if (cancel) await expect.poll(view).toBe(start);
                    else expect(await view()).not.toBe(start);
                    await expect(button('Undo')).toBeDisabled();
                }
                await button('Fit').tap();
                await expect.poll(view).toBe(start);
                const final = (await svg.boundingBox())!;
                expect(final.x).toBeGreaterThanOrEqual(0);
                expect(final.x + final.width).toBeLessThanOrEqual(390);
                expect(await svg.evaluate(el => el.parentElement!.scrollWidth <= el.parentElement!.clientWidth)).toBe(true);
            } finally {
                await touch.detach();
            }
        });
    }
}

for (const resize of [false, true]) {
    test('a second finger cancels an active ' + (resize ? 'resize' : 'drag') + ' before navigating', async ({ page }) => {
        const { svg, node, gesture, touch, button, view } = await open(page, true);
        await node.tap();
        const active = resize ? svg.locator('[data-resize="se"]') : node;
        const box = (await active.boundingBox())!;
        const x = box.x + box.width / 2, y = box.y + box.height / 2;
        const geometry = () => svg.locator('[data-link="deliver"]').getAttribute('d');
        const before = await geometry(), start = await view();
        try {
            await gesture('touchStart', [x, y]);
            await gesture('touchMove', [x + 18, y + 18]);
            await expect.poll(geometry).not.toBe(before);
            await gesture('touchStart', [x + 18, y + 18], [x - 65, y - 60]);
            await gesture('touchMove', [x + 36, y + 28], [x - 70, y - 65]);
            await expect.poll(geometry).toBe(before);
            await expect.poll(view).not.toBe(start);
            await gesture('touchEnd');
            await expect(button('Undo')).toBeDisabled();
            await button('Fit').tap();
            await node.press('ArrowDown');
            await expect(button('Undo')).toBeEnabled();
            await button('Undo').tap();
            await expect.poll(geometry).toBe(before);
        } finally {
            await touch.detach();
        }
    });
}

test('one finger on the background scrolls the page without moving the camera', async ({ page }) => {
    const { bounds, svg, view, touch, gesture } = await open(page, true);
    const start = await view();
    const top = async () => (await svg.boundingBox())!.y;
    const x = bounds.x + 42, y = bounds.y + 90;
    try {
        await gesture('touchStart', [x, y]);
        await gesture('touchMove', [x, y - 56]);
        await gesture('touchEnd');
        await expect.poll(top).toBeLessThan(bounds.y - 5);
        expect(await view()).toBe(start);
    } finally {
        await touch.detach();
    }
});

test('the editor fills its host and separates the corner targets on a 320px phone', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 800 });
    const { svg, node, touch } = await open(page, true);
    await touch.detach();
    await node.tap();
    const geometry = () => svg.evaluate(el => {
        const height = el.getBoundingClientRect().height;
        const host = el.parentElement!.clientHeight;
        const corner = (id: string) => el.querySelector('[data-resize="' + id + '"]')!.getBoundingClientRect();
        const text = el.querySelector<SVGTextElement>('[data-node="check"] text')!;
        return {
            gap: corner('se').top - corner('ne').bottom,
            height, host, font: parseFloat(getComputedStyle(text).fontSize) * text.getScreenCTM()!.a,
        };
    });
    const initial = await geometry();
    expect.soft(initial.height).toBeCloseTo(initial.host, 0);
    expect.soft(initial.gap).toBeGreaterThanOrEqual(0);
    expect.soft(initial.font).toBeGreaterThanOrEqual(12);
    const before = await svg.getAttribute('viewBox');
    await page.setViewportSize({ width: 800, height: 420 });
    await expect.poll(async () => {
        const { height, host } = await geometry();
        return Math.abs(height - host);
    }).toBeLessThan(1);
    expect(await svg.getAttribute('viewBox')).toBe(before);
});

test('repeated scene changes leave one camera update per sample and Escape restores the original view', async ({ page }) => {
    const { svg, view, node, button, touch } = await open(page, true);
    await touch.detach();
    await node.tap();
    for (let i = 0; i < 3; i++) {
        await button('Duplicate').tap();
        await button('Undo').tap();
    }
    const initial = await view();
    const counts = await svg.evaluate(el => {
        const obs = new MutationObserver(() => {});
        obs.observe(el, { attributes: true, attributeFilter: ['viewBox'] });
        const pair = (type: string, gap: number, outside = false) => {
            const touches = [el, outside ? document.body : el].map((target, i) => new Touch({
                identifier: i, clientX: 120 + i * gap, clientY: 210, target,
            }));
            return el.dispatchEvent(new TouchEvent(type, { touches, cancelable: true, bubbles: true }));
        };
        const unrelated = pair('touchstart', 70, true);
        const own = pair('touchstart', 70);
        pair('touchmove', 100);
        const changes = obs.takeRecords().length;
        obs.disconnect();
        return { unrelated, own, changes };
    });
    expect(counts).toEqual({ unrelated: true, own: false, changes: 1 });
    expect(await view()).not.toBe(initial);
    await page.keyboard.press('Escape');
    await expect.poll(view).toBe(initial);
    await expect(node).toHaveAttribute('aria-pressed', 'true');
    await expect(button('Undo')).toBeDisabled();
});
