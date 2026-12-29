import { test, expect, hydrated } from './fixture';

// The loader chooses the gallery after the route is known. Its CSS must be
// present even below the fold, where a layout shift won't contribute to CLS.
for (const width of [375, 1280]) {
    test(`generated motion examples keep their geometry on hydration at ${width}px`, async ({ page }) => {
        await page.setViewportSize({ width, height: 844 });
        await page.emulateMedia({ reducedMotion: width === 375 ? 'reduce' : 'no-preference' });
        let release!: () => void;
        const held = new Promise<void>(resolve => { release = resolve; });
        await page.route('**/assets/index-*.js', async route => {
            await held;
            await route.continue();
        });
        const demos = page.locator('app-infra-motion .demo-section');
        const measure = () => demos.evaluateAll(async hosts => {
            // The fixture stubs both remote font hosts. FontFaceSet.ready can wait
            // for the load event, which the held module prevents until release.
            await new Promise<void>(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve())));
            return hosts.map(host => {
                const { x, y, width, height } = host.querySelector('section')!.getBoundingClientRect();
                return { tag: host.localName, box: [x, y, width, height].map(Math.round) };
            });
        });
        let before;
        try {
            await page.goto('/infra/motion', { waitUntil: 'commit' });
            await expect(demos).toHaveCount(9);
            await page.waitForFunction(() => document.readyState !== 'loading'
                && Array.from(document.styleSheets).some(sheet => sheet.href?.includes('/assets/index-')));
            await expect(demos.first()).toHaveAttribute('data-pdx-ssr', /.+/);
            before = await measure();
        } finally {
            release();
        }
        await hydrated(page);
        await page.waitForLoadState('load');
        expect(await measure()).toEqual(before);
        await demos.first().getByRole('button', { name: 'Add a seat' }).click();
        await expect(demos.first().locator('output')).toHaveText('3 seats');
    });
}
