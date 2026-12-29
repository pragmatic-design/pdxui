import { test, expect } from './fixture';

test('a support handoff follows network changes and can recover from a denied copy', async ({ page, context }) => {
    await page.setViewportSize({ width: 360, height: 760 });
    await page.goto('/infra/browser', { waitUntil: 'networkidle' });
    const demo = page.locator('app-demo-infra-browser-handoff');
    const report = demo.locator('output');
    await demo.getByRole('button', { name: 'Preview handoff' }).click();
    await expect(report).toContainText('SUP-104');
    await demo.getByRole('switch', { name: 'Include connection' }).click();
    await expect(report).toContainText('Online');
    await context.setOffline(true);
    await expect(report).toContainText('Offline');
    await expect(page.locator('app-demo-infra-browser-status output')).toContainText('Offline');
    await context.setOffline(false);
    await expect(report).toContainText('Online');
    await page.evaluate(() => {
        let deny = true;
        Object.defineProperty(navigator, 'clipboard', { configurable: true, value: {
            async writeText(text: string) {
                if (deny) {
                    deny = false;
                    throw new DOMException('Denied', 'NotAllowedError');
                }
                document.body.dataset.copied = text;
            },
        } });
    });
    const copy = demo.getByRole('button', { name: 'Copy handoff' });
    await copy.click();
    await expect(demo.getByRole('status').last()).toContainText('Select the text');
    await copy.click();
    await expect(demo.getByRole('status').last()).toHaveText('Copied');
    await expect(page.locator('body')).toHaveAttribute('data-copied', (await report.textContent())!);
    const section = demo.locator('section');
    for (const dir of ['ltr', 'rtl']) {
        await section.evaluate((el, direction) => el.setAttribute('dir', direction), dir);
        expect(await section.evaluate(el => el.clientWidth > 0 && el.scrollWidth <= el.clientWidth)).toBe(true);
    }
    await demo.getByRole('button', { name: 'End preview' }).click();
    await expect(report).toHaveCount(0);
});

test('the preference follows a second tab while the inactivity timer stays local', async ({ page, context }) => {
    await page.goto('/infra/browser', { waitUntil: 'networkidle' });
    const other = await context.newPage();
    await other.goto(page.url(), { waitUntil: 'networkidle' });
    const tag = 'app-demo-infra-browser-handoff';
    const demo = page.locator(tag);
    const peer = other.locator(tag);
    await peer.getByRole('button', { name: 'Preview handoff' }).click();
    await page.bringToFront();
    await page.clock.install();
    await demo.getByRole('button', { name: 'Preview handoff' }).click();
    await demo.getByRole('switch', { name: 'Include connection' }).click();
    await expect(peer.locator('output')).toContainText('Online');
    await page.clock.runFor(16_000);
    await expect(demo.locator('output')).toHaveCount(0);
    await expect(peer.locator('output')).toContainText('SUP-104');
    await demo.getByRole('button', { name: 'Resume preview' }).click();
    await expect(demo.locator('output')).toContainText('Online');
    await demo.getByRole('button', { name: 'End preview' }).click();
    await page.clock.runFor(16_000);
    await expect(demo.getByRole('button', { name: 'Preview handoff' })).toBeVisible();
    await other.close();
});
