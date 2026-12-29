import { test, expect, hydrated, type Page } from './fixture';

async function open(page: Page, name: string, section: string, key = name) {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/components/pdx-' + key, { waitUntil: 'domcontentloaded' });
    await hydrated(page);
    if (name.startsWith('data-grid-') || name === 'overlay-stack' || name === 'form-advanced') await page.locator('.cmp-examples').getByRole('tab', { name: name === 'overlay-stack' ? 'Overlay stack' : name === 'form-advanced' ? 'Advanced' : 'Filtering', exact: true }).click();
    const host = page.locator('app-comp-' + name).first();
    await expect(host.locator('.demo-section')).toHaveCount(['autocomplete', 'avatar', 'chart'].includes(name) ? 8 : 7);
    return host.locator('app-demo-comp-' + name + '-' + section);
}

test('a keyboard choice transfers the selected plan and leaves the unavailable plan disabled', async ({ page }) => {
    const demo = await open(page, 'card', 'interactive');
    const starter = demo.getByRole('button', { name: /Starter/ });
    await starter.press('Enter');
    await expect(starter).toHaveAttribute('aria-pressed', 'true');
    await expect(demo.getByRole('button', { name: /Enterprise/ })).toBeDisabled();
    await demo.getByRole('button', { name: /Team/ }).press('Space');
    await expect(starter).not.toHaveAttribute('aria-pressed', 'true');
    await expect(demo.getByRole('status')).toContainText('Team');
});

test('a leaf commits its full location path', async ({ page }) => {
    const demo = await open(page, 'cascader', 'basic');
    await demo.getByRole('combobox', { name: 'Select location' }).press('ArrowDown');
    for (const key of ['ArrowRight', 'ArrowRight', 'ArrowDown', 'Enter']) await page.keyboard.press(key);
    await expect(demo).toContainText('Europe / Italy / Milan');
});

test('the bar chart exposes its values as a table', async ({ page }) => {
    const demo = await open(page, 'chart', 'bar');
    await expect(demo.getByRole('row', { name: /Q4 5,900 4,600 1,700/ })).toHaveCount(1);
});

test('the category filter restricts the rows to the selected category', async ({ page }) => {
    const demo = await open(page, 'data-grid-filtering', 'enum-multi', 'data-grid');
    await demo.getByRole('combobox', { name: 'Filter Category' }).click();
    await page.getByRole('option', { name: 'Electronics' }).click();
    await page.keyboard.press('Escape');
    await expect(demo.getByRole('gridcell', { name: 'Electronics', exact: true })).toHaveCount(10);
    await expect(demo.getByRole('gridcell', { name: 'Clothing', exact: true })).toHaveCount(0);
});

test('only correcting the rejected value lets a submission succeed', async ({ page }) => {
    const demo = await open(page, 'error-boundary', 'async-action');
    const submit = demo.getByRole('button', { name: 'Submit form' });
    await submit.click();
    await expect(demo.getByRole('alert')).toContainText('valid email');
    await submit.click();
    await expect(demo.getByRole('alert')).toContainText('valid email');
    await demo.getByLabel('Contact email').fill('valid@example.com');
    await submit.click();
    await expect(demo.getByRole('alert')).toHaveCount(0);
    await expect(demo.getByRole('status')).toContainText('valid@example.com');
});

test('the password confirmation compares the two fields on blur', async ({ page }) => {
    const demo = await open(page, 'form-advanced', 'cross-field', 'form');
    const passwords = demo.locator('input[type=password]');
    await passwords.first().fill('123456a');
    const confirmation = passwords.nth(1);
    await confirmation.fill('123456b');
    await demo.getByRole('combobox', { name: 'Start Date' }).focus();
    await expect(demo.locator('pdx-form-field').nth(1)).toContainText('Passwords do not match');
    await confirmation.fill('123456a');
    await demo.getByRole('combobox', { name: 'Start Date' }).focus();
    await expect(demo.locator('pdx-form-field').nth(1)).not.toContainText('Passwords do not match');
});

test('a rotation updates the edits and can be saved as PNG', async ({ page }) => {
    const demo = await open(page, 'image-editor', 'basic');
    const edits = demo.locator('pre.edits code');
    const before = await edits.innerText();
    await demo.getByRole('button', { name: 'Rotate', exact: true }).click();
    await demo.locator('[data-part="rotateRightButton"]').click();
    await expect(edits).not.toHaveText(before);
    await expect(edits).toContainText('"rotation":90');
    await demo.getByRole('button', { name: 'Save', exact: true }).click();
    await expect(demo.locator('.demo-row')).toContainText(/Exported .*image\/png/);
});

test('a mention inserts the highlighted person', async ({ page }) => {
    const demo = await open(page, 'mention', 'basic');
    const input = demo.getByRole('textbox', { name: 'Comment' });
    await input.click();
    await page.keyboard.type('Hello @');
    await expect(page.getByRole('option', { name: /Alice Johnson/ })).toBeVisible();
    await page.keyboard.press('Enter');
    await expect(input).toHaveValue(/Hello @Alice Johnson/);
});

test('the overlay reports either choice back to the caller', async ({ page }) => {
    const demo = await open(page, 'overlay-stack', 'confirm', 'dialog');
    for (const [label, result] of [['Discard', 'false (cancelled)'], ['Save', 'true (confirmed)']]) {
        await demo.getByRole('button', { name: 'dialog.confirm()' }).click();
        await page.getByRole('button', { name: label, exact: true }).click();
        await expect(demo).toContainText(result);
    }
});

test('radio arrow keys transfer the checked state', async ({ page }) => {
    const demo = await open(page, 'radio', 'group');
    const standard = demo.getByRole('radio', { name: /Standard/ });
    await standard.press('ArrowRight');
    await expect(demo.getByRole('radio', { name: /Express/ })).toBeChecked();
    await expect(standard).not.toBeChecked();
});

test('a segmented billing period is part of the submitted form data', async ({ page }) => {
    const demo = await open(page, 'segmented', 'form');
    await demo.getByRole('radio', { name: 'Yearly' }).click();
    await demo.getByRole('button', { name: 'Submit' }).click();
    await expect(demo.getByRole('status')).toHaveText('Period: yearly');
});

test('switches expose checked and disabled states', async ({ page }) => {
    const demo = await open(page, 'switch', 'basic');
    const notifications = demo.getByRole('switch', { name: 'Notifications' });
    await notifications.press('Space');
    await expect(notifications).toBeChecked();
    const fixed = demo.getByRole('switch', { name: 'Disabled on' });
    await expect(fixed).toBeDisabled();
    await expect(fixed).toBeChecked();
});

test('the same post updates the character and word counters', async ({ page }) => {
    const demo = await open(page, 'textarea', 'count');
    await demo.getByRole('textbox', { name: 'Post' }).fill('Hello world');
    await expect(demo).toContainText('2 words');
    await expect(demo).toContainText('11/500');
});

test('multiple formatting options remain pressed together', async ({ page }) => {
    const demo = await open(page, 'toggle-group', 'multiple');
    await demo.getByRole('button', { name: 'Italic' }).click();
    for (const name of ['Bold', 'Italic']) await expect(demo.getByRole('button', { name })).toHaveAttribute('aria-pressed', 'true');
    await expect(demo.getByText('bold,italic', { exact: true })).toBeVisible();
});

test('a new tag can be created with the keyboard', async ({ page }) => {
    const demo = await open(page, 'autocomplete', 'creatable');
    await demo.getByRole('combobox').click();
    await page.keyboard.type('Design review');
    await page.keyboard.press('Enter');
    await expect(demo.locator('.result').first()).toHaveText('Tag: Design review');
    await expect(demo).toContainText('Created: Design review');
});

test('initials use first and last names or the first two letters of a single name', async ({ page }) => {
    const demo = await open(page, 'avatar', 'initials');
    await expect(demo.getByRole('img', { name: 'Mary Kim Lee' })).toHaveText('ML');
    await expect(demo.getByRole('img', { name: 'Bob' })).toHaveText('BO');
});
