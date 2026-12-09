// pdx-navigation-menu in Chromium (#1701): what the manifest's contracts cannot drive. A real pointer
// opening with intent and crossing another item on its way to the open panel (the safe triangle);
// under md, the items stacked into a disclosure list where hover opens nothing; the viewport's size
// transition off under reduced motion.

import { test, expect, type Page, type Locator } from './contracts/fixture';
import { goToScenario } from './contracts/measure';
import { scenarioPage } from './contracts/generated/manifests';
import { THEMES, schemeFor } from '../../manifests/_themes';

const THEME = THEMES[0];

async function open(page: Page, width: number): Promise<Locator> {
    await page.setViewportSize({ width, height: 800 });
    await goToScenario(page, 'navigation-menu-bar', THEME, { page: scenarioPage['navigation-menu-bar'], scheme: schemeFor(THEME) });
    return page.locator('section:not([hidden]) [data-test="nm"]');
}
const value = (nm: Locator) => nm.evaluate((el) => (el as unknown as { value: string }).value);
const trigger = (nm: Locator, label: string) => nm.locator(`pdx-navigation-menu-item[label="${label}"] [data-part="trigger"]`);
const content = (nm: Locator, label: string) => nm.locator(`pdx-navigation-menu-item[label="${label}"] [data-part="content"]`);
async function centre(l: Locator): Promise<{ x: number; y: number }> {
    const b = (await l.boundingBox())!;
    return { x: b.x + b.width / 2, y: b.y + b.height / 2 };
}

test.describe('wide (1280px), with a mouse', () => {
    test('resting on a trigger opens its panel, and leaving the menu closes it', async ({ page }) => {
        const nm = await open(page, 1280);
        const at = await centre(trigger(nm, 'Products'));
        await page.mouse.move(at.x, at.y);
        await expect.poll(() => value(nm)).toBe('Products');
        await expect(content(nm, 'Products')).toBeVisible();
        await page.mouse.move(at.x, 700);
        await expect.poll(() => value(nm)).toBe('');
    });

    test('on its way to the open panel, the pointer crosses another item and the panel stays', async ({ page }) => {
        const nm = await open(page, 1280);
        const from = await centre(trigger(nm, 'Products'));
        await page.mouse.move(from.x, from.y);
        await expect.poll(() => value(nm)).toBe('Products');
        // A point in the panel under Resources, reached in a straight line that crosses Resources' trigger.
        const r = (await trigger(nm, 'Resources').boundingBox())!;
        const panel = (await content(nm, 'Products').boundingBox())!;
        const to = { x: r.x + r.width * 0.75, y: panel.y + 24 };
        const seen: string[] = [];
        for (let i = 1; i <= 12; i++) {
            await page.mouse.move(from.x + ((to.x - from.x) * i) / 12, from.y + ((to.y - from.y) * i) / 12);
            seen.push(await value(nm));
        }
        expect(new Set(seen)).toEqual(new Set(['Products']));
        await page.waitForTimeout(400);
        expect(await value(nm)).toBe('Products');
    });

    test('moving along the bar to another item switches to it at once', async ({ page }) => {
        const nm = await open(page, 1280);
        const p = await centre(trigger(nm, 'Products'));
        await page.mouse.move(p.x, p.y);
        await expect.poll(() => value(nm)).toBe('Products');
        const r = await centre(trigger(nm, 'Resources'));
        await page.mouse.move(r.x, p.y, { steps: 4 });
        expect(await value(nm)).toBe('Resources');
    });

    test('under reduced motion, the viewport changes size with no transition', async ({ page }) => {
        await page.emulateMedia({ reducedMotion: 'reduce' });
        const nm = await open(page, 1280);
        const longest = await nm.locator('[data-part="viewport"]').evaluate((el) =>
            Math.max(...getComputedStyle(el).transitionDuration.split(',').map((d) => parseFloat(d) * (d.trim().endsWith('ms') ? 1 : 1000))));
        expect(longest).toBeLessThanOrEqual(0.01);
    });
});

test.describe('on a phone (390px)', () => {
    test('the items stack, and an open panel pushes the next item down', async ({ page }) => {
        const nm = await open(page, 390);
        const products = (await trigger(nm, 'Products').boundingBox())!;
        const before = (await trigger(nm, 'Resources').boundingBox())!;
        expect(before.y).toBeGreaterThanOrEqual(products.y + products.height - 1);
        await trigger(nm, 'Products').click();
        await expect(content(nm, 'Products')).toBeVisible();
        const panel = (await content(nm, 'Products').boundingBox())!;
        const after = (await trigger(nm, 'Resources').boundingBox())!;
        expect(panel.y).toBeGreaterThanOrEqual(products.y + products.height - 1);
        expect(after.y).toBeGreaterThanOrEqual(panel.y + panel.height - 1);
        await expect(nm.locator('[data-part="viewport"]')).toBeHidden();
    });

    test('hover opens nothing', async ({ page }) => {
        const nm = await open(page, 390);
        const at = await centre(trigger(nm, 'Products'));
        await page.mouse.move(at.x, at.y);
        await page.waitForTimeout(400);
        expect(await value(nm)).toBe('');
    });
});
