import { test, expect } from './fixture';

// Source examples sit inside narrower pages and drawers too. Measure
// their content, since a page-level scroll check misses a clipped strip.
test('an editable tab strip reserves the action bar once under reduced motion and zoom', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.setViewportSize({ width: 768, height: 900 });
    await page.goto('/components/pdx-tabs', { waitUntil: 'networkidle' });
    const demo = page.locator('app-demo-comp-tabs-editable pdx-tabs');
    await expect(demo.locator('.pdx-tabs-actions')).toBeVisible();
    for (const zoom of [1, 2, 1]) {
        const measured = await demo.evaluate(async (host, zoom) => {
            const strip = host.querySelector<HTMLElement>('.pdx-tabs')!;
            const bar = host.querySelector<HTMLElement>('.pdx-tabs-actions')!;
            document.documentElement.style.zoom = String(zoom);
            for (const width of [292, 340, 288]) {
                host.style.inlineSize = width + 'px';
                await new Promise<void>(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve())));
            }
            return {
                spill: host.scrollWidth - host.clientWidth,
                reserve: parseFloat(getComputedStyle(strip).paddingInlineEnd),
                actions: bar.offsetWidth,
            };
        }, zoom);
        expect(measured.spill).toBeLessThanOrEqual(1);
        expect(Math.abs(measured.reserve - measured.actions)).toBeLessThanOrEqual(1);
    }
});

for (const [tag, selector, width] of [
    ['file-manager', 'pdx-file-manager', 288],
    ['menubar', 'app-demo-comp-menubar-mega-menu pdx-menubar', 238],
    ['otp-input', 'app-demo-comp-otp-separator pdx-otp-input', 288],
    ['calendar', 'app-comp-calendar pdx-calendar[inline]', 288],
    ['date-picker', 'app-demo-comp-date-picker-standalone-calendar pdx-calendar[inline]', 288],
] as const) {
    test(tag + ' fits its own narrow parent on a wide screen', async ({ page }) => {
        await page.goto('/components/pdx-' + tag, { waitUntil: 'networkidle' });
        const host = page.locator('.cmp-gallery ' + selector + ':visible').first();
        await expect(host).toBeVisible();
        const spill = await host.evaluate(async (element, width) => {
            const parent = element.parentElement!;
            parent.style.width = width + 'px';
            parent.style.minWidth = '0';
            parent.style.padding = '0';
            await new Promise<void>(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve())));
            return parent.scrollWidth - parent.clientWidth;
        }, width);
        expect(spill).toBeLessThanOrEqual(1);
    });
}

test('a vertical segmented strip can use the space available to its grid item', async ({ page }) => {
    await page.goto('/components/pdx-tabs', { waitUntil: 'networkidle' });
    await page.evaluate(() => {
        const card = document.createElement('div');
        card.id = 'settings-card';
        card.style.cssText = 'display:grid;justify-items:start;width:640px;max-width:100%';
        card.innerHTML = `<pdx-tabs value="b" orientation="vertical" variant="segmented">
            <div class="pdx-tabs" role="tablist">
                <button class="pdx-tab" data-tab="a">Profile</button>
                <button class="pdx-tab" data-tab="b">Security</button>
                <button class="pdx-tab" data-tab="c">Billing</button>
            </div>
            <div data-tab-panel="a">Profile.</div>
            <div data-tab-panel="b">Security.</div>
            <div data-tab-panel="c">Billing.</div>
        </pdx-tabs>`;
        document.body.append(card);
    });
    const card = page.locator('#settings-card');
    const active = card.getByRole('tab', { name: 'Security', selected: true });
    await expect(active).toBeVisible();
    expect(await active.evaluate(button => {
        const range = document.createRange();
        range.selectNodeContents(button);
        return new Set([...range.getClientRects()].map(r => r.top)).size;
    })).toBe(1);
    expect(await card.evaluate(node => {
        node.style.width = '268px';
        return node.scrollWidth - node.clientWidth;
    })).toBe(0);
});

test('a reduced-motion accordion settles on toggle without waiting for transitionend', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/components/pdx-accordion', { waitUntil: 'networkidle' });
    const item = page.locator('.cmp-gallery pdx-accordion [data-accordion-item]:not([data-open]):not([data-disabled])').first();
    await expect(item).toBeVisible();
    const states = await item.evaluate(el => {
        const trigger = el.querySelector<HTMLElement>('[data-accordion-trigger]')!;
        const body = el.querySelector<HTMLElement>('[data-accordion-content]')!;
        const toggle = () => {
            trigger.click();
            return [body.offsetHeight > 0, body.style.height, body.style.transition];
        };
        return [toggle(), toggle()];
    });
    expect(states).toEqual([[true, '', ''], [false, '', '']]);
});
