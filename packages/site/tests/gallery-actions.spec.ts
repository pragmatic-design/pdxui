import { test, expect, hydrated, type Page } from './fixture';

const features: Record<string, [string, string]> = {
    'data-grid-grouping': ['data-grid', 'Grouping'],
    'number-masked': ['number-input', 'Number and mask'],
    'password-search': ['password-input', 'Password and search'],
};

async function gallery(page: Page, name: string) {
    await page.setViewportSize({ width: 375, height: 844 });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    const [key, tab] = features[name] ?? [name];
    await page.goto('/components/pdx-' + key, { waitUntil: 'domcontentloaded' });
    await hydrated(page);
    if (tab) await page.locator('.cmp-examples').getByRole('tab', { name: tab, exact: true }).click();
    const host = page.locator('app-comp-' + name).first();
    const sourceCounts: Record<string, number> = { 'file-manager': 4, 'json-editor': 3, 'context-menu': 3, 'navigation-menu': 3 };
    await expect(host.locator('details.source-block')).toHaveCount(sourceCounts[name] ?? 2);
    await expect(page.locator('app-playground-panel')).toHaveCount(1);
    await expect(host.locator('app-playground-panel')).toHaveJSProperty('tag', 'pdx-' + key);
    expect(await host.evaluate(el => Array.from(el.querySelectorAll('.demo-section, app-playground-panel'),
        node => node.matches('.demo-section') ? 'demo' : 'playground').slice(0, 3))).toEqual(['demo', 'playground', 'demo']);
    await expect(host.locator('app-props-playground')).toHaveCount(0);
    return host;
}

test('patient actions create a record and let the reader inspect the export', async ({ page }) => {
    const host = await gallery(page, 'page-header');
    await host.getByRole('button', { name: 'New patient' }).press('Enter');
    await host.getByLabel('Patient name').fill('Alex Green');
    await host.getByLabel('Patient name').press('Enter');
    await expect(host.getByRole('status')).toContainText('Alex Green');
    await host.getByRole('button', { name: 'Preview export' }).click();
    await expect(host.getByLabel('Export preview')).toContainText('Alex Green');
});

test('notifications fit a compact container and demonstrate a provider without a bell', async ({ page }) => {
    const host = await gallery(page, 'notification-center');
    await page.setViewportSize({ width: 1280, height: 844 });
    await host.evaluate(el => { el.style.display = 'block'; el.style.inlineSize = '305px'; });
    const provider = host.locator('app-demo-comp-notification-center-provider');
    await expect.poll(() => provider.locator('section').evaluate(el => el.scrollWidth - el.clientWidth)).toBeLessThan(2);
    await provider.getByRole('button', { name: 'Load inbox' }).press('Enter');
    await expect(provider.locator('output')).toContainText('1 unread');
    await provider.getByRole('button', { name: 'Mark all read' }).click();
    await expect(provider.locator('output')).toContainText('0 unread');
    await host.getByRole('button', { name: 'Send one' }).click();
    await expect(host.getByRole('button', { name: 'Notifications, 5 unread' })).toBeVisible();
});

test('the password and search examples share a reachable gallery', async ({ page }) => {
    const host = await gallery(page, 'password-search');
    const input = host.locator('pdx-password-input input').first();
    await host.getByRole('button', { name: 'Show password' }).first().press('Enter');
    await expect(input).toHaveAttribute('type', 'text');
    await host.locator('input[placeholder="Search users..."]').fill('alex');
    await expect(host.locator('input[placeholder="Search users..."]')).toHaveValue('alex');
});

test('the action bar reports a partial failure and can retry the failed row', async ({ page }) => {
    const host = await gallery(page, 'bulk-actions');
    const results = host.locator('app-demo-comp-bulk-actions-results');
    await results.getByRole('button', { name: 'Approve' }).press('Enter');
    await expect(results.getByRole('alert')).toBeVisible();
    await results.getByRole('button', { name: /retry/i }).click();
    await expect(results.getByRole('status')).toContainText('1 succeeded');
    await expect(results.getByRole('alert')).toHaveCount(0);
});

test('the document menu works from the keyboard and records the selection', async ({ page }) => {
    const host = await gallery(page, 'context-menu');
    await host.getByRole('group', { name: 'Document area' }).press('Shift+F10');
    await expect(page.getByRole('menuitem', { name: /Cut/ })).toBeFocused();
    await page.keyboard.press('ArrowDown');
    await expect(page.getByRole('menuitem', { name: /Copy/ })).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(host.locator('#ctx-log')).toContainText('pdx-select: copy');
});

test('copy uses the value on screen and reports the result', async ({ page, context }) => {
    await context.grantPermissions(['clipboard-write', 'clipboard-read']);
    const host = await gallery(page, 'copy-button');
    const token = await host.locator('#demo-copy-token').innerText();
    await host.getByRole('button', { name: 'Copy the token' }).press('Enter');
    await expect(host.locator('app-demo-comp-copy-button-from strong')).toHaveText(token);
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(token);
});

test('an initial grid grouping can be removed from the keyboard', async ({ page }) => {
    const host = await gallery(page, 'data-grid-grouping');
    const remove = host.getByRole('button', { name: 'Remove group Category' });
    await remove.press('Enter');
    await expect(remove).toHaveCount(0);
    await expect(host.locator('app-demo-comp-data-grid-grouping-programmatic [data-part=row]').first()).toBeVisible();
});

test('a report can resume without starting again', async ({ page }) => {
    const host = await gallery(page, 'file-manager');
    const demo = host.locator('app-demo-comp-file-manager-transfer');
    await demo.locator('[data-part=entryName]').filter({ hasText: 'items.csv' }).dblclick();
    await expect(demo.locator('output')).toHaveText('Paused · 8 / 28 bytes');
    await demo.getByRole('button', { name: 'Resume download' }).press('Enter');
    await expect(demo.locator('output')).toHaveText('Ready · 28 / 28 bytes');
    await demo.getByRole('button', { name: 'Cancel' }).click();
    await expect(demo.locator('output')).toContainText('Cancelled');
});

test('the profile rejects an empty name and accepts a valid one', async ({ page }) => {
    const host = await gallery(page, 'form-template');
    const demo = host.locator('app-demo-comp-form-template-schema-driven');
    const submit = demo.getByRole('button', { name: 'Submit' });
    await submit.press('Enter');
    await expect(demo.locator('.submitted code')).toHaveText('—');
    await demo.locator('input').first().fill('Alex');
    await submit.click();
    await expect(demo.locator('.submitted code')).toContainText('"fullName":"Alex"');
});

test('skipping and restoring an invoice keeps the recurrence rule intact', async ({ page }) => {
    const host = await gallery(page, 'recurrence-editor');
    const rule = await host.locator('.rule').innerText();
    const first = host.getByRole('button', { name: 'Skip 2026-03-17' });
    await first.press('Enter');
    await expect(first).toHaveCount(0);
    await host.getByRole('button', { name: 'Restore 2026-03-17' }).click();
    await expect(first).toBeVisible();
    await expect(host.locator('.rule')).toHaveText(rule);
    await host.getByRole('button', { name: 'Submit' }).press('Enter');
    await expect(host.locator('app-demo-comp-recurrence-editor-form form code')).toHaveText('FREQ=YEARLY;BYMONTH=6,7');
});

test('bottom navigation clears only the selected destination badge', async ({ page }) => {
    const host = await gallery(page, 'bottom-nav');
    const bar = host.locator('app-demo-comp-bottom-nav-with-badges');
    const alerts = bar.locator('[data-nav-key=notifications]');
    await expect(alerts.locator('[data-part=badge]')).toHaveText('12');
    await alerts.press('Enter');
    await expect(alerts).toHaveAttribute('aria-current', 'page');
    await expect(alerts.locator('[data-part=badge]')).toHaveCount(0);
    await expect(bar.locator('[data-nav-key=messages] [data-part=badge]')).toHaveText('3');
});

test('the editable team keeps its draft separate from the read-only example', async ({ page }) => {
    const host = await gallery(page, 'entity-grid');
    const example = host.locator('app-demo-comp-entity-grid-full-crud');
    await example.getByRole('button', { name: 'Edit Alice Johnson' }).press('Enter');
    const name = page.locator('.pdx-edit-drawer-body input:visible').first();
    await expect(name).toHaveValue('Alice Johnson');
    await name.fill('Alice Martin');
    await page.getByRole('button', { name: 'Save', exact: true }).click();
    await expect(example.locator('.event-log')).toContainText('pdx-update');
    await expect(example.getByRole('button', { name: 'Edit Alice Martin' })).toBeVisible();
    const view = host.locator('app-demo-comp-entity-grid-read-only');
    await expect(view.getByText('Alice Johnson', { exact: true })).toBeVisible();
    await expect(view.getByRole('button', { name: /New|Edit |Delete / })).toHaveCount(0);
});

test('highlight follows a folded query and clears every match', async ({ page }) => {
    const host = await gallery(page, 'highlight');
    const query = host.getByLabel('Search the places');
    await query.fill('cafe');
    const matches = host.locator('.results mark');
    await expect(matches.first()).toHaveText('Café');
    await expect(matches.nth(1)).toHaveText('CAFÉ');
    await query.clear();
    await expect(matches).toHaveCount(0);
});

test('JSON edits and removing a tag update the same document', async ({ page }) => {
    const host = await gallery(page, 'json-editor');
    const demo = host.locator('app-demo-comp-json-editor-object');
    const input = demo.getByRole('textbox', { name: 'Name', exact: true });
    await input.fill('New client');
    await input.press('Tab');
    await demo.getByRole('button', { name: 'Remove vip' }).press('Enter');
    const doc = JSON.parse(await demo.locator('.json-out').innerText());
    expect(doc.name).toBe('New client');
    expect(doc.tags).toEqual(['eu']);
});

test('a license plate keeps punctuation out of the model', async ({ page }) => {
    const host = await gallery(page, 'masked-input');
    const demo = host.locator('app-demo-comp-masked-input-custom-pattern');
    const input = demo.locator('input');
    await input.pressSequentially('AB123CD');
    await expect(input).toHaveValue('AB-123-CD');
    await expect(demo.locator('output')).toHaveText('Ready to register AB123CD');
    await input.press('Backspace');
    await expect(demo.locator('output')).toHaveText('Characters remaining: 1');
});

test('shortlisting orders keeps the requested column count', async ({ page }) => {
    const host = await gallery(page, 'masonry');
    const demo = host.locator('app-demo-comp-masonry-four-columns');
    await demo.getByRole('slider').press('Home');
    await demo.getByRole('button', { name: 'Shortlist' }).press('Enter');
    await expect(demo.locator('.masonry-card')).toHaveText(['3', '6', '9', '12']);
    await expect(demo.locator('output')).toContainText('4 orders');
    await demo.getByRole('button', { name: 'Show all' }).click();
    await expect(demo.locator('.masonry-card')).toHaveCount(12);
    await expect(demo.getByRole('slider')).toHaveValue('1');
});

test('battery measurements expose the minimum and maximum', async ({ page }) => {
    const host = await gallery(page, 'meter');
    const slider = host.getByRole('slider');
    const meter = host.getByRole('meter', { name: 'Battery' });
    await slider.press('Home');
    await expect(meter).toHaveAttribute('aria-valuenow', '0');
    await slider.press('End');
    await expect(meter).toHaveAttribute('aria-valuenow', '100');
});

test('external controls open and close a navigation disclosure', async ({ page }) => {
    const host = await gallery(page, 'navigation-menu');
    const demo = host.locator('app-demo-comp-navigation-menu-featured');
    await demo.getByRole('button', { name: 'Open Community' }).press('Enter');
    const trigger = demo.getByRole('button', { name: 'Community', exact: true });
    await expect(trigger).toHaveAttribute('aria-expanded', 'true');
    await demo.getByRole('button', { name: 'Close', exact: true }).press('Enter');
    await expect(trigger).toHaveAttribute('aria-expanded', 'false');
});

test('number and mask keeps arrow steps within the configured maximum', async ({ page }) => {
    const host = await gallery(page, 'number-masked');
    const input = host.locator('pdx-number-input input').first();
    // With no steppers the caret selects the digit. Exercise both tens and units.
    await input.press('Home');
    await input.press('ArrowRight');
    await input.press('ArrowUp');
    await expect(input).toHaveValue('52');
    await input.press('ArrowDown');
    await expect(input).toHaveValue('42');
    await input.press('End');
    await input.press('ArrowUp');
    await expect(input).toHaveValue('43');
    await input.fill('100');
    await input.press('End');
    await input.press('ArrowUp');
    await expect(input).toHaveValue('100');
});

test('cancelling an invoice deletion preserves the item and restores focus', async ({ page }) => {
    const host = await gallery(page, 'popconfirm');
    const rows = host.locator('ul.rows li');
    const remove = rows.first().getByRole('button', { name: 'Delete' });
    await remove.press('Enter');
    await expect(page.getByRole('button', { name: 'Cancel' })).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(remove).toBeFocused();
    await expect(rows).toHaveCount(3);
});

test('nav menu commits a query and restores the previous view on Back', async ({ page }) => {
    await page.goto('/components/pdx-nav-menu?keep=yes', { waitUntil: 'domcontentloaded' });
    await hydrated(page);
    const demo = page.locator('app-demo-comp-nav-menu-router');
    await expect(demo.locator('output')).toHaveText('Pending orders');
    const original = await page.evaluateHandle(() => document);
    await demo.locator('a[href="?orders=shipped"]').press('Enter');
    await expect(demo.locator('output')).toHaveText('Shipped orders');
    expect(new URL(page.url()).searchParams.get('keep')).toBe('yes');
    expect(new URL(page.url()).searchParams.get('orders')).toBe('shipped');
    await page.goBack();
    await expect(demo.locator('output')).toHaveText('Pending orders');
    expect(await page.evaluate(doc => doc === document, original)).toBe(true);
});

test('a keyboard menu stays anchored during focus scroll and a pointer menu closes on scroll', async ({ page }) => {
    const host = await gallery(page, 'context-menu');
    const target = host.getByRole('group', { name: 'Document area' });
    // Leave room beneath the opener so viewport clamping does not mask the movement.
    await target.evaluate(el => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
    await target.press('Shift+F10');
    const cut = page.getByRole('menuitem', { name: /Cut/ });
    await expect(cut).toBeFocused();
    const offset = async () => {
        const [area, item] = await Promise.all([target.boundingBox(), cut.boundingBox()]);
        return area && item ? Math.round(item.y - area.y) : null;
    };
    const start = await offset();
    expect(start).not.toBeNull();
    const scroll = () => target.evaluate(el => new Promise<void>(resolve => {
        let parent = el.parentElement;
        while (parent && !(parent.scrollHeight > parent.clientHeight && /auto|scroll/.test(getComputedStyle(parent).overflowY))) {
            parent = parent.parentElement;
        }
        const scroller = parent && parent !== document.scrollingElement ? parent : window;
        scroller.addEventListener('scroll', () => requestAnimationFrame(() => resolve()), { once: true });
        scroller.scrollBy({ top: 24, behavior: 'instant' });
    }));
    await scroll();
    await expect(cut).toBeFocused();
    expect(await offset()).toBe(start);
    await page.keyboard.press('Escape');
    await expect(target).toBeFocused();
    await target.click({ button: 'right' });
    await expect(cut).toBeFocused();
    await scroll();
    await expect(cut).toBeHidden();
});
