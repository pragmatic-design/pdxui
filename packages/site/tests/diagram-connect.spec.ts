import { test, expect, hydrated, type Locator, type Page } from './fixture';

async function setup(page: Page) {
    await page.goto('/infra/drag', { waitUntil: 'domcontentloaded' });
    await hydrated(page);
    const demo = page.locator('app-demo-infra-drag-editor');
    const svg = demo.locator('svg[aria-label="Order flow"]');
    const button = (name: string) => demo.getByRole('button', { name, exact: true });
    const output = button('Order output');
    const input = button('Step 1 input');
    await button('Add step').click();
    await expect(output).toBeVisible();
    await svg.evaluate(el => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
    return { svg, output, input, button, links: svg.locator('[data-link]'), preview: svg.locator('[data-connection-preview]') };
}

async function centre(el: Locator) {
    const b = (await el.boundingBox())!;
    return { x: b.x + b.width / 2, y: b.y + b.height / 2, size: b.width };
}

test('preview, cancel, snap and commit one connection at zoom without moving the steps', async ({ page }) => {
    const { svg, output, input, button, links, preview } = await setup(page);
    await button('Zoom in').click();
    const from = await centre(output), to = await centre(input);
    expect(from.size).toBeGreaterThanOrEqual(24);
    const node = svg.locator('[data-node="order"]');
    const original = await node.getAttribute('transform');
    for (const cancel of [true, false]) {
        await page.mouse.move(from.x, from.y);
        await page.mouse.down();
        for (const fraction of [0.6, 0.2, 0.8]) {
            const x = Math.round(from.x + (to.x - from.x) * fraction);
            const y = Math.round(from.y + (to.y - from.y) * fraction);
            await page.mouse.move(x, y, { steps: 2 });
            const line = await preview.evaluate(el => {
                const p = el as SVGPathElement;
                return [0, p.getTotalLength()].map(t => {
                    const point = p.getPointAtLength(t).matrixTransform(p.getScreenCTM()!);
                    return [point.x, point.y];
                });
            });
            expect(line[0][0]).toBeCloseTo(from.x, 1);
            expect(line[0][1]).toBeCloseTo(from.y, 1);
            expect(line[1][0]).toBeCloseTo(x, 1);
            expect(line[1][1]).toBeCloseTo(y, 1);
        }
        await page.mouse.move(to.x + 3, to.y - 3);
        await expect(input).toHaveAttribute('data-target', '');
        await expect(links).toHaveCount(2);
        if (cancel) await page.keyboard.press('Escape');
        await page.mouse.up();
        await expect(preview).toHaveCount(0);
        await expect(links).toHaveCount(cancel ? 2 : 3);
        await expect(node).toHaveAttribute('transform', original!);
    }
    await button('Undo').click();
    await expect(links).toHaveCount(2);
    await expect(input).toBeVisible();
    await button('Redo').click();
    await expect(links).toHaveCount(3);
});

test('connect from the keyboard, reject self and duplicate edges, and keep focus', async ({ page }) => {
    const { button, output, input, links } = await setup(page);
    await output.press('Enter');
    await expect(output).toHaveAttribute('aria-pressed', 'true');
    await button('Order input').focus();
    await expect(button('Order input')).toHaveAttribute('aria-disabled', 'true');
    await button('Order input').press('Enter');
    await expect(button('Order input')).not.toHaveAttribute('aria-disabled', 'true');
    await expect(links).toHaveCount(2);
    await output.press('Space');
    await button('Check input').focus();
    await expect(button('Check input')).toHaveAttribute('aria-disabled', 'true');
    await button('Check input').press('Space');
    await expect(links).toHaveCount(2);
    await output.press('Enter');
    await input.press('Escape');
    await expect(output).toBeFocused();
    await expect(output).toHaveAttribute('aria-pressed', 'false');
    // Losing the overlay here also loses the browser's focus and accessibility tree.
    const retained = await input.elementHandle();
    await output.press('Space');
    await input.focus();
    await input.evaluate(el => el.addEventListener('blur', () => el.setAttribute('data-detached', ''), { once: true }));
    await page.keyboard.press('Enter');
    expect(await retained!.evaluate(el => el.isConnected && !el.hasAttribute('data-detached'))).toBe(true);
    await expect(input).toBeFocused();
    await expect(links).toHaveCount(3);
    await input.press('Control+z');
    await expect(links).toHaveCount(2);
});

test('Select several keeps both ends of a shared arrow attached until drop or Escape', async ({ page }) => {
    const { svg, button } = await setup(page);
    const demo = page.locator('app-demo-infra-drag-editor');
    await demo.locator('pdx-switch').click();
    await button('Zoom in').click();
    await svg.evaluate(el => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
    // Add step selected the new node. Clear that selection before picking the pair.
    const order = svg.locator('[data-node="order"]');
    const check = svg.locator('[data-node="check"]');
    await order.press('Escape');
    await order.click();
    await check.click();
    const selected = svg.locator('[data-node][aria-pressed="true"]');
    await expect(selected).toHaveCount(2);
    const start = await centre(check);
    const paths = () => svg.locator('[data-link]').evaluateAll(lines => lines.map(line => line.getAttribute('d')));
    const original = await paths();
    const ship = await centre(button('Ship input'));
    for (const cancel of [true, false]) {
        await page.mouse.move(start.x, start.y);
        await page.mouse.down();
        for (const dy of [22, -20, 32]) {
            await page.mouse.move(start.x + dy / 2, start.y + dy, { steps: 3 });
            const now = await centre(check);
            expect(Math.sign(now.y - start.y)).toBe(Math.sign(dy));
            await expect(selected).toHaveCount(2);
            expect((await centre(order)).y).toBeCloseTo(now.y, 1);
            expect(await centre(button('Ship input'))).toEqual(ship);
            for (const [id, source, target] of [['submit', 'Order', 'Check'], ['deliver', 'Check', 'Ship']]) {
                const ends = await svg.locator('[data-link="' + id + '"]').evaluate(el => {
                    const path = el as SVGPathElement;
                    return [0, path.getTotalLength()].map(t => {
                        const p = path.getPointAtLength(t).matrixTransform(path.getScreenCTM()!);
                        return [p.x, p.y];
                    });
                });
                const ports = [await centre(button(source + ' output')), await centre(button(target + ' input'))];
                for (const i of [0, 1]) {
                    expect(ends[i][0]).toBeCloseTo(ports[i].x, 1);
                    expect(ends[i][1]).toBeCloseTo(ports[i].y, 1);
                }
            }
        }
        if (cancel) await page.keyboard.press('Escape');
        await page.mouse.up();
        if (!cancel) await button('Undo').click();
        await expect.poll(paths).toEqual(original);
        await expect(selected).toHaveCount(2);
    }
    // Dragging back to the origin is still a drag. Only an actual tap toggles membership.
    const point = await centre(check);
    await page.mouse.move(point.x, point.y);
    await page.mouse.down();
    await page.mouse.move(point.x, point.y + 24);
    await page.mouse.move(point.x, point.y);
    await page.mouse.up();
    await expect(selected).toHaveCount(2);
    await expect.poll(paths).toEqual(original);
    await expect(button('Redo')).toBeEnabled();
    await order.click();
    await expect(selected).toHaveCount(1);
    await expect(check).toHaveAttribute('aria-pressed', 'true');
});

test('ports follow their node and its resized outline before release and after Escape', async ({ page }) => {
    const { svg, button } = await setup(page);
    const node = svg.locator('[data-node="order"]');
    const port = button('Order output');
    const match = async () => {
        const start = await svg.locator('[data-link="submit"]').evaluate(el => {
            const path = el as SVGPathElement;
            const p = path.getPointAtLength(0).matrixTransform(path.getScreenCTM()!);
            return [p.x, p.y];
        });
        const p = await centre(port);
        expect(p.x).toBeCloseTo(start[0], 1);
        expect(p.y).toBeCloseTo(start[1], 1);
    };
    const before = await centre(port);
    const a = await centre(node);
    await page.mouse.move(a.x, a.y);
    await page.mouse.down();
    await page.mouse.move(a.x + 26, a.y + 38, { steps: 3 });
    await match();
    await page.mouse.up();
    const corner = await centre(svg.locator('[data-resize="se"]'));
    const previous = await centre(port);
    expect(previous.x).toBeGreaterThan(before.x);
    await page.mouse.move(corner.x, corner.y);
    await page.mouse.down();
    await page.mouse.move(corner.x + 36, corner.y + 18, { steps: 3 });
    await match();
    await page.keyboard.press('Escape');
    await page.mouse.up();
    await match();
    await expect.poll(() => centre(port)).toEqual(previous);
    // A structural command can release the connection tool before the active resize tool.
    await page.mouse.move(corner.x, corner.y);
    await page.mouse.down();
    await page.mouse.move(corner.x + 36, corner.y + 18, { steps: 3 });
    await page.keyboard.press('Control+d');
    await page.mouse.up();
    await expect(svg.locator('[data-node]')).toHaveCount(5);
    await button('Undo').click();
    await match();
    await expect.poll(() => centre(port)).toEqual(previous);
});

test.describe('mobile ports', () => {
    test.use({ hasTouch: true, viewport: { width: 390, height: 844 } });
    test('two taps or a drag connect steps in RTL and touchcancel rolls back', async ({ page }) => {
        const { svg, output, input, links, preview, button } = await setup(page);
        await svg.evaluate(el => el.setAttribute('dir', 'rtl'));
        await output.tap();
        await expect(output).toHaveAttribute('aria-pressed', 'true');
        await input.tap();
        await expect(links).toHaveCount(3);
        await button('Undo').tap();
        await expect(links).toHaveCount(2);
        await svg.evaluate(el => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
        const a = await centre(output), b = await centre(input);
        const touch = await page.context().newCDPSession(page);
        try {
            for (const cancel of [true, false]) {
                await touch.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: a.x, y: a.y }] });
                await touch.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: b.x, y: b.y }] });
                await expect(preview).toBeVisible();
                await touch.send('Input.dispatchTouchEvent', { type: cancel ? 'touchCancel' : 'touchEnd', touchPoints: [] });
                await expect(links).toHaveCount(cancel ? 2 : 3);
                await expect(preview).toHaveCount(0);
            }
        } finally {
            await touch.detach();
        }
    });
});
