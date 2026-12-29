import { test, expect } from './fixture';

test.beforeEach(async ({ page }) => {
    await page.goto('/components/pdx-statistic', { waitUntil: 'networkidle' });
});

test('one metric follows its column, split pane and dialog without remounting', async ({ page }) => {
    const demo = page.locator('app-demo-comp-statistic-comparison');
    const card = demo.locator('.metric');
    const stat = card.locator('pdx-statistic');
    await expect(stat.locator('[data-part=value]')).toHaveText('€82,500');
    // Establish the fixture before measuring identity. A native move to a new parent
    // reconnects custom elements. Only the container layout changes during the test.
    await demo.evaluate(el => {
        const dialog = document.createElement('dialog');
        dialog.style.cssText = 'display:contents';
        const split = document.createElement('div');
        split.style.cssText = 'display:grid;grid-template-columns:260px';
        el.before(dialog);
        dialog.append(split);
        split.append(el, document.createElement('aside'));
    });
    await expect(stat.locator('[data-part=value]')).toHaveText('€82,500');
    const node = await stat.elementHandle();
    const columns = () => card.locator('.metric-content').evaluate(el =>
        getComputedStyle(el).gridTemplateColumns.split(' ').length);
    await expect.poll(columns).toBe(1);
    await demo.evaluate(el => { el.parentElement!.style.gridTemplateColumns = '540px 100px'; });
    await expect.poll(columns).toBe(2);
    await demo.evaluate(el => { el.parentElement!.style.gridTemplateColumns = '240px 400px'; });
    await expect.poll(columns).toBe(1);
    await demo.evaluate(el => {
        const dialog = el.closest('dialog')!;
        el.parentElement!.style.gridTemplateColumns = '1fr';
        dialog.style.cssText = 'width:540px';
        dialog.showModal();
    });
    await expect.poll(columns).toBe(2);
    await demo.getByRole('button', { name: 'Deutsch' }).click();
    await expect(stat.locator('[data-part=title]')).toHaveText('Umsatz');
    await expect(stat.locator('[data-part=value]')).toHaveText('82.500 €');
    await expect(stat.locator('[data-part=compare]')).toHaveText('Vormonat 75.000 €');
    await expect(card.getByRole('progressbar')).toHaveAccessibleName('Ziel 90.000 €');
    await expect(card.getByRole('img')).toHaveAccessibleName(/Sechs Monate/);
    const color = () => card.evaluate(el => getComputedStyle(el).backgroundColor);
    const original = await color();
    await demo.evaluate(el => {
        el.style.fontFamily = 'monospace';
        el.setAttribute('dir', 'rtl');
        const root = document.documentElement;
        root.setAttribute('pdx-theme', 'material');
        root.setAttribute('pdx-scheme', root.getAttribute('pdx-scheme') === 'dark' ? 'light' : 'dark');
    });
    await expect.poll(color).not.toBe(original);
    await expect(stat.locator('[data-part=value]')).toHaveCSS('font-family', /monospace/);
    await expect(stat).toHaveCSS('direction', 'rtl');
    await expect.poll(() => card.locator('canvas').evaluate((el: HTMLCanvasElement) =>
        Math.abs(el.width - el.clientWidth * devicePixelRatio))).toBeLessThanOrEqual(1);
    expect(await stat.evaluate((el, old) => el === old, node)).toBe(true);
});

test('only visible metrics show skeletons, with stable bounds and no flash on a cache hit', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    const demo = page.locator('app-demo-comp-statistic-loading');
    const grid = demo.locator('.metrics');
    const skeletons = grid.locator('.pdx-statistic-skeleton-value');
    const values = grid.locator('[data-part=value]');
    await expect(values).toHaveCount(3);
    const busy = await grid.evaluateHandle(el => {
        const entries: string[] = [];
        new MutationObserver(list => {
            for (const change of list) {
                if (change.attributeName === 'aria-busy') entries.push('busy');
                if ([...change.addedNodes].some(n => n instanceof Element && n.matches('.pdx-statistic-skeleton'))) entries.push('flash');
            }
        }).observe(el, { attributes: true, childList: true, subtree: true });
        return entries;
    });
    await demo.getByRole('button', { name: 'Cached result' }).click();
    await expect.poll(() => busy.evaluate(log => log.length)).toBeGreaterThanOrEqual(2);
    await expect(grid).toHaveAttribute('aria-busy', 'false');
    expect(await busy.evaluate(log => log.includes('flash'))).toBe(false);
    await demo.getByRole('button', { name: 'Hide orders' }).click();
    await expect(values).toHaveCount(2);
    const bounds = () => grid.locator('pdx-statistic').evaluateAll(nodes =>
        nodes.map(n => [n.clientWidth, n.clientHeight, n.getBoundingClientRect().top + scrollY, n.getBoundingClientRect().left]));
    const before = await bounds();
    await demo.getByRole('button', { name: 'Slow request' }).click();
    await expect(grid).toHaveAttribute('aria-busy', 'true');
    await expect(skeletons).toHaveCount(2);
    await expect(skeletons.first()).toHaveCSS('animation-name', 'none');
    await expect(grid.locator('input,button,[tabindex],a[href]')).toHaveCount(0);
    expect(await bounds()).toEqual(before);
    await expect(grid).toHaveAttribute('aria-busy', 'false');
    await expect(values).toHaveCount(2);
    expect(await bounds()).toEqual(before);
});

test('changing a positive reading updates trend, target and spoken value together', async ({ page }) => {
    const demo = page.locator('app-demo-comp-statistic-comparison');
    const input = demo.getByRole('slider', { name: 'June revenue' });
    const trend = demo.locator('[data-part="trend"]');
    await expect(input).toHaveAttribute('aria-valuetext', '€82,500');
    await input.press('Home');
    await expect(trend).toHaveText('-100%');
    await input.press('ArrowRight');
    await expect(trend).toHaveText('-99.3%');
    await expect(demo.getByRole('status')).toContainText('€500');
    await input.press('End');
    await expect(trend).toHaveText('+40%');
    await expect(demo.getByRole('status')).toContainText('Goal met');
    await expect(demo.getByRole('progressbar')).toHaveJSProperty('value', 90000);
    await demo.getByRole('button', { name: 'Deutsch' }).click();
    await expect(demo.getByRole('slider')).toHaveAccessibleName('Umsatz im Juni');
    await expect(demo.getByRole('slider')).toHaveAttribute('aria-valuetext', /105\.000\s€/);
    await expect(demo.getByRole('status')).toContainText('Ziel erreicht');
    await demo.getByRole('radio', { name: 'Missing' }).click();
    await expect(trend).toHaveCount(0);
    await expect(demo.getByRole('slider')).toHaveCount(0);
});

test('a dashboard measures the visible series together before resizing their backing stores', async ({ page }) => {
    await page.locator('app-demo-comp-statistic-comparison canvas').waitFor();
    const counts = await page.evaluate(async () => {
        const panel = document.createElement('div');
        panel.style.cssText = 'display:grid;grid-template-columns:repeat(4,120px)';
        document.body.append(panel);
        const charts = Array.from({ length: 24 }, () => Object.assign(document.createElement('pdx-sparkline'), {
            data: '1,4,3', width: '100%', height: '32px',
        }));
        const prototype = HTMLCanvasElement.prototype;
        const own = Object.getOwnPropertyDescriptor(prototype, 'getBoundingClientRect');
        const measure = prototype.getBoundingClientRect;
        const width = Object.getOwnPropertyDescriptor(prototype, 'width')!;
        let written = false, cycles = 0, writes = 0;
        prototype.getBoundingClientRect = function () {
            if (panel.contains(this) && written) { cycles++; written = false; }
            return measure.call(this);
        };
        Object.defineProperty(prototype, 'width', {
            ...width, set(value: number) {
                if (panel.contains(this)) { written = true; writes++; }
                width.set!.call(this, value);
            },
        });
        const frame = () => new Promise<void>(resolve => requestAnimationFrame(() => resolve()));
        try {
            panel.append(...charts);
            await frame();
            await frame();
            const initial = writes;
            written = false;
            for (const chart of charts) chart.data = '4,1,2';
            await frame();
            await frame();
            const canvases = [...panel.querySelectorAll('canvas')];
            const valid = canvases.filter(c => c.width === Math.floor(120 * devicePixelRatio) &&
                c.getContext('2d')!.getImageData(0, 0, c.width, c.height).data.some(v => v > 0)).length;
            return { valid, cycles, resets: writes - initial };
        } finally {
            if (own) Object.defineProperty(prototype, 'getBoundingClientRect', own);
            else Reflect.deleteProperty(prototype, 'getBoundingClientRect');
            Object.defineProperty(prototype, 'width', width);
            panel.remove();
        }
    });
    expect(counts).toEqual({ valid: 24, cycles: 0, resets: 0 });
});

test('trend colours follow local tokens without inserting probe children', async ({ page }) => {
    await page.locator('app-demo-comp-statistic-comparison canvas').waitFor();
    const result = await page.evaluate(async () => {
        const chart = Object.assign(document.createElement('pdx-sparkline'), {
            data: '1,4,3', type: 'bar', width: '100%', height: '32px', color: '--trend',
        });
        chart.style.cssText = 'display:block;width:120px;--trend:color-mix(in srgb, red 50%, blue)';
        document.body.append(chart);
        const frame = () => new Promise<void>(resolve => requestAnimationFrame(() => resolve()));
        await frame();
        await frame();
        const canvas = chart.querySelector('canvas')!;
        let probes = 0;
        const observer = new MutationObserver(changes => {
            for (const change of changes) probes += change.addedNodes.length;
        });
        observer.observe(chart, { childList: true });
        const pixel = () => [...canvas.getContext('2d')!.getImageData(canvas.width / 2, canvas.height / 2, 1, 1).data];
        try {
            const initial = pixel();
            chart.style.setProperty('--trend', 'color-mix(in srgb, lime 100%, blue)');
            chart.data = '1,5,3';
            await frame();
            await frame();
            const updated = pixel();
            chart.style.width = '64px';
            await frame();
            await frame();
            await frame();
            const resized = canvas.width === Math.floor(64 * devicePixelRatio);
            chart.data = '';
            await frame();
            await frame();
            return { initial, updated, resized, cleared: pixel()[3] === 0, probes };
        } finally {
            observer.disconnect();
            chart.remove();
        }
    });
    expect(result.initial[0]).toBeCloseTo(128, -1);
    expect(result.initial[2]).toBeCloseTo(128, -1);
    expect(result.updated).toEqual([0, 255, 0, 255]);
    expect(result.resized).toBe(true);
    expect(result.cleared).toBe(true);
    expect(result.probes).toBe(0);
});

test('a formatted value stays inside the card at either end of a narrow track', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    const demo = page.locator('app-demo-comp-statistic-comparison');
    await demo.getByRole('button', { name: 'Deutsch' }).click();
    const slider = demo.getByRole('slider');
    for (const dir of ['ltr', 'rtl']) {
        await demo.evaluate((el, direction) => el.setAttribute('dir', direction), dir);
        for (const key of ['Home', 'End']) {
            await slider.press(key);
            await expect(slider).toHaveAttribute('aria-valuenow', key === 'Home' ? '0' : '105000');
            await expect.poll(() => slider.evaluate(thumb => {
                const host = thumb.closest('pdx-slider')!.getBoundingClientRect();
                const label = thumb.querySelector('.pdx-slider-label')!.getBoundingClientRect();
                const handle = thumb.getBoundingClientRect();
                return Math.max(0, host.left - label.left, label.right - host.right,
                    host.left - handle.left, handle.right - host.right);
            })).toBeLessThanOrEqual(1);
        }
    }
});
