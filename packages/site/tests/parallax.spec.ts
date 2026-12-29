import { test, expect, hydrated } from './fixture';

for (const fallback of [false, true]) {
    test(`article layers follow vertical scroll, resize and reduced motion (${fallback ? 'fallback' : 'timeline'})`, async ({ page }) => {
        if (fallback) await page.addInitScript(() => Object.defineProperty(window, 'ViewTimeline', { value: undefined }));
        await page.emulateMedia({ reducedMotion: 'no-preference' });
        await page.goto('/infra/motion', { waitUntil: 'domcontentloaded' });
        await hydrated(page);
        const demo = page.locator('app-demo-infra-motion-parallax');
        const reader = demo.getByRole('region', { name: 'Walking guide' });
        await expect(reader).toBeVisible();
        await reader.evaluate(el => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
        const layers = reader.locator('[data-layer]');
        await expect(layers).toHaveCount(2);
        // Keep the frame partly visible at each stop and compare with its actual bounds.
        async function verify(fraction: number) {
            await reader.evaluate((el, fraction) => {
                const frame = el.querySelector('figure')!;
                const origin = frame.getBoundingClientRect().top + el.scrollTop - el.getBoundingClientRect().top - el.clientTop;
                el.scrollTop = origin - el.clientHeight + fraction * (el.clientHeight + frame.clientHeight);
            }, fraction);
            await expect.poll(() => layers.evaluateAll(nodes => nodes.map(n => getComputedStyle(n).translate))).toEqual([
                expect.stringContaining('px'), expect.stringContaining('px'),
            ]);
            await expect.poll(() => reader.evaluate(el => {
                const frame = el.querySelector('figure')!.getBoundingClientRect();
                const p = (el.getBoundingClientRect().top + el.clientTop + el.clientHeight - frame.top) / (el.clientHeight + frame.height);
                const [back, front] = Array.from(el.querySelectorAll('[data-layer]'), node => getComputedStyle(node).translate);
                const dy = parseFloat(back.split(' ')[1] || '0');
                const dx = parseFloat(front);
                return Math.max(Math.abs(dy - (p - .5) * 64), Math.abs(dx - (.5 - Math.max(0, Math.min(1, (p - .2) / .6))) * 80));
            })).toBeLessThan(1.5);
        }
        await verify(.12);
        await verify(.66);
        await reader.evaluate(el => { el.setAttribute('dir', 'rtl'); el.style.height = '220px'; });
        await verify(.85);
        await page.emulateMedia({ reducedMotion: 'reduce' });
        await expect.poll(() => layers.evaluateAll(nodes => nodes.map(n => getComputedStyle(n).translate))).toEqual(['none', 'none']);
        await reader.focus();
        const pos = await reader.evaluate(el => el.scrollTop);
        await reader.press('PageUp');
        await expect.poll(() => reader.evaluate(el => el.scrollTop)).toBeLessThan(pos);
        await page.emulateMedia({ reducedMotion: 'no-preference' });
        await verify(.32);
    });
}

test('the hero keeps its caption still and permits reversal or no travel', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await page.goto('/infra/motion', { waitUntil: 'domcontentloaded' });
    await hydrated(page);
    const hero = page.locator('app-demo-infra-motion-hero');
    const control = hero.getByRole('slider', { name: 'Travel in pixels' });
    await control.focus();
    await control.press('Home');
    const image = hero.locator('img');
    await expect.poll(() => image.evaluate(n => n.getAnimations()[0]?.effect instanceof KeyframeEffect
        ? (n.getAnimations()[0].effect as KeyframeEffect).getKeyframes()[0].translate : null)).toBe('0px 40px');
    await control.press('End');
    await expect.poll(() => image.evaluate(n => (n.getAnimations()[0]?.effect as KeyframeEffect)?.getKeyframes()[0].translate)).toBe('0px -40px');
    await expect(hero.locator('h3')).toHaveCSS('translate', 'none');
    await expect(hero.locator('h3')).toHaveCSS('transform', 'none');
    await hero.getByRole('button', { name: 'Stop movement' }).click();
    await expect.poll(() => image.evaluate(n => n.getAnimations().length)).toBe(0);
    await expect(hero.locator('h3')).toHaveCSS('translate', 'none');
    await expect(hero.getByRole('slider')).toHaveValue('0');
});
