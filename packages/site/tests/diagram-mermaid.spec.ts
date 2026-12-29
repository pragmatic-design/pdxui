import { test, expect, hydrated } from './fixture';

test('move a decision and its three live arrows, then export an edited branch', async ({ page }) => {
    await page.goto('/infra/drag', { waitUntil: 'domcontentloaded' });
    await hydrated(page);
    const demo = page.locator('app-demo-infra-drag-mermaid');
    await expect(demo).toBeVisible();
    const button = (name: string) => demo.getByRole('button', { name, exact: true });
    const svg = demo.locator('svg[aria-label="Imported flowchart"]');
    await expect(svg).toHaveCount(0);
    await button('Import flowchart').click();
    await expect(svg.locator('[data-node]')).toHaveCount(4);
    await svg.evaluate(el => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
    const decision = svg.locator('[data-node="Paid"]');
    const before = (await decision.boundingBox())!;
    const x = before.x + before.width / 2, y = before.y + before.height / 2;
    const geometry = () => svg.locator('[data-link]').evaluateAll(elements => elements.map(el => {
        const path = el as SVGPathElement;
        const [from, to] = [0, path.getTotalLength()].map(length =>
            path.getPointAtLength(length).matrixTransform(path.getScreenCTM()!).x);
        return { from, to, arrow: getComputedStyle(path).markerEnd };
    }));
    const original = await geometry();
    expect(original).toHaveLength(3);
    await page.mouse.move(x, y);
    await page.mouse.down();
    for (const delta of [32, -40, 24]) {
        await page.mouse.move(x + delta, y, { steps: 3 });
        const now = (await decision.boundingBox())!;
        const centre = now.x + now.width / 2;
        expect(Math.sign(centre - x)).toBe(Math.sign(delta));
        const links = await geometry();
        expect(links[0].to).toBeCloseTo(centre, 1);
        expect(links[0].from).toBeCloseTo(original[0].from, 1);
        for (const i of [1, 2]) {
            expect(links[i].from).toBeCloseTo(centre, 1);
            expect(links[i].to).toBeCloseTo(original[i].to, 1);
        }
        for (const edge of links) expect(edge.arrow).not.toBe('none');
        await expect(button('Undo')).toBeDisabled();
    }
    await page.mouse.up();
    await button('Undo').click();
    await expect.poll(geometry).toEqual(original);
    await svg.locator('[data-node="Hold"]').click();
    await button('Delete selected').click();
    await expect(svg.locator('[data-link]')).toHaveCount(2);
    await button('Export flowchart').click();
    await expect(demo.locator('textarea')).not.toHaveValue(/Hold/);
    await expect(demo.locator('textarea')).toHaveValue(/Paid -->\|Yes\| Ship/);
    await button('Undo').click();
    await expect(svg.locator('[data-link]')).toHaveCount(3);
});

test('reject unsupported flowcharts without discarding the last edit on mobile', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto('/infra/drag', { waitUntil: 'domcontentloaded' });
    await hydrated(page);
    const demo = page.locator('app-demo-infra-drag-mermaid');
    await expect(demo).toBeVisible();
    const load = demo.getByRole('button', { name: 'Import flowchart' });
    const field = demo.locator('textarea');
    await field.fill('graph LR; One --> Two');
    await load.click();
    await demo.locator('[data-node="One"]').click();
    await demo.getByRole('button', { name: 'Delete selected' }).click();
    await field.fill('graph LR\nA --> B\nclick B callback');
    await load.click();
    await expect(demo.getByRole('alert')).toContainText('3:1');
    await expect(demo.locator('[data-node]')).toHaveCount(1);
    await demo.getByRole('button', { name: 'Undo' }).click();
    await expect(demo.locator('[data-node]')).toHaveCount(2);
    await field.fill('graph LR; A---open');
    await load.click();
    await expect(demo.getByRole('alert')).toContainText('1:15');
    await expect(demo.locator('[data-node="One"]')).toBeVisible();
    await field.fill('graph LR; A--- open');
    await load.click();
    await expect(demo.locator('[data-node="open"]')).toBeVisible();
    await field.fill('graph BT; Retry --> Finish');
    await load.click();
    await expect(demo.locator('[data-node="Retry"]')).toBeVisible();
    await expect(demo.getByRole('alert')).toHaveCount(0);
    expect(await demo.locator('section').evaluate(el => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1);
});
