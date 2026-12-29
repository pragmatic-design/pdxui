import { test, expect, hydrated } from './fixture';

test.beforeEach(async ({ page }) => {
    await page.goto('/components/pdx-workflow', { waitUntil: 'domcontentloaded' });
    await hydrated(page);
    await expect(page.locator('app-demo-comp-workflow-basic pdx-workflow [data-part=canvas] svg[role=group]')).toBeVisible();
});

test('step navigation and failed attempts retain the workflow camera and the same SVG', async ({ page }) => {
    const viewer = page.locator('app-demo-comp-workflow-basic pdx-workflow');
    const active = viewer.locator('[aria-current="step"]');
    await expect(active).toHaveText('Published');
    await viewer.getByRole('button', { name: 'Zoom in' }).click();
    const svg = viewer.locator('[data-part=canvas] svg[role=group]');
    for (const name of ['Previous event', 'Next event']) {
        await expect(viewer.getByRole('button', { name }).locator('svg[aria-hidden=true]')).toBeVisible();
    }
    const initial = await svg.getAttribute('viewBox');
    await svg.evaluate(el => el.setAttribute('data-instance', 'initial'));
    await viewer.getByRole('button', { name: /Missing image credit/ }).click();
    await expect(active).toHaveText('Review');
    await expect(viewer.getByRole('status')).toContainText('Failed');
    await expect(svg).toHaveAttribute('viewBox', initial!);
    await expect(svg).toHaveAttribute('data-instance', 'initial');
    await expect(svg.locator('[data-taken]')).toHaveCount(1);
    await viewer.getByRole('slider').focus();
    await page.keyboard.press('ArrowRight');
    await expect(viewer.getByRole('status')).toContainText('In progress');
    const review = viewer.getByRole('button', { name: 'Review', exact: true });
    await review.focus();
    await page.keyboard.press('Home');
    await expect(viewer.getByRole('button', { name: 'Draft', exact: true })).toBeFocused();
    await expect(active).toHaveText('Review');
    await viewer.getByRole('button', { name: 'Live' }).click();
    await expect(active).toHaveText('Published');
    await expect(svg.locator('[data-taken]')).toHaveCount(2);
});

test('a shared claim can advance while history is paused, then replay an alternate decision', async ({ page }) => {
    const demo = page.locator('app-demo-comp-workflow-source');
    const viewer = demo.locator('pdx-workflow');
    const active = viewer.locator('[aria-current="step"]');
    await expect(active).toHaveText('Receipt');
    await viewer.getByRole('button', { name: /Rail ticket/ }).click();
    await demo.getByText('Add receipt', { exact: true }).click();
    await demo.getByText('Approve claim', { exact: true }).click();
    await expect(demo.getByText(/Claim #482 .*Payment scheduled/)).toBeVisible();
    await expect(active).toHaveText('Finance');
    await viewer.getByRole('button', { name: 'Live' }).click();
    await expect(active).toHaveText('Approved');
    await demo.getByText('Start over', { exact: true }).click();
    await expect(active).toHaveText('Receipt');
    await demo.getByText('Add receipt', { exact: true }).click();
    await demo.getByText('Decline claim', { exact: true }).click();
    await expect(active).toHaveText('Declined');
    await expect(viewer.locator('[data-link="approve"]')).not.toHaveAttribute('data-taken', '');
    await expect(viewer.locator('[data-link="reject"]')).toHaveAttribute('data-taken', '');
});

test('the request arrow enters the receipt from outside its right edge', async ({ page }) => {
    const viewer = page.locator('app-demo-comp-workflow-source pdx-workflow');
    const geometry = await viewer.locator('[data-link="request"]').evaluate(el => {
        const path = el as SVGPathElement;
        const box = path.ownerSVGElement!.querySelector('[data-node="receipt"] rect')!.getBoundingClientRect();
        const point = (d: number) => path.getPointAtLength(path.getTotalLength() - d).matrixTransform(path.getScreenCTM()!);
        return { dx: point(0).x - box.right, dy: point(0).y - box.top - box.height / 2, outside: point(8).x > box.right };
    });
    expect(Math.abs(geometry.dx)).toBeLessThan(1);
    expect(Math.abs(geometry.dy)).toBeLessThan(1);
    expect(geometry.outside).toBe(true);
});

test('narrow RTL layouts preserve step selection and a readable history', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await page.evaluate(() => { document.documentElement.dir = 'rtl'; });
    const viewer = page.locator('app-demo-comp-workflow-source pdx-workflow');
    await viewer.getByRole('button', { name: 'Finance', exact: true }).click();
    await expect(viewer.locator('[data-part="detail"]')).toContainText('Finance');
    await expect(viewer.locator('[aria-current="step"]')).toHaveText('Receipt');
    await viewer.getByRole('button', { name: 'Current step' }).click();
    await expect(viewer.locator('[data-part="detail"] strong')).toHaveText('Receipt');
    for (const host of await page.locator('app-demo-comp-workflow-basic pdx-workflow, app-demo-comp-workflow-source pdx-workflow').all()) {
        expect(await host.evaluate(el => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1);
    }
});
