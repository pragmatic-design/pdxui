import { test, expect, hydrated } from './fixture';

const basic = 'app-demo-comp-diff-viewer-basic pdx-diff-viewer';
const review = 'app-demo-comp-diff-viewer-review pdx-diff-viewer';
const large = 'app-demo-comp-diff-viewer-large';

test.beforeEach(async ({ page }) => {
    await page.goto('/components/pdx-diff-viewer', { waitUntil: 'domcontentloaded' });
    await hydrated(page);
    await expect(page.locator(basic).getByRole('button', { name: 'Updated line 2', exact: true })).toBeVisible();
});

test('the pricing example shows real code, inline emphasis and full-width change backgrounds', async ({ page }) => {
    const host = page.locator(basic);
    const added = host.locator('[data-part=row] [data-kind=add]').first();
    await expect(added).toContainText('const ticket = weekend ? 21 : 18;');
    await expect(added.locator('mark')).toHaveText('weekend ? 21 : ');
    await expect(added.getByRole('code')).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
});

test('navigation keeps revision and line across layouts and wraps between edits', async ({ page }) => {
    const host = page.locator(basic);
    await host.locator('[data-command=split]').click();
    await host.locator('[data-command=next]').click();
    const old = host.getByRole('button', { name: 'Original line 2', exact: true });
    const updated = host.getByRole('button', { name: 'Updated line 2', exact: true });
    await expect(updated).toBeFocused();
    await updated.press('ArrowLeft');
    await expect(old).toBeFocused();
    await host.locator('[data-command=unified]').click();
    await expect(host.locator('[data-selected]')).toContainText('const ticket = 18;');
    await old.press('n');
    const discount = host.getByRole('button', { name: 'Updated line 6', exact: true });
    await expect(discount).toBeFocused();
    await discount.press('n');
    await expect(old).toBeFocused();
    await old.press('p');
    await expect(discount).toBeFocused();
});

test('a review note survives file changes and remains attached to its revision', async ({ page }) => {
    const host = page.locator(review);
    const line = host.getByRole('button', { name: 'Updated line 1', exact: true });
    await line.click();
    const input = host.getByRole('textbox', { name: 'Review note' });
    await input.fill('Confirm the destination');
    await host.getByRole('button', { name: 'Add note' }).click();
    await expect(host).toContainText('Confirm the destination');
    await host.getByRole('button', { name: 'Original line 1', exact: true }).click();
    await expect(input).toHaveValue('');
    await host.getByRole('combobox').selectOption('tests/route.test.ts');
    await expect(host).toContainText('expect(seats)');
    await expect(input).toHaveCount(0);
    await line.click();
    await expect(input).toHaveValue('');
    await host.getByRole('combobox').selectOption('src/route.ts');
    await line.click();
    await expect(host).toContainText('Confirm the destination');
    await host.getByRole('button', { name: 'Resolve' }).click();
    await expect(input).toHaveValue('');
});

test('search and direct navigation reveal hidden rows without mounting the entire export', async ({ page }) => {
    const sample = page.locator(large);
    await sample.getByRole('button', { name: 'Compare 50,000 lines' }).click();
    const host = sample.locator('pdx-diff-viewer');
    await expect(host.locator('[data-part=fold]').first()).toBeVisible();
    await host.locator('[data-command=find]').click();
    const search = host.getByRole('searchbox');
    await expect(search).toBeFocused();
    await search.fill('Canal 30500,');
    await search.press('Enter');
    await expect(host.locator('[data-selected]')).toContainText('30500,Canal 30500,open');
    await expect(search).toBeFocused();
    await search.press('Escape');
    await expect(host.locator('[data-command=find]')).toBeFocused();
    await sample.getByRole('button', { name: 'Open line 30,500' }).click();
    await expect(host.getByRole('button', { name: 'Updated line 30,500', exact: true })).toBeFocused();
    await host.locator('[data-command=next]').click();
    await expect(host.locator('[data-selected]')).toContainText('50000,Canal 50000,closed');
    const expand = host.locator('[data-command=all]');
    const pressed = await expand.getAttribute('aria-pressed');
    await expand.click();
    await expect(expand).toHaveAttribute('aria-pressed', String(pressed !== 'true'));
    await page.evaluate(() => new Promise<void>(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))));
    expect(await host.locator('[data-part=row]').count()).toBeLessThanOrEqual(36);
    await sample.getByRole('button', { name: 'Close comparison' }).click();
    await expect(host).toHaveCount(0);
});

test('a narrow RTL reader adapts automatically and can explicitly split without overflow', async ({ page }) => {
    const host = page.locator(basic);
    await page.evaluate(() => { document.documentElement.dir = 'rtl'; });
    await page.setViewportSize({ width: 375, height: 812 });
    await expect(host.locator('[data-part=sheet]')).toHaveAttribute('data-layout', 'unified');
    await host.locator('[data-command=split]').click();
    await expect(host.locator('[data-part=sheet]')).toHaveAttribute('data-layout', 'split');
    expect(await host.evaluate(el => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1);
    const bounds = await host.locator('[data-part=row]').nth(1).locator('.pdx-dv-cell').evaluateAll(nodes =>
        nodes.map(n => n.getBoundingClientRect().x));
    expect(bounds[1]).toBeGreaterThan(bounds[0]);
});

test('whitespace matching, blank versions and text that looks like markup are safe', async ({ page }) => {
    const host = page.locator(basic);
    await host.evaluate(el => Object.assign(el, { original: '  a b\n', modified: 'a  b\n' }));
    await host.getByRole('checkbox').check();
    await expect(host.locator('[data-part=empty]')).toHaveText('No changes');
    await host.evaluate(el => Object.assign(el, { original: '', modified: '<img src=x onerror=alert(1)>' }));
    await expect(host.locator('[data-part=sheet]')).toContainText('<img src=x onerror=alert(1)>');
    await expect(host.locator('img')).toHaveCount(0);
});

test('the component keeps native sibling insertion available to the renderer', async ({ page }) => {
    expect(await page.locator(basic).evaluate(el => {
        const left = document.createTextNode('left');
        const right = document.createTextNode('right');
        try {
            el.before(left);
            el.after(right);
            return el.previousSibling === left && el.nextSibling === right;
        } finally { left.remove(); right.remove(); }
    })).toBe(true);
});

test('a direct link can reveal an unchanged file', async ({ page }) => {
    const host = page.locator(basic);
    await host.evaluate(el => Object.assign(el, { original: 'same', modified: 'same' }));
    await expect(host.locator('[data-part=empty]')).toBeVisible();
    await host.evaluate(el => (el as HTMLElement & { goTo(side: string, line: number): void }).goTo('after', 1));
    await expect(host.getByRole('button', { name: 'Updated line 1', exact: true })).toBeFocused();
});

test('P from an added line skips the original side of the same change', async ({ page }) => {
    const host = page.locator(basic);
    await host.locator('[data-command=unified]').click();
    const update = host.getByRole('button', { name: 'Updated line 2', exact: true });
    await update.click();
    await update.press('p');
    await expect(host.getByRole('button', { name: 'Updated line 6', exact: true })).toBeFocused();
});
