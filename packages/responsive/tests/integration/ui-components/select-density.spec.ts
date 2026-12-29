import { test, expect, type Page } from './contracts/fixture';
import { openPage, loadMarkup } from './contracts/measure';

async function open(page: Page, count: number, rich = false) {
    await openPage(page, '/gotchas.html?case=select-density');
    await loadMarkup(page, '<pdx-select></pdx-select>');
    await page.evaluate(({ n, rich }) => {
        const el = document.createElement('pdx-select') as HTMLElement & { options: string[] };
        el.id = 'density';
        el.style.cssText = 'display:block;width:220px;margin:12px;--pdx-select-option-height:48px';
        el.setAttribute('size', 'xs');
        if (rich) Object.assign(el, {
            item({ label }: { label: string }) {
                const span = document.createElement('span');
                span.style.lineHeight = '16px';
                span.append(label, document.createElement('br'), 'Details');
                return span;
            },
        });
        document.body.prepend(el);
        el.options = Array.from({ length: n }, (_, i) => 'Choice ' + i);
    }, { n: count, rich });
    await page.locator('#density [role="combobox"]').click();
    await expect(page.locator('#density [role="listbox"]')).toBeVisible();
}

function dimensions(page: Page) {
    return page.locator('#density [data-option-index]').evaluateAll(nodes => {
        const [a, b] = nodes.map(n => n.getBoundingClientRect());
        return a && b ? [a.height, b.top - a.top] : [];
    });
}

for (const n of [12, 10000]) {
    test('popup density is independent of trigger size and tracks live changes, ' + n + ' options', async ({ page }) => {
        await open(page, n);
        await expect.poll(() => dimensions(page)).toEqual([48, 48]);
        await page.locator('#density').evaluate(e => e.style.setProperty('--pdx-select-option-height', '32px'));
        await expect.poll(() => dimensions(page)).toEqual([32, 32]);
        const trigger = page.locator('#density [role="combobox"]');
        await trigger.press('End');
        const last = page.locator('#density [data-option-index="' + (n - 1) + '"]');
        await expect(last).toBeInViewport({ ratio: 0.99 });
        if (n > 100) {
            await page.locator('#density').evaluate(e => e.style.setProperty('--pdx-select-option-height', '52px'));
            await expect.poll(() => dimensions(page)).toEqual([52, 52]);
            await expect(last).toBeInViewport({ ratio: 0.99 });
            expect(await page.locator('#density [role="option"]').count()).toBeLessThan(30);
        }
        await last.click();
        await expect(trigger).toContainText('Choice ' + (n - 1));
    });
}

test('two-line templates fit at the configured virtual pitch', async ({ page }) => {
    await open(page, 2000, true);
    const option = page.locator('#density [data-option-index="2"]');
    await expect(option).toContainText('Details');
    expect(await option.evaluate(el => el.scrollHeight <= el.clientHeight)).toBe(true);
    await option.click();
    await expect(page.locator('#density [role="combobox"]')).toContainText('Choice 2');
});

test.describe('coarse pointer', () => {
    test.use({ viewport: { width: 360, height: 640 }, hasTouch: true, isMobile: true });
    test('a dense virtual list still has distinct touch targets', async ({ page }) => {
        await open(page, 1000);
        await page.locator('#density').evaluate(el => el.style.setProperty('--pdx-select-option-height', '26px'));
        await expect.poll(() => dimensions(page)).toEqual([44, 44]);
        await page.locator('#density [data-option-index="3"]').tap();
        await expect(page.locator('#density [role="combobox"]')).toContainText('Choice 3');
    });
});
