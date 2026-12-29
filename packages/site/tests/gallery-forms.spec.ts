import { test, expect, hydrated, type Page } from './fixture';

async function open(page: Page, name: string, key = name, count = 4) {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/components/pdx-' + key, { waitUntil: 'domcontentloaded' });
    await hydrated(page);
    if (name.startsWith('data-grid-')) await page.locator('.cmp-examples').getByRole('tab', { name: name.endsWith('editing') ? 'Editing' : 'Selection', exact: true }).click();
    const host = page.locator('app-comp-' + name).first();
    await expect(host.locator('.demo-section')).toHaveCount(count);
    return host;
}

test('the destructive confirmation requires the exact phrase', async ({ page }) => {
    const host = await open(page, 'alert-dialog');
    const section = host.locator('app-demo-comp-alert-dialog-type-to-confirm');
    await section.getByRole('button', { name: 'Delete Account' }).click();
    const dialog = page.getByRole('alertdialog');
    const confirm = dialog.getByRole('button', { name: 'Delete Account' });
    await dialog.locator('input').fill('deleted');
    await expect(confirm).toBeDisabled();
    await dialog.locator('input').fill('DELETE');
    await confirm.click();
    await expect(dialog).toBeHidden();
});

test('the service desk intercepts navigation and omits restricted destinations', async ({ page }) => {
    const host = await open(page, 'app-shell');
    const section = host.locator('app-demo-comp-app-shell-basic');
    const address = page.url();
    await section.getByRole('link', { name: 'Tickets' }).click();
    await expect(section.getByRole('main')).toContainText('/demo/tickets');
    expect(page.url()).toBe(address);
    await section.getByRole('button', { name: 'All', exact: true }).click();
    await expect(section.getByRole('link', { name: 'Customers' })).toBeVisible();
    await expect(section.getByText('Billing', { exact: true })).toHaveCount(0);
});

test('a checkbox toggles membership without losing its siblings', async ({ page }) => {
    const host = await open(page, 'checkbox-group');
    const item = host.getByRole('checkbox', { name: 'Marketing' });
    const output = host.locator('[data-test=interests-out]');
    await item.press('Space');
    await expect(output).toHaveText('Selected: code, design, marketing');
    await item.press('Space');
    await expect(output).toHaveText('Selected: code, design');
});

test('cell editing commits with Enter and rolls back with Escape', async ({ page }) => {
    const host = await open(page, 'data-grid-editing', 'data-grid');
    const grid = host.locator('app-demo-comp-data-grid-editing-cell-edit pdx-data-grid');
    const input = grid.locator('[role=gridcell] input:not([type=checkbox])').first();
    await grid.getByText('Alice Johnson', { exact: true }).first().dblclick();
    await input.fill('Alice Hall');
    await input.press('Enter');
    await grid.getByText('Alice Hall', { exact: true }).first().dblclick();
    await input.fill('Cancelled');
    await input.press('Escape');
    await expect(grid.getByText('Alice Hall', { exact: true })).toBeVisible();
});

test('selecting and clearing a row updates the selection event', async ({ page }) => {
    const host = await open(page, 'data-grid-selection', 'data-grid');
    const demo = host.locator('app-demo-comp-data-grid-selection-multiple');
    const check = demo.getByRole('checkbox', { name: 'Select row 1', exact: true });
    await check.click();
    await expect(demo.locator('#sel-log')).toContainText('1 row selected: IDs [1]');
    await check.click();
    await expect(demo.locator('#sel-log')).toContainText('0 rows selected: IDs []');
});

test('the profile drawer discards cancelled edits and keeps saved changes', async ({ page }) => {
    const host = await open(page, 'drawer');
    const demo = host.locator('app-demo-comp-drawer-form-drawer');
    const edit = demo.getByRole('button', { name: 'Edit Profile' });
    const name = page.locator('input[placeholder="Full name"]');
    await edit.click();
    const original = await name.inputValue();
    await name.fill('Discard me');
    await page.getByRole('button', { name: 'Cancel', exact: true }).click();
    await edit.click();
    await expect(name).toHaveValue(original);
    await name.fill('Val Lee');
    await page.getByRole('button', { name: 'Save Changes' }).click();
    await expect(demo.locator('output')).toContainText('Val Lee');
    await edit.click();
    await expect(name).toHaveValue('Val Lee');
});

test('creating a first document replaces the empty state and removal brings it back', async ({ page }) => {
    const host = await open(page, 'empty-state');
    const demo = host.locator('app-demo-comp-empty-state-with-action');
    const create = demo.getByRole('button', { name: 'Create Document' });
    await create.click();
    await expect(create).toBeHidden();
    await expect(demo.getByText('Untitled document', { exact: true })).toBeVisible();
    await demo.getByRole('button', { name: 'Remove' }).click();
    await expect(create).toBeVisible();
    const error = host.locator('app-demo-comp-empty-state-error');
    await error.getByRole('button', { name: 'Retry' }).press('Enter');
    await expect(error.getByRole('listitem')).toHaveCount(2);
});

test('the contacts list enforces its bounds', async ({ page }) => {
    const host = await open(page, 'field-list');
    const demo = host.locator('app-demo-comp-field-list-min-max');
    const add = demo.getByRole('button', { name: /Add contact/ });
    await expect(demo.getByRole('textbox', { name: 'Name', exact: true })).toHaveCount(1);
    await add.click();
    await add.click();
    await expect(demo.getByRole('textbox', { name: 'Name', exact: true })).toHaveCount(3);
    await expect(add).toBeHidden();
});

test('joining filters recomputes the grid without losing the two predicates', async ({ page }) => {
    const host = await open(page, 'filter-builder', 'filter-builder', 5);
    const demo = host.locator('app-demo-comp-filter-builder-basic');
    const rows = demo.locator('pdx-data-grid [data-part=row]');
    await expect(rows.first()).toBeVisible();
    const count = await rows.count();
    await demo.getByText('Match any', { exact: true }).click();
    await expect.poll(() => rows.count()).toBeGreaterThan(count);
    await demo.getByText('Match all', { exact: true }).click();
    await expect(rows).toHaveCount(count);
});

test('the flag directory finds Italy and handles an unknown region', async ({ page }) => {
    const host = await open(page, 'flag');
    const demo = host.locator('app-demo-comp-flag-every');
    const search = demo.locator('input');
    await demo.locator('[data-test=flag-count]').scrollIntoViewIfNeeded();
    const italy = await page.evaluate(() => new Intl.DisplayNames([document.documentElement.lang || navigator.language], { type: 'region' }).of('IT'));
    await search.fill(italy!);
    await demo.locator('[data-test=flag-count]').scrollIntoViewIfNeeded();
    await expect(demo.locator('.flag-cell code')).toHaveText(['IT']);
    await search.fill('not a region');
    await expect(demo.locator('[data-test=flag-count]')).toHaveText(/^0 of /);
});

test('form action defaults submit and reset a real draft, custom actions update publication state', async ({ page }) => {
    const host = await open(page, 'form-actions');
    const demo = host.locator('app-demo-comp-form-actions-default');
    const title = demo.getByLabel('Title');
    await expect(title).toBeVisible();
    const original = await title.inputValue();
    await title.fill('Release notes');
    await demo.getByRole('button', { name: 'Save' }).click();
    await expect(demo.locator('output')).toContainText('Release notes');
    await title.fill('Unfinished');
    await demo.getByRole('button', { name: 'Reset' }).click();
    await expect(title).toHaveValue(original);
    const align = host.locator('app-demo-comp-form-actions-alignment');
    await expect(align.locator('form')).toHaveCount(4);
    await align.getByRole('button', { name: 'Save' }).nth(1).click();
    await expect(align.locator('output')).toHaveText('Saved · center');
    await align.getByRole('button', { name: 'Cancel' }).last().click();
    await expect(align.locator('output')).toHaveText('Cancelled · between');
    const flow = host.locator('app-demo-comp-form-actions-submit-only');
    await flow.getByRole('button', { name: 'Continue' }).press('Enter');
    await flow.getByRole('button', { name: 'Back to summary' }).click();
    await expect(flow.getByRole('button', { name: 'Continue' })).toBeVisible();
    const custom = host.locator('app-demo-comp-form-actions-custom-buttons');
    await custom.getByRole('button', { name: 'Save draft' }).click();
    await expect(custom.locator('output')).toHaveText('Draft saved');
    await custom.getByRole('button', { name: 'Publish' }).click();
    await expect(custom.locator('output')).toHaveText('Published');
});
