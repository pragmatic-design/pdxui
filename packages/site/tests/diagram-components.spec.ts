import { test, expect, hydrated, type Page } from './fixture';

async function open(page: Page, name: string) {
    await page.goto('/components/pdx-' + name, { waitUntil: 'domcontentloaded' });
    await hydrated(page);
    const demo = page.locator('app-demo-comp-' + name + '-basic');
    await expect(demo).toBeVisible();
    // Drawing with viewport coordinates needs the whole canvas in view, including below the toolbar.
    if (name === 'whiteboard') await demo.locator('pdx-whiteboard').scrollIntoViewIfNeeded();
    return demo;
}

test('diagram viewer changes documents and the editor keeps history through preview', async ({ page }) => {
    const demo = await open(page, 'diagram');
    const viewer = demo.locator('pdx-diagram');
    await expect(viewer.locator('[data-node]')).toHaveCount(2);
    await expect(viewer.locator('[data-port]')).toHaveCount(0);
    await demo.getByRole('switch').click();
    await expect(viewer.locator('[data-node]')).toHaveCount(3);
    const diagram = page.locator('app-demo-comp-diagram-edit');
    const ports = diagram.locator('[data-port]');
    await expect(ports).toHaveCount(6);
    await diagram.getByRole('button', { name: 'Add step', exact: true }).click();
    await expect(ports).toHaveCount(8);
    await diagram.getByRole('switch').click();
    await expect(ports).toHaveCount(0);
    await expect(diagram.locator('[data-node]')).toHaveCount(4);
    await diagram.getByRole('switch').click();
    await expect(ports).toHaveCount(8);
    await diagram.getByRole('button', { name: 'Undo', exact: true }).click();
    await expect(ports).toHaveCount(6);
    await expect(page.getByRole('heading', { name: 'Import a Mermaid flowchart' })).toBeVisible();
});

test('private whiteboard and shared checkpoint keep their edits separate', async ({ page }) => {
    const demo = await open(page, 'whiteboard');
    const board = demo.locator('pdx-whiteboard');
    const add = board.locator('[data-part="note"]');
    await add.click();
    const editor = board.getByRole('textbox');
    await editor.fill('Local only');
    await editor.press('Enter');
    await expect(board.locator('[data-node]')).toContainText('Local only');
    const session = page.locator('app-demo-comp-whiteboard-checkpoint');
    await session.getByRole('button', { name: 'Save version' }).click();
    await session.locator('[data-part="note"]').click();
    await session.getByRole('textbox').press('Enter');
    await expect(session.locator('[data-node]')).toHaveCount(3);
    await session.getByRole('button', { name: 'Restore version' }).click();
    await expect(session.locator('[data-node]')).toHaveCount(2);
    await expect(board.locator('[data-node]')).toContainText('Local only');
    await expect(page.getByRole('heading', { name: 'Planning whiteboard' })).toBeVisible();
});

for (const name of ['diagram', 'whiteboard']) {
    test(name + ' fits its mobile column in RTL', async ({ page }) => {
        await page.setViewportSize({ width: 390, height: 844 });
        const demo = await open(page, name);
        const host = demo.locator('pdx-' + name);
        await host.evaluate(el => el.setAttribute('dir', 'rtl'));
        const svg = host.locator('[data-part="canvas"] svg');
        await expect(svg).toBeVisible();
        const layout = await host.evaluate(el => ({
            w: el.clientWidth, overflow: el.scrollWidth - el.clientWidth,
            visible: el.querySelector('svg')!.getBoundingClientRect().width,
        }));
        expect(layout.w).toBeGreaterThan(240);
        expect(layout.overflow).toBeLessThanOrEqual(1);
        expect(layout.visible).toBeGreaterThan(layout.w - 8);
    });
}

test('vertical workflow arrows leave the bottom and reach the next step from above', async ({ page }) => {
    const demo = await open(page, 'diagram');
    await demo.getByRole('switch').click();
    for (const [link, from, to] of [['release', 'check', 'publish'], ['assign', 'triage', 'fix']]) {
        const path = page.locator('pdx-diagram [data-link="' + link + '"]').first();
        await expect(page.locator('pdx-diagram [data-node="' + from + '"]').first()).toBeVisible();
        const errors = await path.evaluate((el, [a, b]) => {
            const line = el as SVGPathElement;
            const svg = line.ownerSVGElement!;
            const shape = (id: string) => svg.querySelector('[data-node="' + id + '"] :is(rect,polygon)')!.getBoundingClientRect();
            const point = (at: number) => line.getPointAtLength(at).matrixTransform(line.getScreenCTM()!);
            const first = shape(a);
            const last = shape(b);
            const start = point(0);
            const end = point(line.getTotalLength());
            return [start.x - first.x - first.width / 2, start.y - first.bottom, end.x - last.x - last.width / 2, end.y - last.y];
        }, [from, to]);
        expect(Math.max(...errors.map(Math.abs)), link).toBeLessThan(1);
    }
});

test('whiteboard text entry stays legible and inside the canvas at phone width, zoom and resize', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    const demo = await open(page, 'whiteboard');
    const host = demo.locator('pdx-whiteboard');
    await host.evaluate(el => el.setAttribute('dir', 'rtl'));
    await host.locator('[data-part="note"]').click();
    const input = host.getByRole('textbox');
    await input.fill('Team rétro');
    async function check() {
        await expect(input).toBeFocused();
        await expect.poll(() => input.evaluate(el => {
            const canvas = el.closest('[data-part="canvas"]')!.getBoundingClientRect();
            const r = el.getBoundingClientRect();
            const font = parseFloat(getComputedStyle(el).fontSize) * r.width / (el as HTMLElement).offsetWidth;
            return {
                font: Math.round(font), usable: r.width >= 170 && r.height >= 80,
                inside: r.left >= canvas.left && r.top >= canvas.top && r.right <= canvas.right && r.bottom <= canvas.bottom,
            };
        })).toEqual({ font: 16, usable: true, inside: true });
        await expect(input).toHaveValue('Team rétro');
    }
    await check();
    await host.evaluate(el => (el as HTMLElement & { zoom(scale: number): void }).zoom(0.25));
    await check();
    await page.setViewportSize({ width: 1280, height: 800 });
    await host.evaluate(el => (el as HTMLElement & { zoom(scale: number): void }).zoom(25));
    await check();
    await input.press('Enter');
    await expect(host.locator('[data-node]')).toBeFocused();
    await expect(host.locator('[data-node]')).toContainText('Team rétro');
});

test('creating the first stroke and undoing it keeps the same camera', async ({ page }) => {
    const demo = await open(page, 'whiteboard');
    const host = demo.locator('pdx-whiteboard');
    const svg = host.locator('[data-part="canvas"] svg');
    await expect(svg).toBeVisible();
    await host.getByRole('button', { name: 'Pen', exact: true }).click();
    await host.evaluate(el => (el as HTMLElement & { pan(x: number, y: number): void }).pan(110, 30));
    const box = (await svg.boundingBox())!;
    const start = (await svg.getAttribute('viewBox'))!;
    await page.mouse.move(box.x + 80, box.y + 110);
    await page.mouse.down();
    await page.mouse.move(box.x + 150, box.y + 135, { steps: 6 });
    await page.mouse.up();
    await expect(svg.locator('[data-node] polyline')).toHaveCount(1);
    await expect(svg).toHaveAttribute('viewBox', start);
    await host.getByRole('button', { name: 'Undo', exact: true }).click();
    await expect(svg.locator('[data-node]')).toHaveCount(0);
    await expect(svg).toHaveAttribute('viewBox', start);
    await host.getByRole('button', { name: 'Redo', exact: true }).click();
    await expect(svg.locator('[data-node] polyline')).toHaveCount(1);
    await expect(svg).toHaveAttribute('viewBox', start);
});

test('double-click edits the pointed note after pointer capture and ignores the background', async ({ page }) => {
    const demo = await open(page, 'whiteboard');
    const host = demo.locator('pdx-whiteboard');
    await host.locator('[data-part="note"]').click();
    const text = host.getByRole('textbox');
    await text.fill('First draft');
    await text.press('Enter');
    const note = host.getByRole('button', { name: 'First draft', exact: true });
    await note.dblclick();
    await expect(text).toBeFocused();
    await expect(text).toHaveValue('First draft');
    await text.fill('Change review');
    await text.press('Enter');
    await expect(host.getByRole('button', { name: 'Change review', exact: true })).toBeFocused();
    await host.locator('[data-part="canvas"] svg').dblclick({ position: { x: 8, y: 8 } });
    await expect(text).toHaveCount(0);
});

for (const width of [375, 1280]) {
    test('new notes stay visible and clear of earlier notes at ' + width + 'px', async ({ page }) => {
        await page.setViewportSize({ width, height: 844 });
        const host = (await open(page, 'whiteboard')).locator('pdx-whiteboard');
        const add = host.locator('[data-part="note"]');
        const text = host.getByRole('textbox');
        for (let i = 1; i <= 5; i++) {
            if (i === 4) await host.evaluate(el => (el as HTMLElement & { zoom(factor: number): void }).zoom(5));
            await add.click();
            await text.fill('Task ' + i);
            await text.press('Enter');
            const note = host.getByRole('button', { name: 'Task ' + i, exact: true });
            await expect(note).toBeFocused();
            await expect.poll(() => note.evaluate(el => {
                const r = el.getBoundingClientRect();
                const canvas = el.closest('[data-part="canvas"]')!;
                const frame = canvas.getBoundingClientRect();
                return {
                    visible: r.left >= frame.left && r.top >= frame.top && r.right <= frame.right && r.bottom <= frame.bottom,
                    covered: [...canvas.querySelectorAll('[data-node]')].filter(peer => {
                        const other = peer.getBoundingClientRect();
                        return peer !== el && r.right > other.left && r.left < other.right &&
                            r.top < other.bottom && r.bottom > other.top;
                    }).length,
                };
            })).toEqual({ visible: true, covered: 0 });
            // There is room for both notes. Only scroll as far as the second one needs.
            if (i === 2) await expect(host.getByRole('button', { name: 'Task 1', exact: true })).toBeInViewport({ ratio: 1 });
        }
        await host.getByRole('button', { name: 'Undo', exact: true }).click();
        await expect(host.getByRole('button', { name: 'Task 5', exact: true })).toHaveCount(0);
        await host.getByRole('button', { name: 'Undo', exact: true }).click();
        await expect(host.locator('[data-node]')).toHaveCount(4);
    });
}
