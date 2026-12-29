import { test, expect, hydrated } from './fixture';

for (const dir of ['ltr', 'rtl']) {
    test('diagram follows a snapped group through reversal and cancellation in ' + dir, async ({ page }) => {
        await page.goto('/infra/drag', { waitUntil: 'domcontentloaded' });
        await hydrated(page);
        const demo = page.locator('app-demo-infra-drag-diagram');
        await expect(demo.locator('svg[data-release]')).toBeVisible();
        await demo.evaluate((el, direction) => el.setAttribute('dir', direction), dir);
        await demo.getByRole('button', { name: 'Zoom in', exact: true }).click();
        const card = demo.locator('[data-node="review"]');
        await card.scrollIntoViewIfNeeded();
        const read = () => demo.locator('svg[data-release]').evaluate(root => {
            const svg = root as SVGSVGElement;
            const node = (id: string) => svg.querySelector<SVGGElement>('[data-node="' + id + '"]')!;
            const edge = (id: string) => svg.querySelector<SVGPathElement>('[data-link="' + id + '"]')!;
            // Playwright scrolls the Undo button into view. Compare positions relative to this SVG.
            const bounds = svg.getBoundingClientRect();
            const point = (el: SVGGraphicsElement, x: number, y: number) => {
                const p = new DOMPoint(x, y).matrixTransform(el.getScreenCTM()!);
                return [p.x - bounds.left, p.y - bounds.top];
            };
            const ends = (id: string, last: boolean) => {
                const path = edge(id);
                const p = path.getPointAtLength(last ? path.getTotalLength() : 0);
                return point(path, p.x, p.y);
            };
            const review = node('review');
            const local = review.transform.baseVal.getItem(0).matrix;
            const width = review.getBBox().width, height = review.getBBox().height;
            return {
                x: local.e, y: local.f, centre: point(review, width / 2, height / 2),
                left: point(review, 0, height / 2), right: point(review, width, height / 2),
                next: point(node('deploy'), 0, height / 2),
                tip: ends('check', true), start: ends('ship', false), end: ends('ship', true),
                label: point(svg.querySelector<SVGTextElement>('[data-link-label="ship"]')!, 0, 0),
                fixed: edge('monitor').getAttribute('d'),
                marker: getComputedStyle(edge('ship')).markerEnd,
            };
        });
        const before = await read();
        const box = (await demo.locator('svg[data-release]').boundingBox())!;
        const x = box.x + before.centre[0], y = box.y + before.centre[1];
        const undo = demo.getByRole('button', { name: 'Undo', exact: true });
        for (const cancel of [true, false]) {
            await page.keyboard.down('Shift');
            await page.mouse.move(x, y);
            await page.mouse.down();
            for (const dy of [22, -24, 14]) {
                await page.mouse.move(x + dy, y + dy, { steps: 3 });
                const now = await read();
                expect(Math.sign(now.y - before.y)).toBe(Math.sign(dy));
                expect(Math.abs(now.x - before.x) % 8).toBe(0);
                expect(Math.abs(now.y - before.y) % 8).toBe(0);
                expect(now.marker).toContain('pdx-diagram-arrow-');
                expect(now.fixed).toEqual(before.fixed);
                for (const i of [0, 1]) {
                    expect(now.tip[i]).toBeCloseTo(now.left[i], 1);
                    expect(now.start[i]).toBeCloseTo(now.right[i], 1);
                    expect(now.end[i]).toBeCloseTo(now.next[i], 1);
                    expect(now.next[i] - before.next[i]).toBeCloseTo(now.left[i] - before.left[i], 1);
                    expect(now.label[i]).toBeCloseTo((now.start[i] + now.end[i]) / 2, 1);
                }
                await expect(undo).toBeDisabled();
            }
            if (cancel) await page.keyboard.press('Escape');
            await page.mouse.up();
            await page.keyboard.up('Shift');
            if (!cancel) await undo.click();
            await expect.poll(read).toEqual(before);
            await expect(undo).toBeDisabled();
        }
        await demo.getByRole('button', { name: 'Redo', exact: true }).click();
        await expect.poll(async () => (await read()).y).toBeGreaterThan(before.y);
    });
}

test('touch cancellation restores node, ports and text without creating history', async ({ page, context }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    const touch = await context.newCDPSession(page);
    try {
        await touch.send('Emulation.setTouchEmulationEnabled', { enabled: true });
        await page.goto('/infra/drag', { waitUntil: 'domcontentloaded' });
        await hydrated(page);
        const demo = page.locator('app-demo-infra-drag-diagram');
        const card = demo.locator('[data-node="review"]');
        await expect(card).toBeVisible();
        await card.evaluate(el => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
        const bounds = (await card.boundingBox())!;
        const x = bounds.x + bounds.width / 2, y = bounds.y + bounds.height / 2;
        const geometry = () => demo.locator('[data-release]').evaluate(svg => {
            const node = svg.querySelector<SVGGElement>('[data-node="review"]')!;
            const label = svg.querySelector<SVGTextElement>('[data-link-label="ship"]')!;
            const line = svg.querySelector<SVGPathElement>('[data-link="check"]')!;
            const next = svg.querySelector<SVGPathElement>('[data-link="ship"]')!;
            return {
                y: node.transform.baseVal.getItem(0).matrix.f + node.getBBox().height / 2,
                tip: line.getPointAtLength(line.getTotalLength()).y,
                start: next.getPointAtLength(0).y,
                label: label.transform.baseVal.getItem(0).matrix.f,
            };
        });
        const before = await geometry();
        await touch.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
        for (const delta of [30, -35]) {
            await touch.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x, y: y + delta }] });
            await expect.poll(async () => Math.sign((await geometry()).y - before.y)).toBe(Math.sign(delta));
            const now = await geometry();
            expect(now.tip).toBeCloseTo(now.y, 1);
            expect(now.start).toBeCloseTo(now.y, 1);
            expect(now.label).toBeCloseTo((now.y + before.y) / 2, 1);
        }
        await touch.send('Input.dispatchTouchEvent', { type: 'touchCancel', touchPoints: [] });
        await expect.poll(geometry).toEqual(before);
        await expect(demo.getByRole('button', { name: 'Undo', exact: true })).toBeDisabled();
        await card.press('ArrowDown');
        await expect.poll(geometry).toMatchObject({ tip: before.y + 8, start: before.y + 8 });
        const after = await geometry();
        expect(after.tip).toBe(before.y + 8);
        expect(after.start).toBe(after.tip);
        await demo.getByRole('button', { name: 'Undo', exact: true }).click();
        await expect.poll(geometry).toEqual(before);
    } finally {
        await touch.detach();
    }
});
