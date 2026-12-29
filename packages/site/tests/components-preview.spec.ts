// The Components page's preview avatar shows the person it names (#1921).
//
// The page wrote <pdx-avatar name="Ada Lovelace">, and pdx-avatar read the person's name from `alt`:
// the preview showed "?", hidden from screen readers. `name` is the avatar's prop for a person now.
import { test, expect } from './fixture';

test('advanced timeline stays reachable from the player without a second catalog entry', async ({ page }) => {
    await page.goto('/components/pdx-video-player');
    await expect(page.locator('.cmp-nav-link[href="/components/pdx-video-editor"]')).toHaveCount(0);
    const advanced = page.getByRole('link', { name: 'Advanced timeline, sequences and export' });
    await expect(advanced).toHaveAttribute('href', '/components/pdx-video-editor');
    await advanced.click();
    await expect(page.locator('app-demo-comp-video-editor-sequence')).toBeVisible();
    await expect(page.getByRole('link', { name: 'Back to Video player' })).toHaveAttribute('href', '/components/pdx-video-player');
});

test('the preview avatar shows Ada Lovelace\'s initials and is named after her', async ({ page }) => {
    await page.goto('/components', { waitUntil: 'networkidle' });
    const box = page.locator('pdx-avatar[name="Ada Lovelace"] [data-part="root"]').first();
    await expect(box.locator('[data-part="fallback"]')).toHaveText('AL');
    await expect(box).toHaveAttribute('role', 'img');
    await expect(box).toHaveAttribute('aria-label', 'Ada Lovelace');
});

test('the preview registers its controls and icons without loading unrelated widgets', async ({ page }) => {
    await page.goto('/components', { waitUntil: 'networkidle' });
    const tags = await page.locator('.ci-preview').evaluate(el =>
        [...el.querySelectorAll('*')].filter(n => n.localName.startsWith('pdx-') && !customElements.get(n.localName)).map(n => n.localName));
    expect(tags).toEqual([]);
    const cards = page.locator('.ci-card');
    expect(await cards.count()).toBeGreaterThan(100);
    await expect(cards.locator('pdx-icon svg')).toHaveCount(await cards.count());
    expect(await page.evaluate(() => ['pdx-data-grid', 'pdx-rich-text', 'pdx-scheduler'].filter(tag => customElements.get(tag)))).toEqual([]);
});

test('opening the button playground leaves unrelated widgets unregistered', async ({ page }) => {
    await page.goto('/components/pdx-button', { waitUntil: 'networkidle' });
    await page.getByRole('button', { name: 'Open playground' }).click();
    await expect(page.locator('#playground pdx-button button').first()).toBeVisible();
    expect(await page.evaluate(() => ['pdx-data-grid', 'pdx-rich-text', 'pdx-scheduler'].filter(tag => customElements.get(tag)))).toEqual([]);
});

test('the component index and the sidebar follow the gallery order, including aliases', async ({ page }) => {
    await page.goto('/components', { waitUntil: 'networkidle' });
    const tags = await page.locator('.ci-card').evaluateAll(cards => cards.map(c => c.getAttribute('href')));
    expect(tags.slice(0, 4)).toEqual(['/components/pdx-icon', '/components/pdx-flag', '/components/pdx-button', '/components/pdx-button-group']);
    expect(new Set(tags).size).toBe(tags.length);
    expect(tags).toContain('/components/pdx-otp-input');
    expect(tags).toContain('/components/pdx-video-player');
    expect(tags).not.toContain('/components/pdx-video-editor');
    const sections = await page.locator('.ci-cat-title').allTextContents();
    expect(sections).toContain('Data / DataGrid');
    await page.locator('.ci-card[href="/components/pdx-command"]').click();
    await expect(page.locator('.cmp-nav-link')).toHaveCount(tags.length);
    expect(await page.locator('.cmp-nav-link').evaluateAll(links => links.map(l => l.getAttribute('href')))).toEqual(tags);
    expect(await page.locator('.cmp-nav-cat').allTextContents()).toEqual(sections);
});

test('a reused playground loads its new tag and reports a missing module', async ({ page }) => {
    await page.goto('/components/pdx-button', { waitUntil: 'networkidle' });
    await page.getByRole('button', { name: 'Open playground' }).click();
    const demo = page.locator('#playground app-props-playground');
    await expect(demo.locator('.pp-stage pdx-button button')).toBeVisible();
    const change = (tag: string) => demo.evaluate((el, name) => { Object.assign(el, { tag: name }); }, tag);
    await page.route('**/*', route => route.request().resourceType() === 'script' ? route.abort() : route.continue());
    await change('pdx-scheduler');
    await expect(demo.getByRole('alert')).toContainText('pdx-scheduler');
    await change('pdx-button');
    await expect(demo.getByRole('alert')).toHaveCount(0);
    await expect(demo.locator('.pp-stage pdx-button button')).toBeVisible();
});

test('a shared menu resolves the actual grid cell, row and board card', async ({ page }) => {
    await page.goto('/components/pdx-context-menu', { waitUntil: 'networkidle' });
    await page.getByRole('button', { name: 'Compare tasks' }).click();
    const grid = page.getByRole('grid', { name: 'Task details' });
    await grid.getByRole('columnheader', { name: /Task/ }).click();
    await expect(grid.locator('[data-row-id]').first()).toHaveAttribute('data-row-id', 'audit');
    const row = grid.locator('[data-row-id="release"]');
    const cell = row.locator('[data-field="status"]');
    await cell.click({ button: 'right' });
    await page.getByRole('menuitem', { name: 'Read status' }).click();
    const result = page.locator('app-demo-comp-context-menu-disabled-items output');
    await expect(result).toHaveText('todo');
    await row.dispatchEvent('contextmenu', { bubbles: true, cancelable: true, clientX: 120, clientY: 120 });
    await expect(page.getByRole('menuitem', { name: 'Read status' })).toHaveCount(0);
    await page.getByRole('menuitem', { name: 'Inspect Release notes' }).click();
    await expect(result).toHaveText('Release notes');
    const card = page.locator('[data-part="card"][data-key="audit"]');
    await card.focus();
    await card.press('Shift+F10');
    const item = page.getByRole('menuitem', { name: 'Inspect Audit' });
    await expect(item).toBeFocused();
    await item.press('Enter');
    await expect(result).toHaveText('Audit');
    await expect(card).toBeFocused();
});

test('the playground loads on request and the copied form includes its setup', async ({ page }) => {
    await page.goto('/components/pdx-form', { waitUntil: 'networkidle' });
    expect(await page.evaluate(() => !!customElements.get('app-props-playground'))).toBe(false);
    const launch = page.getByRole('button', { name: 'Open playground' });
    await launch.click();
    const code = page.locator('.pp-source app-code');
    await expect(code).toContainText('import { createForm }');
    await expect(code).toContainText('const form = createForm(');
    await expect(code).toContainText('<pdx-form :form="form">');
    await page.getByRole('button', { name: 'Close playground' }).click();
    await expect(page.locator('.pp-stage')).toHaveCount(0);
    await expect(launch).toBeFocused();
});

test('provider reports the value resolved at the invoking child, including nested overrides', async ({ page }) => {
    await page.goto('/components/pdx-provide', { waitUntil: 'networkidle' });
    const demo = page.locator('app-demo-comp-provide-scoped');
    await demo.getByRole('button', { name: 'Read inner' }).click();
    await expect(demo.getByRole('status')).toHaveText('Inner resolved red');
    await demo.getByRole('button', { name: 'Read outer' }).click();
    await expect(demo.getByRole('status')).toHaveText('Outer resolved blue');
});

test('the list and pager consume the same data source', async ({ page }) => {
    await page.goto('/components/pdx-list', { waitUntil: 'networkidle' });
    const demo = page.locator('app-demo-comp-list-data-source-wrapper');
    await expect(demo.locator('pdx-list')).toContainText('Ada');
    await demo.locator('pdx-pagination button').filter({ hasText: /^2$/ }).click();
    await expect(demo.locator('pdx-list')).toContainText('Grace');
    await expect(demo.locator('pdx-list')).not.toContainText('Ada');
});

test('preview fields update the form just like their copied model bindings', async ({ page }) => {
    await page.goto('/components/pdx-form', { waitUntil: 'networkidle' });
    await page.getByRole('button', { name: 'Open playground' }).click();
    const stage = page.locator('.pp-stage > pdx-form');
    await stage.locator('pdx-input input').first().fill('Ada');
    await expect.poll(() => stage.evaluate(host =>
        (host as HTMLElement & { form: { getValues(): { name: string } } }).form.getValues().name)).toBe('Ada');
    await expect(page.locator('.pp-source app-code')).toContainText('::value="form.name"');
});

test('playground mirrors text, direction, events and the host fallback states', async ({ page }) => {
    await page.goto('/components/pdx-button', { waitUntil: 'networkidle' });
    await page.getByRole('button', { name: 'Open playground' }).click();
    const demo = page.locator('app-props-playground');
    const button = demo.locator('.pp-stage pdx-button button');
    await demo.getByLabel('Slot text').fill('Save <as> {{copy}}');
    await expect(button).toHaveText('Save <as> {{copy}}');
    await expect(demo.locator('.pp-source app-code')).toContainText('Save &lt;as> &#123;&#123;copy}}');
    await demo.getByLabel('Right to left').check();
    await expect(button).toHaveCSS('direction', 'rtl');
    await button.click();
    await expect(demo.locator('.pp-event')).toContainText('click');
    const mode = demo.getByLabel('Host state');
    for (const state of ['Empty', 'Loading', 'Error']) {
        await mode.selectOption(state);
        await expect(button).toHaveCount(0);
        await expect(demo.locator('.pp-stage')).toContainText(state);
    }
    await mode.selectOption('Ready');
    await expect(button).toHaveText('Save <as> {{copy}}');
});

for (const tag of ['pdx-pdf-viewer', 'pdx-image-editor']) {
    test(`${tag} playground leaves absent sources unset`, async ({ page }) => {
        const documents: string[] = [];
        page.on('framenavigated', frame => {
            if (frame === page.mainFrame()) documents.push(frame.url());
        });
        await page.goto('/components/' + tag);
        if (tag === 'pdx-pdf-viewer') {
            await expect(page.locator('app-demo-comp-pdf-viewer-basic pdx-pdf-viewer canvas').first()).toBeVisible();
            expect(documents).toHaveLength(1);
        }
        await page.getByRole('button', { name: 'Open playground' }).click();
        const widget = page.locator('.pp-stage > ' + tag);
        await expect(widget).toBeAttached();
        expect(await widget.getAttribute('src')).toBeNull();
        await expect(page.locator('.pp-source app-code')).not.toContainText('src="null"');
    });
}

test('playground navigation links demonstrate a click without leaving the example', async ({ page }) => {
    await page.goto('/components/pdx-navigation-menu');
    await page.getByRole('button', { name: 'Open playground' }).click();
    const before = page.url();
    await page.locator('.pp-stage').getByRole('link', { name: 'Overview' }).click();
    await expect(page.locator('.pp-event')).toContainText('click');
    expect(page.url()).toBe(before);
});
