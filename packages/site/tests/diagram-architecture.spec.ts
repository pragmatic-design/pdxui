import { test, expect, hydrated } from './fixture';

for (const dir of ['ltr', 'rtl']) {
    test('a read-only storefront map follows its column and shows each request path in ' + dir, async ({ page }) => {
        await page.setViewportSize({ width: 1360, height: 980 });
        await page.goto('/infra/drag', { waitUntil: 'domcontentloaded' });
        await hydrated(page);
        const demo = page.locator('app-demo-infra-drag-architecture');
        await expect(demo).toBeVisible();
        const section = demo.locator('section');
        await section.evaluate((el, direction) => el.setAttribute('dir', direction), dir);
        const svg = demo.locator('svg[aria-label="Storefront architecture"]');
        const nodes = svg.locator('[data-node]');
        const origin = svg.locator('[data-link="fetch"]');
        const label = demo.locator('output');
        const wide = () => svg.evaluate(el => {
            const node = (id: string) => el.querySelector('[data-node="' + id + '"]')!.getBoundingClientRect();
            return Math.abs(node('edge').y - node('browser').y) < 1;
        });
        await expect(nodes).toHaveCount(5);
        await expect(svg.locator('[data-link]')).toHaveCount(4);
        await expect(svg.locator('[data-resize], [contenteditable], [tabindex]')).toHaveCount(0);
        await expect.poll(wide).toBe(true);
        const painted = await svg.elementHandle();
        await expect(label).toContainText('No origin request');
        const dashed = () => origin.evaluate(el => getComputedStyle(el).strokeDasharray !== 'none');
        await expect.poll(dashed).toBe(true);
        const miss = demo.getByRole('radio', { name: 'Cache miss' });
        await miss.click();
        await expect(label).toContainText('queries the catalog');
        await expect.poll(dashed).toBe(false);
        expect(await painted!.evaluate(el => el.isConnected)).toBe(true);
        await section.evaluate(el => { el.style.maxInlineSize = '284px'; });
        await expect.poll(wide).toBe(false);
        await expect(miss).toHaveAttribute('aria-checked', 'true');
        await expect.poll(dashed).toBe(false);
        const geometry = () => svg.evaluate(el => {
            const frame = el.getBoundingClientRect();
            return [...el.querySelectorAll<SVGGElement>('[data-node]')].map(g => {
                const b = g.getBoundingClientRect();
                const text = g.querySelector('text')!;
                const font = parseFloat(getComputedStyle(text).fontSize) * text.getScreenCTM()!.a;
                const shape = g.querySelector('rect')!.getBoundingClientRect();
                return { inside: b.x >= frame.x && b.y >= frame.y && b.right <= frame.right && b.bottom <= frame.bottom,
                    readable: font >= 12 && text.getBoundingClientRect().width <= shape.width - 4,
                    transform: g.getAttribute('transform') };
            });
        });
        const compact = await geometry();
        expect(compact.every(n => n.inside && n.readable)).toBe(true);
        const edge = svg.locator('[data-node="edge"]');
        await edge.scrollIntoViewIfNeeded();
        const b = (await edge.boundingBox())!;
        await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
        await page.mouse.down();
        await page.mouse.move(b.x + b.width / 2 + 20, b.y + b.height / 2 + 32, { steps: 4 });
        await page.mouse.up();
        // Include any queued drag commit and its subsequent paint.
        await page.evaluate(() => new Promise<void>(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))));
        expect(await geometry()).toEqual(compact);
        await miss.press('Home');
        await expect(label).toContainText('No origin request');
        await expect.poll(dashed).toBe(true);
        await section.evaluate(el => el.style.removeProperty('max-inline-size'));
        await expect.poll(wide).toBe(true);
        await expect(svg).toHaveCount(1);
    });
}
