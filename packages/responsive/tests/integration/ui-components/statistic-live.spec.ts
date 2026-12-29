import { test, expect } from './contracts/fixture';
import { openPage, loadMarkup } from './contracts/measure';

test.beforeEach(async ({ page }) => {
    await openPage(page, '/gotchas.html?case=statistic-live');
    const markup = '<pdx-statistic id="live" title="Sales" value="2000" precision="0" currency="EUR" locale="en-US" compare-value="1000" compare-label="Previous" icon="activity" trend="up" trend-value="+100%"></pdx-statistic>';
    await loadMarkup(page, markup);
    await page.evaluate(html => document.body.insertAdjacentHTML('beforeend', html), markup);
    await expect(page.locator('#live [data-part=value]')).toHaveText('€2,000');
});

test('a burst of data patches the number once and retains the card and icons', async ({ page }) => {
    const stat = page.locator('#live');
    const result = await stat.evaluate(async el => {
        const parts = [...el.querySelectorAll('[data-part], pdx-icon')];
        const writes: MutationRecord[] = [];
        const observer = new MutationObserver(list => writes.push(...list));
        observer.observe(el.querySelector('[data-part=value]')!, { childList: true, characterData: true, subtree: true });
        for (let i = 1; i <= 20; i++) {
            Object.assign(el, { value: String(2000 + i) });
            await Promise.resolve();
        }
        await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
        observer.disconnect();
        return { removed: parts.filter(n => !n.isConnected).length, writes: writes.length };
    });
    await expect(stat.locator('[data-part=value]')).toHaveText('€2,020');
    expect(result).toEqual({ removed: 0, writes: 1 });
    await stat.evaluate(el => Object.assign(el, { locale: 'de-DE' }));
    await expect(stat.locator('[data-part=value]')).toHaveText('2.020 €');
    await expect(stat.locator('[data-part=compare]')).toHaveText('Previous 1.000 €');
});

test('a long metric and its busy state fit a narrow card at 200% in both directions', async ({ page }) => {
    const stat = page.locator('#live');
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await stat.evaluate(el => {
        el.style.width = '108px';
        el.style.zoom = '2';
        Object.assign(el, { title: 'Auslastungskennzahl', value: '10000000000' });
    });
    await expect(stat.locator('[data-part=value]')).toHaveText('€10,000,000,000');
    const spill = () => stat.evaluate(el => {
        const card = el.getBoundingClientRect();
        return Math.max(...[...el.querySelectorAll('[data-part], .pdx-statistic-skeleton')].map(part => {
            const box = part.getBoundingClientRect();
            return Math.max(card.left - box.left, box.right - card.right);
        }));
    });
    for (const dir of ['ltr', 'rtl']) {
        await stat.evaluate((el, direction) => el.setAttribute('dir', direction), dir);
        expect.soft(await spill()).toBeLessThanOrEqual(1);
        expect.soft(await stat.evaluate(el => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1);
    }
    await stat.evaluate(el => { el.setAttribute('loading', ''); });
    await expect(stat).toHaveAttribute('aria-busy', 'true');
    const skeleton = stat.locator('.pdx-statistic-skeleton-value');
    await expect(skeleton).toBeVisible();
    expect.soft(await spill()).toBeLessThanOrEqual(1);
    expect.soft(await stat.evaluate(el => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1);
    await expect(skeleton).toHaveCSS('animation-name', 'none');
});
