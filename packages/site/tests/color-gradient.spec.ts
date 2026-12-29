import { test, expect, hydrated } from './fixture';

const url = '/components/pdx-color-gradient';
const basic = 'app-demo-comp-color-gradient-basic';
const band = 'app-demo-comp-color-gradient-band';
const cover = 'app-demo-comp-color-gradient-cover';
const initial = 'linear-gradient(115deg, #155e75 0%, #2dd4bf 55%, #fef08a 100%)';

test.describe('server markup', () => {
    test.use({ javaScriptEnabled: false });
    test('a generated page includes the gradient preview and its CSS value', async ({ page }) => {
        await page.goto(url, { waitUntil: 'domcontentloaded' });
        await expect(page.locator(basic + ' output')).toHaveText(initial);
        await expect(page.locator(basic + ' [data-part=preview]')).toHaveCSS('background-image', /linear-gradient\(115deg/);
    });
});

test('gradient form submits one CSS value and restores it including alpha and position', async ({ page }) => {
    await page.goto(url, { waitUntil: 'domcontentloaded' });
    await hydrated(page);
    const demo = page.locator(basic);
    const output = demo.locator('output');
    await expect(output).toHaveText(initial);
    const handle = demo.locator('[data-stop="1"]');
    await handle.press('ArrowRight');
    await expect(output).toContainText('#2dd4bf 56%');
    await demo.locator('[data-part=opacity]').press('ArrowLeft');
    await expect(output).toContainText('#2dd4bffc 56%');
    await demo.locator('[data-part=angle]').press('ArrowRight');
    await expect(output).toContainText('116deg');
    const changed = await output.innerText();
    expect(await demo.locator('form').evaluate(form => Array.from(new FormData(form as HTMLFormElement)))).toEqual([['background', changed]]);
    await demo.getByRole('button', { name: 'Save gradient' }).click();
    await demo.locator('[data-part=reverse]').click();
    await expect(output).not.toHaveText(changed);
    await demo.getByRole('button', { name: 'Restore saved' }).click();
    await expect(output).toHaveText(changed);
    await page.getByRole('button', { name: 'Open playground' }).click();
    await expect(page.locator('.pp-stage pdx-color-gradient [data-part=handle]').first()).toBeVisible();
});

test('gradient drag tracks the pointer, commits once, rolls back a cancelled gesture and supports deletion', async ({ page }) => {
    await page.goto(url, { waitUntil: 'domcontentloaded' });
    await hydrated(page);
    const editor = page.locator(basic + ' pdx-color-gradient');
    const handle = editor.locator('[data-stop="1"]');
    await handle.evaluate(el => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
    await editor.evaluate(host => {
        host.setAttribute('data-commits', '0');
        host.addEventListener('change', () => host.setAttribute('data-commits', String(Number(host.getAttribute('data-commits')) + 1)));
    });
    const rail = (await editor.locator('[data-part=rail]').boundingBox())!;
    const start = rail.x + rail.width * 0.55;
    const y = rail.y + rail.height / 2;
    await page.mouse.move(start, y);
    await page.mouse.down();
    await page.mouse.move(start + rail.width * 0.15, y, { steps: 4 });
    await expect(handle).toHaveAttribute('aria-valuenow', '70');
    await expect(editor).toHaveAttribute('data-commits', '0');
    await page.mouse.up();
    await expect(editor).toHaveAttribute('data-commits', '1');
    await page.mouse.down();
    await page.mouse.move(start, y);
    await expect(handle).toHaveAttribute('aria-valuenow', '55');
    await handle.dispatchEvent('pointercancel', { pointerId: 1 });
    await page.mouse.up();
    await expect(handle).toHaveAttribute('aria-valuenow', '70');
    await expect(editor).toHaveAttribute('data-commits', '1');
    await page.mouse.click(rail.x + rail.width * 0.25, y);
    await expect(editor.locator('[data-stop]')).toHaveCount(4);
    await expect(handle).toHaveAttribute('aria-valuenow', '25');
    await handle.press('Delete');
    await expect(handle).toBeFocused();
    await expect(editor.locator('[data-stop]')).toHaveCount(3);
});

test('gradient commands stay together on a phone and the preview follows a live preset', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 800 });
    await page.goto(url, { waitUntil: 'domcontentloaded' });
    await hydrated(page);
    const tools = page.locator(basic + ' [data-part=tools]');
    const swatches = tools.locator('[data-part=palette]');
    await expect(swatches).toBeVisible();
    const fits = await tools.evaluate(node => {
        const commands = Array.from(node.querySelectorAll('button:not([data-part=swatch])'));
        const required = commands.reduce((sum, button) => sum + button.getBoundingClientRect().width, 0)
            + (commands.length - 1) * parseFloat(getComputedStyle(node).columnGap);
        return required <= node.clientWidth;
    });
    expect(fits).toBe(true);
    const rows = await tools.evaluate(node => Array.from(node.querySelectorAll('button:not([data-part=swatch])'),
        el => Math.round(el.getBoundingClientRect().top + el.getBoundingClientRect().height / 2)));
    expect(rows.length).toBeGreaterThan(1);
    expect(new Set(rows).size).toBe(1);
    const card = page.locator(cover + ' article');
    const before = await card.evaluate(el => getComputedStyle(el).backgroundImage);
    await page.locator(cover + ' [data-part=angle]').press('ArrowRight');
    await expect(card).not.toHaveCSS('background-image', before);
});

test('gradient hard edges are separately editable in RTL and a preset changes the live cover', async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 800 });
    await page.goto(url, { waitUntil: 'domcontentloaded' });
    await hydrated(page);
    const demo = page.locator(band);
    await demo.evaluate(el => el.setAttribute('dir', 'rtl'));
    const swatches = demo.locator('[data-part=swatch]');
    await swatches.nth(1).click();
    await expect(demo.locator('[data-part=position]')).toHaveValue('50');
    await swatches.nth(2).click();
    await expect(demo.locator('[data-part=position]')).toHaveValue('50');
    const trigger = demo.locator('pdx-color-picker button[data-part=root]');
    await trigger.click();
    const hex = demo.locator('pdx-color-picker [data-part=input]');
    await hex.fill('#9988ff');
    await hex.press('Tab');
    await expect(demo.locator('output')).toContainText('#9988ff 50%');
    await page.keyboard.press('Escape');
    await swatches.nth(1).click();
    await swatches.nth(2).click();
    await expect(trigger).toContainText('#9988ff');
    const promo = page.locator(cover);
    const card = promo.locator('article');
    const before = await card.evaluate(el => getComputedStyle(el).backgroundImage);
    await promo.getByRole('button', { name: 'Dusk' }).click();
    await expect(card).not.toHaveCSS('background-image', before);
    await expect(promo.locator('[data-part=angle]')).toHaveValue('135');
});
