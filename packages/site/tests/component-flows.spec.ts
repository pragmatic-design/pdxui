import { test, expect, hydrated, type Page } from './fixture';

async function open(page: Page, name: string, example: string) {
    await page.setViewportSize({ width: 375, height: 844 });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    const grid = name === 'data-grid-virtual';
    await page.goto('/components/pdx-' + (grid ? 'data-grid' : name), { waitUntil: 'domcontentloaded' });
    await hydrated(page);
    if (grid) await page.locator('.cmp-examples').getByRole('tab', { name: 'Virtual', exact: true }).click();
    const gallery = page.locator('app-comp-' + name).first();
    const demo = gallery.locator('app-demo-comp-' + name + '-' + example);
    await expect(gallery.locator('details.source-block')).toHaveCount(2);
    const sections = gallery.locator('.demo-section');
    await expect(sections).toHaveCount(2);
    const panel = gallery.locator('app-playground-panel');
    await expect(page.locator('app-playground-panel')).toHaveCount(1);
    await expect(panel).toHaveAttribute('tag', 'pdx-' + (name === 'data-grid-virtual' ? 'data-grid' : name));
    expect(await gallery.evaluate(el => Array.from(el.querySelectorAll('.demo-section, app-playground-panel'),
        node => node.matches('.demo-section') ? 'demo' : 'playground'))).toEqual(['demo', 'playground', 'demo']);
    await expect(panel.locator('app-props-playground')).toHaveCount(0);
    await demo.scrollIntoViewIfNeeded();
    await expect(demo.locator('section')).toBeVisible();
    return demo;
}

test('affix keeps checkout in the order and releases at the bottom', async ({ page }) => {
    const demo = await open(page, 'affix', 'checkout');
    const order = demo.getByRole('region');
    await expect(demo.locator('output')).toHaveText('Total pinned');
    await demo.getByRole('button', { name: 'Add one' }).first().press('Enter');
    const distance = () => demo.locator('.checkout').evaluate(el =>
        Math.abs(el.getBoundingClientRect().bottom - el.closest('[role=region]')!.getBoundingClientRect().bottom));
    await expect.poll(distance).toBeLessThan(3);
    await order.press('End');
    await expect(demo.locator('output')).toHaveText('End of order');
    await demo.getByRole('button', { name: 'Place order' }).click();
    await expect(demo.locator('output')).toHaveText('Order placed for €73');
});

test('responsive media preserves the frame across image, video and restore', async ({ page }) => {
    const demo = await open(page, 'aspect-ratio', 'media');
    const frame = demo.locator('pdx-aspect-ratio');
    const ratio = () => frame.evaluate(el => el.clientWidth / el.clientHeight);
    await expect.poll(() => frame.locator('img').evaluate(el => el instanceof HTMLImageElement && el.naturalWidth)).toBeGreaterThan(0);
    await expect.poll(ratio).toBeCloseTo(16 / 9, 1);
    await demo.getByText('Square feed', { exact: true }).click();
    await expect.poll(ratio).toBeCloseTo(1, 1);
    await demo.getByText('Show full frame', { exact: true }).click();
    await expect(frame.locator('img')).toHaveCSS('object-fit', 'contain');
    const upload = demo.locator('input[type=file]');
    await upload.setInputFiles({ name: 'cover.svg', mimeType: 'image/svg+xml', buffer: Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="72" height="48"/>') });
    await expect.poll(() => frame.locator('img').evaluate(el => el instanceof HTMLImageElement && el.naturalWidth)).toBe(72);
    const clip = await page.evaluate(async () => {
        const canvas = document.createElement('canvas');
        canvas.width = 96;
        canvas.height = 64;
        const stream = canvas.captureStream();
        const recorder = new MediaRecorder(stream, { mimeType: 'video/webm' });
        const recording = new Promise<Blob>(resolve => { recorder.ondataavailable = e => resolve(e.data); });
        recorder.start();
        const ctx = canvas.getContext('2d')!;
        for (const color of ['red', 'blue', 'green']) {
            ctx.fillStyle = color;
            ctx.fillRect(0, 0, canvas.width, canvas.height);
            await new Promise<void>(resolve => requestAnimationFrame(() => resolve()));
        }
        recorder.stop();
        stream.getTracks().forEach(track => track.stop());
        return Array.from(new Uint8Array(await (await recording).arrayBuffer()));
    });
    await upload.setInputFiles({ name: 'clip.webm', mimeType: 'video/webm', buffer: Buffer.from(clip) });
    await expect.poll(() => frame.locator('video').evaluate(el => el instanceof HTMLVideoElement && el.videoWidth)).toBe(96);
    await expect(frame.locator('video')).toHaveAttribute('controls', '');
    await expect(frame.locator('video')).toHaveAttribute('src', /^blob:/);
    await page.setViewportSize({ width: 1280, height: 844 });
    await expect.poll(ratio).toBeCloseTo(1, 1);
    await demo.getByRole('button', { name: 'Restore cover' }).click();
    await expect(frame.locator('img')).toHaveAttribute('alt', 'A lake and mountains at sunrise');
});

test('the grid counts mounted rows independently of record count and reaches the last record', async ({ page }) => {
    const demo = await open(page, 'data-grid-virtual', 'measure');
    const rows = demo.locator('[data-part=row]');
    await expect(rows).toHaveCount(0);
    for (const size of ['10,000', '100,000']) {
        await demo.getByRole('button', { name: 'Load ' + size }).click();
        await expect(demo.locator('.metrics')).toContainText(size.replace(',', ''));
        await expect.poll(() => rows.count()).toBeGreaterThan(0);
        await demo.getByRole('button', { name: 'Last row' }).click();
        await expect(demo.getByText('Parcel ' + size.replace(',', ''), { exact: true })).toBeVisible();
        expect(await rows.count()).toBeLessThan(40);
        await expect(demo.locator('[data-mounted]')).toHaveText(String(await rows.count()));
    }
    await demo.getByRole('button', { name: 'Clear data' }).click();
    await expect(rows).toHaveCount(0);
    await expect(demo.locator('[data-mounted]')).toHaveText('0');
});

test('edit drawer preserves a cancelled draft and resolves a concurrent save explicitly', async ({ page }) => {
    const demo = await open(page, 'edit-drawer', 'conflict');
    await demo.getByRole('button', { name: 'Edit contact' }).click();
    const name = page.locator('.pdx-edit-drawer-body input:visible').first();
    await expect(name).toHaveValue('Avery Hill');
    await name.fill('Robin Nguyen');
    await name.press('Escape');
    await demo.getByRole('button', { name: 'Resume draft' }).click();
    await expect(name).toHaveValue('Robin Nguyen');
    await page.getByRole('button', { name: 'Save', exact: true }).click();
    await expect(demo.getByRole('alert')).toContainText('Jordan Lee');
    await expect(demo.getByRole('alert')).toContainText('Robin Nguyen');
    await demo.getByRole('button', { name: 'Use my draft' }).click();
    await expect(demo.locator('.record')).toContainText('v3');
    await expect(demo.locator('output')).toHaveText('Contact saved');
    await expect(demo.getByRole('alert')).toHaveCount(0);
});

test('delivery validates a nested group and leaves billing untouched until full validation', async ({ page }) => {
    const demo = await open(page, 'form-section', 'delivery');
    const delivery = demo.getByRole('button', { name: 'Check delivery' });
    await delivery.press('Enter');
    await expect(demo.locator('output')).toHaveText('Enter a city · Enter a postal code');
    await expect(demo.locator('pdx-form-section[name=billing]').getByText('Enter an invoice reference')).toHaveCount(0);
    await demo.locator('pdx-input[name="shipping.city"] input').fill('Milan');
    await demo.locator('pdx-input[name="shipping.postal"] input').fill('20121');
    await delivery.click();
    await expect(demo.locator('output')).toHaveText('Delivery ready');
    const all = demo.getByRole('button', { name: 'Check order' });
    await all.click();
    await expect(demo.locator('output')).toHaveText('Enter an invoice reference');
    await demo.locator('pdx-input[name=reference] input').fill('A5');
    await all.click();
    await expect(demo.locator('output')).toHaveText('Order ready');
});

test('picker filters, assigns, revokes creation and handles a duplicate reviewer', async ({ page }) => {
    const demo = await open(page, 'relation-picker', 'order');
    const picker = demo.locator('pdx-relation-picker');
    const create = demo.getByRole('button', { name: 'New reviewer' });
    const assign = demo.getByRole('button', { name: 'Assign selected' });
    await expect(assign).toBeDisabled();
    await picker.locator('[data-part=filter-row] input').first().fill('Noor');
    await expect(picker.locator('[data-part=row]')).toHaveCount(1);
    await picker.getByRole('checkbox', { name: 'Select row 1', exact: true }).check();
    await assign.click();
    await expect(demo.locator('.order')).toContainText('Remove Noor Malik');
    const permission = demo.getByText('Allow new reviewers', { exact: true });
    await permission.click();
    await expect(create).toHaveCount(0);
    await permission.click();
    for (const who of ['Sam Blue', 'sam blue']) {
        await create.click();
        await demo.locator('pdx-form-field input').fill(who);
        await demo.getByRole('button', { name: 'Create and assign' }).click();
    }
    await expect(demo.locator('.order')).toContainText('2 assigned');
    await demo.getByRole('button', { name: 'Request approval' }).click();
    await expect(demo.locator('output')).toHaveText('Approval requested from Noor Malik, Sam Blue');
    await demo.getByRole('button', { name: 'Remove Sam Blue' }).click();
    await expect(demo.locator('output')).toBeEmpty();
});

test('scroll spy tracks a changing recipe without scrolling the other reader', async ({ page }) => {
    const demo = await open(page, 'scroll-spy', 'recipe');
    const reader = demo.getByRole('region');
    const initial = page.locator('app-demo-comp-scroll-spy-live .spy-content');
    await expect(demo.locator('output')).toHaveText('prepare');
    await demo.getByRole('link', { name: 'Finish' }).press('Enter');
    await expect(demo.locator('output')).toHaveText('finish');
    await demo.getByText('Add serving note', { exact: true }).click();
    const serve = demo.getByRole('link', { name: 'Serve' });
    await serve.click();
    await expect(serve).toHaveAttribute('aria-current', 'page');
    expect(await initial.evaluate(el => el.scrollTop)).toBe(0);
    await reader.press('Home');
    await expect(demo.locator('output')).toHaveText('prepare');
    await expect(demo.locator('[aria-current]')).toHaveCount(1);
});
