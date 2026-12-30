import { test, expect, hydrated } from './fixture';

test('component API shows a typed ref and preserves parameter names and types', async ({ page }) => {
    await page.goto('/components/pdx-video-player');
    await hydrated(page);
    const api = page.locator('#api');
    await expect(api.locator('pre')).toContainText("HTMLElementTagNameMap['pdx-video-player']");
    await expect(api.locator('pre')).toContainText(':ref="control"');
    await expect(api.locator('pre')).toContainText('control?.load()');
    await expect(api).toContainText('seconds: number');
    await page.goto('/components/pdx-icon');
    await hydrated(page);
    await expect(api.locator('pre')).toContainText("HTMLElementTagNameMap['pdx-icon']");
    await expect(api).toContainText('No custom methods');
});

test('typing after a member opens context-specific suggestions at the caret', async ({ page }) => {
    await page.goto('/components/pdx-code-editor');
    await hydrated(page);
    const demo = page.locator('app-demo-comp-code-editor-context');
    const input = demo.getByLabel('Order lookup', { exact: true });
    await input.fill('order.');
    const box = demo.locator('.pdx-ce-hints').last();
    await expect(box).toBeVisible();
    await expect(box).toContainText('total');
    await input.pressSequentially('to');
    await expect(box.getByRole('button')).toHaveCount(1);
    const a = (await input.boundingBox())!, b = (await box.boundingBox())!;
    // The caret follows eight monospace characters in order.to. Allow
    // 35–150px for font metrics and at most two lines below that row.
    expect(b.x - a.x).toBeGreaterThan(35);
    expect(b.x - a.x).toBeLessThan(150);
    expect(b.y - a.y).toBeLessThan(50);
    await input.press('Enter');
    await expect(input).toHaveValue('order.total');
    await expect(box).toHaveCount(0);
});

test('the picker can create a folder without leaving the modal', async ({ page }) => {
    await page.goto('/components/pdx-file-manager');
    await hydrated(page);
    await page.getByRole('button', { name: 'Attach documents', exact: true }).click();
    const modal = page.getByRole('dialog').last();
    await modal.getByRole('button', { name: 'New folder' }).click();
    const name = modal.locator('[data-part=renameInput]');
    await name.fill('Receipts');
    await name.press('Enter');
    await expect(modal.getByText('Receipts').first()).toBeVisible();
});

test('player opts into a single timeline and bookmarks without a second player', async ({ page }) => {
    await page.goto('/components/pdx-video-player');
    await hydrated(page);
    const demo = page.locator('app-demo-comp-video-player-review');
    await demo.getByRole('button', { name: 'Load timeline' }).click();
    const strip = demo.locator('[data-part=controls] .pdx-cut-strip');
    await expect(strip.locator('canvas')).toHaveAttribute('data-samples', '16');
    await expect(demo.locator('video')).toHaveCount(1);
    await expect(demo.locator('pdx-video-player')).toHaveCount(1);
    await expect(demo.locator('[data-part=timeline]')).toBeHidden();
    await strip.scrollIntoViewIfNeeded();
    const bounds = await strip.boundingBox();
    if (!bounds) throw Error('Timeline not mounted');
    const play = await demo.locator('[data-part=playButton]').boundingBox();
    if (!play) throw Error('Player not mounted');
    expect(bounds.y + bounds.height).toBeLessThanOrEqual(play.y + 1);
    const mode = demo.getByRole('button', { name: 'Select range', exact: true });
    const slider = demo.locator('pdx-slider');
    await page.mouse.move(bounds.x + bounds.width * .15, bounds.y + 30);
    await page.mouse.down();
    await page.mouse.move(bounds.x + bounds.width * .45, bounds.y + 30, { steps: 4 });
    await page.mouse.up();
    await expect(slider).toHaveCount(0);
    await expect.poll(() => demo.locator('video').evaluate(v => (v as HTMLVideoElement).currentTime)).toBeCloseTo(5.4, 1);
    await expect(mode).toHaveAttribute('aria-pressed', 'false');
    await mode.click();
    await expect(mode).toHaveAttribute('aria-pressed', 'true');
    await strip.press('Escape');
    await expect(mode).toHaveAttribute('aria-pressed', 'false');
    for (const pos of [0.1, 0.6]) {
        await expect(mode).toHaveAttribute('aria-pressed', 'false');
        await mode.click();
        await expect(mode).toHaveAttribute('aria-pressed', 'true');
        await strip.scrollIntoViewIfNeeded();
        const current = await strip.boundingBox();
        if (!current) throw Error('Timeline not mounted');
        const x = current.x + pos * current.width, y = current.y + 30;
        await page.mouse.move(x, y);
        await page.mouse.down();
        await page.mouse.move(x + bounds.width / 6, y, { steps: 4 });
        await page.mouse.up();
        await demo.getByRole('button', { name: 'Keep moment' }).click();
        await expect(demo.locator('pdx-slider')).toHaveCount(0);
    }
    await expect(strip.locator('i')).toHaveCount(2);
    await demo.getByRole('button', { name: /1\.2\d .+ 3\.2\d s/ }).click();
    await expect(demo.locator('pdx-slider')).toHaveCount(1);
    await demo.getByRole('button', { name: 'Deselect' }).click();
    await expect(mode).toHaveAttribute('aria-pressed', 'false');
    await expect(strip.locator('i')).toHaveCount(2);
    await demo.getByRole('button', { name: 'Clear saved moments' }).click();
    await expect(strip.locator('i')).toHaveCount(0);
});

test('sequence puzzle accepts the next number and supports an alternate method', async ({ page }) => {
    await page.goto('/components/pdx-captcha');
    await hydrated(page);
    const demo = page.locator('app-demo-comp-captcha-puzzle');
    await expect(demo.getByRole('button', { name: 'Use email' })).toBeVisible();
    await demo.getByRole('button', { name: 'Solve a sequence' }).click();
    const surface = demo.locator('[data-part=surface]');
    const [a, b, c] = (await surface.locator('p').innerText()).split(', ').map(Number);
    await surface.getByRole('button', { name: String(c + b - a), exact: true }).click();
    await expect(demo.locator('pdx-captcha')).toHaveJSProperty('state', 'ready');
});

test('the reference demo waits for the board before accepting notes or files', async ({ page }) => {
    let release!: () => void;
    const ready = new Promise<void>(resolve => { release = resolve; });
    await page.route(/\/surface-[\w-]+\.js$/, async route => {
        await ready;
        await route.continue();
    });
    const demo = page.locator('app-demo-comp-whiteboard-media');
    const add = demo.getByRole('button', { name: 'Add note', exact: true });
    const file = demo.getByLabel('Attach a file');
    try {
        await page.goto('/components/pdx-whiteboard', { waitUntil: 'domcontentloaded' });
        await hydrated(page);
        await expect(add).toBeDisabled();
        await expect(file).toBeDisabled();
    } finally {
        release();
    }
    await expect(add).toBeEnabled();
    await expect(file).toBeEnabled();
    await add.click();
    await expect(demo.locator('[data-port=out]')).toHaveCount(1);
});

test('pick a curved two-ended connector for new links on the board', async ({ page }) => {
    await page.goto('/components/pdx-whiteboard');
    await hydrated(page);
    const demo = page.locator('app-demo-comp-whiteboard-media');
    await demo.getByRole('combobox', { name: 'Arrowheads', exact: true }).selectOption('both');
    const add = demo.locator('.commands').getByRole('button', { name: 'Add note', exact: true });
    await add.click();
    await add.click();
    await demo.locator('[data-port=out]').first().press('Enter');
    await demo.locator('[data-port=in]').last().press('Enter');
    const path = demo.locator('path[data-link]').first();
    await expect(path).toHaveAttribute('d', /C/);
    await expect(path).toHaveAttribute('marker-start', /url/);
    await expect(path).toHaveAttribute('marker-end', /url/);
});

test('SQL and Python highlight the same editable source, including comments', async ({ page }) => {
    await page.goto('/components/pdx-code-editor');
    await hydrated(page);
    const demo = page.locator('app-demo-comp-code-editor-context');
    const editor = demo.locator('pdx-code-editor').last();
    await expect(editor.locator('[data-token=keyword]').first()).toHaveText('SELECT');
    await demo.getByRole('combobox', { name: 'Language', exact: true }).selectOption('python');
    await expect(editor.locator('[data-token=keyword]').first()).toHaveText('def');
    await expect(editor.locator('[data-token=comment]')).toHaveText('# Paid orders only');
});

test('image tools have optional visible captions and unchanged accessible names', async ({ page }) => {
    await page.goto('/components/pdx-image-editor');
    await hydrated(page);
    const demo = page.locator('app-demo-comp-image-editor-basic');
    const crop = demo.locator('[data-tool=crop]').first();
    await expect(crop).toHaveText('Crop');
    await demo.getByRole('switch', { name: 'Show tool names' }).click();
    await expect(crop).toHaveText('');
    await expect(crop).toHaveAccessibleName('Crop');
});
