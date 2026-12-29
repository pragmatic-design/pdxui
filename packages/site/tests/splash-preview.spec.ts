import { test, expect, hydrated } from './fixture';

test('a slow first screen can finish, fail and retry without covering the host page', async ({ page }) => {
    await page.goto('/infra/browser', { waitUntil: 'domcontentloaded' });
    await hydrated(page);
    const demo = page.locator('app-demo-infra-browser-splash');
    const start = demo.getByRole('button', { name: 'Start preview', exact: true });
    const frame = demo.frameLocator('iframe');
    const splash = frame.locator('#pdx-splash');
    await expect(start).toBeVisible();
    await expect(demo.locator('iframe')).toHaveCount(0);
    await start.press('Enter');
    await expect(splash).toHaveText('Tea & Coffee');
    await expect(frame.locator('body')).toHaveAttribute('aria-busy', 'true');
    await expect(frame.getByRole('heading')).toHaveCount(0);
    await demo.getByRole('button', { name: 'Fail request' }).click();
    await expect(frame.getByRole('heading')).toHaveText('Orders unavailable');
    await expect(splash).toHaveCount(0);
    await expect(frame.locator('body')).not.toHaveAttribute('aria-busy');
    await frame.getByRole('button', { name: 'Retry' }).click();
    await expect(demo.getByRole('status')).toContainText('Retry succeeded');
    await expect(frame.getByRole('heading')).toHaveText('3 orders ready');
    await expect(splash).toHaveCount(0);
    await demo.getByRole('button', { name: 'Restart preview' }).click();
    await expect(splash).toHaveCount(1);
    const finish = demo.getByRole('button', { name: 'Finish request' });
    await expect(finish).toBeEnabled();
    await finish.press('Enter');
    await expect(splash).toHaveCount(0);
    await expect(frame.getByRole('heading')).toHaveText('3 orders ready');
    await expect(page.locator('#pdx-splash')).toHaveCount(0);
    await expect(demo.getByRole('button', { name: 'Restart preview' })).toBeFocused();
});

test('the first screen stays up while a later module is downloading', async ({ page }) => {
    let release!: () => void;
    const pending = new Promise<void>(resolve => { release = resolve; });
    await page.route('**/late-entry.js', async route => {
        await pending;
        await route.fulfill({ contentType: 'application/javascript', body: 'document.body.dataset.loaded="yes";' });
    });
    await page.route('**/splash-preview.html', async route => {
        const response = await route.fetch();
        const body = (await response.text()).replace('</body>', '<script type="module" src="/late-entry.js"></script></body>');
        await route.fulfill({ response, body });
    });
    try {
        await page.goto('/splash-preview.html', { waitUntil: 'commit' });
        await page.waitForFunction(() => document.body?.dataset.preview === 'listening');
        await page.evaluate(async () => {
            document.dispatchEvent(new Event('demo-ready'));
            await new Promise<void>(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve())));
        });
        expect(await page.evaluate(() => document.readyState)).toBe('interactive');
        await expect(page.locator('#pdx-splash')).toBeVisible();
        await expect(page.locator('body')).toHaveAttribute('aria-busy', 'true');
    } finally {
        release();
    }
    await expect(page.locator('body')).toHaveAttribute('data-loaded', 'yes');
    await expect(page.locator('#pdx-splash')).toHaveCount(0);
});

test('the preview follows the page scheme while the first request is pending', async ({ page }) => {
    // Playwright's default light emulation overrides the iframe's inherited preference.
    await page.emulateMedia({ colorScheme: null });
    await page.goto('/infra/browser', { waitUntil: 'domcontentloaded' });
    await hydrated(page);
    const demo = page.locator('app-demo-infra-browser-splash');
    await demo.getByRole('button', { name: 'Start preview', exact: true }).click();
    const splash = demo.frameLocator('iframe').locator('#pdx-splash');
    await expect(splash).toBeVisible();
    for (const scheme of ['dark', 'light']) {
        await page.evaluate(value => document.documentElement.setAttribute('pdx-scheme', value), scheme);
        await expect.poll(() => splash.evaluate(() => matchMedia('(prefers-color-scheme: dark)').matches))
            .toBe(scheme === 'dark');
    }
});

test.describe('compact startup', () => {
    test.use({ viewport: { width: 320, height: 740 }, hasTouch: true, contextOptions: { reducedMotion: 'reduce' } });

    test('wraps in RTL and dismisses without a transition', async ({ page }) => {
        await page.goto('/infra/browser', { waitUntil: 'domcontentloaded' });
        await hydrated(page);
        const demo = page.locator('app-demo-infra-browser-splash');
        await demo.evaluate(el => el.setAttribute('dir', 'rtl'));
        await demo.getByRole('button', { name: 'Start preview' }).tap();
        const frame = demo.frameLocator('iframe');
        const splash = frame.locator('#pdx-splash');
        await expect(splash).toBeVisible();
        const size = await splash.evaluate(el => {
            el.setAttribute('dir', 'rtl');
            el.querySelector('span')!.textContent = 'תחילת'.repeat(16);
            return { overflow: el.scrollWidth - el.clientWidth, transition: getComputedStyle(el).transitionDuration };
        });
        expect(size.overflow).toBeLessThanOrEqual(1);
        expect(size.transition).toBe('0s');
        await demo.getByRole('button', { name: 'Finish request' }).tap();
        await expect(splash).toHaveCount(0);
        await expect(frame.getByRole('heading')).toHaveText('3 orders ready');
        expect(await demo.evaluate(el => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1);
    });
});
