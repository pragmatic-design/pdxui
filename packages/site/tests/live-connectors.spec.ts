import { test, expect, hydrated } from './fixture';

test.use({ hasTouch: true, viewport: { width: 1180, height: 840 } });

for (const name of ['gantt', 'org-chart']) {
    for (const dir of ['ltr', 'rtl']) {
        test(`${name} follows the finger in ${dir} and restores both links on touch cancellation`, async ({ page }) => {
            await page.emulateMedia({ reducedMotion: 'reduce' });
            await page.goto('/components/pdx-' + name, { waitUntil: 'domcontentloaded' });
            await hydrated(page);
            const board = page.locator('app-demo-comp-' + name + '-basic pdx-' + name);
            await board.evaluate((el, direction) => el.setAttribute('dir', direction), dir);
            const gantt = name === 'gantt';
            const card = board.locator(gantt ? '[data-task="design"] [data-part="bar"]' : '[data-person="ux"]');
            const grip = gantt ? card : card.locator('.pdx-org-grip');
            await grip.scrollIntoViewIfNeeded();
            const geometry = () => board.locator('[data-part="links"] path').evaluateAll(paths => paths.map(node => {
                const path = node as SVGPathElement;
                const matrix = path.getScreenCTM()!;
                const x = (distance: number) => path.getPointAtLength(distance).matrixTransform(matrix).x;
                return { start: x(0), end: x(path.getTotalLength()), d: path.getAttribute('d') };
            }));
            const original = await geometry();
            const before = (await card.boundingBox())!;
            const box = (await grip.boundingBox())!;
            const x = box.x + box.width / 2, y = box.y + box.height / 2;
            const day = gantt ? (await board.locator('.pdx-gantt-days span').first().boundingBox())!.width : 0;
            const session = await page.context().newCDPSession(page);
            try {
                await session.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
                for (const distance of gantt ? [day, day * 2, day] : [42, 80, 40]) {
                    const dx = dir === 'rtl' ? -distance : distance;
                    await session.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: x + dx, y }] });
                    await expect.poll(async () => (await card.boundingBox())!.x - before.x).toBeCloseTo(dx, 0);
                    const current = await geometry();
                    for (const side of ['start', 'end'] as const) {
                        expect(current.some((p, i) => Math.abs(p[side] - original[i][side] - dx) < 1)).toBe(true);
                    }
                }
                await session.send('Input.dispatchTouchEvent', { type: 'touchCancel', touchPoints: [] });
                await expect.poll(geometry).toEqual(original);
                await expect(card).toBeVisible();
                expect(await card.boundingBox()).toEqual(before);
                await expect(board.getByRole('button', { name: 'Undo', exact: true })).toBeDisabled();
            } finally {
                await session.detach();
            }
        });
    }
}
