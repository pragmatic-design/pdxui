import { test, expect, hydrated, type Page } from './fixture';

async function open(page: Page, name: string, section: string) {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/components/pdx-' + name, { waitUntil: 'domcontentloaded' });
    await hydrated(page);
    const host = page.locator('app-comp-' + name).first();
    await expect(host.locator('.demo-section')).toHaveCount(5);
    return host.locator('app-demo-comp-' + name + '-' + section);
}

test('single accordion opens just the selected answer', async ({ page }) => {
    const demo = await open(page, 'accordion', 'single');
    const first = demo.getByRole('button').first();
    await expect(first).toHaveAttribute('aria-expanded', 'true');
    const second = demo.getByRole('button', { name: /compiler/ });
    await second.press('Space');
    await expect(second).toHaveAttribute('aria-expanded', 'true');
    await expect(first).toHaveAttribute('aria-expanded', 'false');
});

test('closing a banner leaves its sibling visible', async ({ page }) => {
    const demo = await open(page, 'banner', 'closable');
    const close = demo.getByRole('button', { name: 'Close' });
    await expect(close).toHaveCount(2);
    await close.first().click();
    await expect(close).toHaveCount(1);
    await expect(demo.getByRole('status')).toContainText('success');
});

test('blocking the panel protects its counter and unblocking restores the action', async ({ page }) => {
    const demo = await open(page, 'block-ui', 'basic');
    const add = demo.getByRole('button', { name: 'Add seat' });
    await expect(add).toBeVisible();
    await add.press('Enter');
    const panel = demo.locator('pdx-block-ui');
    await expect(panel.locator('output')).toHaveText('2 seats');
    const block = demo.getByRole('button', { name: 'Toggle Block' });
    await block.click();
    await expect(panel).toHaveAttribute('aria-busy', 'true');
    // An inert subtree remains painted under the overlay, but cannot take focus.
    await expect(panel.locator('.demo-panel')).toHaveAttribute('inert', '');
    await add.evaluate(el => (el as HTMLElement).focus());
    await expect(add).not.toBeFocused();
    await expect(panel.locator('output')).toHaveText('2 seats');
    await block.click();
    await add.press('Enter');
    await expect(panel.locator('output')).toHaveText('3 seats');
});

test('breadcrumb overflow reveals intermediate levels', async ({ page }) => {
    const demo = await open(page, 'breadcrumb', 'overflow');
    const expand = demo.getByRole('button', { name: 'Show path' });
    const links = demo.getByRole('link');
    const initial = await links.count();
    await expand.press('Enter');
    await expect.poll(() => links.count()).toBeGreaterThan(initial);
});

test('grouped actions save and revert text alignment', async ({ page }) => {
    const demo = await open(page, 'button-group', 'action');
    const preview = demo.locator('output');
    await demo.getByRole('button', { name: 'Center' }).click();
    await expect(preview).toHaveCSS('text-align', 'center');
    await demo.getByRole('button', { name: 'Save' }).click();
    await demo.getByRole('button', { name: 'Left' }).click();
    await expect(preview).toHaveCSS('text-align', 'left');
    await demo.getByRole('button', { name: 'Cancel' }).click();
    await expect(preview).toHaveCSS('text-align', 'center');
});

test('selecting a new country clears the city and limits its choices', async ({ page }) => {
    const demo = await open(page, 'data-source', 'cascading');
    const boxes = demo.getByRole('combobox');
    await boxes.first().click();
    await page.getByRole('option', { name: 'Italy' }).click();
    await boxes.last().click();
    await page.getByRole('option', { name: 'Rome' }).click();
    await expect(demo.locator('p').last()).toContainText('Italy / Rome');
    await boxes.first().click();
    await page.getByRole('option', { name: 'UK' }).click();
    await expect(demo.locator('p').last()).not.toContainText('Rome');
    await boxes.last().click();
    await expect(page.getByRole('option', { name: 'London' })).toBeVisible();
    await expect(page.getByRole('option', { name: 'Rome' })).toHaveCount(0);
});

test('a labelled divider separates two ways to join a project', async ({ page }) => {
    const demo = await open(page, 'divider', 'composition');
    await expect(demo.getByRole('separator')).toHaveText('OR');
    const code = demo.getByLabel('Invitation code');
    await expect(code).toBeVisible();
    await code.fill('TEAMS');
    await demo.getByRole('button', { name: 'Join project' }).click();
    await expect(demo.locator('output')).toHaveText('Joined TEAMS');
    await demo.getByRole('button', { name: 'Preview as guest' }).click();
    await expect(demo.locator('output')).toHaveText('Guest preview');
});

test('a speed dial closes after choosing an action', async ({ page }) => {
    const demo = await open(page, 'fab', 'speed-dial');
    const fab = demo.locator('pdx-fab').first();
    const button = fab.getByRole('button', { name: 'Actions' });
    await button.click();
    await fab.getByRole('menuitem', { name: 'New Note' }).click();
    await expect(button).toHaveAttribute('aria-expanded', 'false');
    await expect(demo.locator('.event-log')).toContainText(/note/i);
});

test('an order number follows its custom schema validator', async ({ page }) => {
    const demo = await open(page, 'form-composition', 'order-edit');
    const order = demo.getByRole('textbox', { name: /Order #/ });
    await order.fill('000');
    await demo.getByRole('button', { name: 'Submit' }).click();
    await expect(demo.locator('pdx-form-template')).toContainText('Must start with ORD-');
    await order.fill('ORD-000');
    await order.press('Tab');
    await expect(demo.locator('pdx-form-template')).not.toContainText('Must start with ORD-');
});

test('the listbox submits the selected values and excludes an unavailable reviewer', async ({ page }) => {
    const demo = await open(page, 'listbox', 'form');
    await demo.getByRole('option', { name: 'Ada Lovelace' }).click();
    await demo.getByRole('option', { name: 'Grace Hopper' }).click();
    await expect(demo.getByRole('option', { name: 'Margaret Hamilton' })).toBeDisabled();
    await demo.getByRole('button', { name: 'Submit' }).click();
    await expect(demo.locator('form ~ p strong')).toHaveText('a, g');
});

test('the resizable navbar selects a destination from the real mobile menu', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 844 });
    const demo = await open(page, 'navbar', 'responsive');
    const menu = demo.getByRole('button', { name: 'Toggle menu' });
    await expect(menu).toBeVisible();
    await menu.click();
    await demo.getByRole('link', { name: 'Projects' }).click();
    await expect(demo.locator('output')).toHaveText('Projects');
    await expect(menu).toHaveAttribute('aria-expanded', 'false');
});

test('the loading state has no fabricated progress value', async ({ page }) => {
    const demo = await open(page, 'progress', 'linear');
    const bars = demo.getByRole('progressbar');
    await expect(bars).toHaveCount(4);
    await expect(bars.first()).toHaveAttribute('aria-valuenow', '65');
    expect(await bars.last().getAttribute('aria-valuenow')).toBeNull();
});

test('keyboard sorting reorders only the lifted task', async ({ page }) => {
    const demo = await open(page, 'sortable-list', 'drag');
    const handles = demo.getByRole('button', { name: /Reorder/ });
    const titles = () => handles.evaluateAll(els => els.map(el => el.getAttribute('aria-label')));
    const original = await titles();
    expect(original.length).toBeGreaterThan(2);
    await handles.first().press('Space');
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('Enter');
    await expect.poll(titles).toEqual([original[1], original[0], ...original.slice(2)]);
});

test('collapsing and restoring a pane recovers its width', async ({ page }) => {
    const demo = await open(page, 'splitter', 'collapsible');
    const handle = demo.getByRole('separator');
    const width = () => demo.locator('.pane-left').evaluate(el => Math.round(el.getBoundingClientRect().width));
    const initial = await width();
    expect(initial).toBeGreaterThan(0);
    await handle.dblclick();
    await expect.poll(width).toBe(0);
    await expect(handle).toHaveAttribute('aria-valuenow', '0');
    await handle.dblclick();
    await expect.poll(width).toBe(initial);
});

test('the alignment group has a single keyboard selection', async ({ page }) => {
    const demo = await open(page, 'toggle', 'in-group-single');
    await demo.getByRole('radio', { name: 'Left' }).press('ArrowRight');
    await expect(demo.getByRole('radio', { name: 'Center' })).toBeChecked();
    await expect(demo.getByRole('radio', { checked: true })).toHaveCount(1);
});
