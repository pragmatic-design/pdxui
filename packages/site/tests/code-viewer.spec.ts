import { test, expect, hydrated } from './fixture';

test('Components guide text uses the same width as its code', async ({ page }) => {
    await page.setViewportSize({ width: 1600, height: 900 });
    await page.goto('/docs/components');
    await hydrated(page);
    for (const tag of ['p', 'blockquote', 'pre']) {
        const node = page.locator('.doc-body > ' + tag).first();
        await expect(node).toBeVisible();
        expect.soft(await node.evaluate(el => el.parentElement!.clientWidth - el.getBoundingClientRect().width), tag).toBeLessThanOrEqual(1);
    }
});

test('wide guides keep a readable outline and directory introductions fill their column', async ({ page }) => {
    await page.setViewportSize({ width: 1920, height: 900 });
    await page.goto('/docs/components');
    await hydrated(page);
    const toc = page.locator('.doc-toc');
    expect.soft((await toc.boundingBox())!.width).toBeGreaterThanOrEqual(224);
    // Resolve the current link on each read as the scroll spy takes over the generated outline.
    await expect.poll(() => toc.locator('a').first().evaluate(el => parseFloat(getComputedStyle(el).fontSize))).toBeGreaterThanOrEqual(14);
    await page.getByRole('button', { name: 'Full width' }).click();
    await expect(toc).toBeHidden();
    expect.soft(await page.locator('.doc-body > p').first().evaluate(el => el.parentElement!.clientWidth - el.getBoundingClientRect().width)).toBeLessThanOrEqual(1);
    await page.goto('/components');
    await hydrated(page);
    expect.soft(await page.locator('.directory-head p').first().evaluate(el => el.parentElement!.clientWidth - el.getBoundingClientRect().width)).toBeLessThanOrEqual(1);
});

test('Source is literal until opened, then highlights PDX without the editor', async ({ page, context }) => {
    const scripts: string[] = [];
    page.on('request', r => { if (r.resourceType() === 'script') scripts.push(r.url()); });
    await page.goto('/components/pdx-button');
    await hydrated(page);
    const source = page.locator('details.source-block').first();
    const raw = await source.locator('pre code').first().textContent();
    expect(raw).toContain('<template>');
    await expect(source.locator('pdx-code-viewer')).toHaveCount(0);
    expect(scripts.some(s => s.includes('pdx-code-viewer-'))).toBe(false);
    await source.locator('summary').click();
    const viewer = source.locator('pdx-code-viewer');
    await expect(viewer.locator('[data-token=tag]').first()).toBeVisible();
    expect(await viewer.locator('code').textContent()).toBe(raw);
    await context.grantPermissions(['clipboard-write', 'clipboard-read']);
    await viewer.locator('pdx-copy-button button').click();
    // The Windows clipboard writes native CRLF. Check every other character exactly.
    await expect.poll(() => page.evaluate(async () => (await navigator.clipboard.readText()).replace(/\r\n/g, '\n'))).toBe(raw);
    await source.locator('summary').click();
    await source.locator('summary').click();
    await expect(viewer).toHaveCount(1);
    expect(scripts.some(s => s.includes('pdx-code-editor-'))).toBe(false);
});

test('the file picker changes the visible language, copy and wrapping', async ({ page }) => {
    await page.goto('/components/pdx-code-viewer');
    await hydrated(page);
    const viewer = page.locator('app-demo-comp-code-viewer-files pdx-code-viewer');
    await viewer.getByRole('button', { name: 'rates.json' }).click();
    await expect(viewer.locator('[data-token=literal]').first()).toHaveText('75');
    await expect(viewer.locator('pdx-copy-button')).toHaveJSProperty('value', (await viewer.locator('code').textContent())!);
    await viewer.getByRole('button', { name: 'orders.sql' }).click();
    await expect(viewer.locator('[data-token=keyword]').first()).toHaveText('SELECT');
    await expect(viewer.locator('pre')).toHaveCSS('white-space', 'pre-wrap');
    await viewer.locator('[data-command=wrap]').click();
    await expect(viewer.locator('pre')).toHaveCSS('white-space', 'pre');
    await page.setViewportSize({ width: 320, height: 800 });
    expect(await page.evaluate(() => document.body.scrollWidth)).toBeLessThanOrEqual(320);
});

test('find goes across pages, returns focus and preserves manual selection', async ({ page }) => {
    await page.goto('/components/pdx-code-viewer');
    await hydrated(page);
    const code = page.locator('app-demo-comp-code-viewer-basic pdx-code-viewer code');
    await expect(code.locator('[data-token=directive]').first()).toBeVisible();
    const selection = await code.evaluate(el => {
        const selected = window.getSelection()!;
        selected.selectAllChildren(el);
        return selected.toString();
    });
    expect(selection).toEqual(await code.textContent());
    const viewer = page.locator('app-demo-comp-code-viewer-large pdx-code-viewer');
    const toggle = viewer.locator('[data-command=find]');
    await toggle.click();
    const find = viewer.getByRole('searchbox');
    await expect(find).toBeFocused();
    await find.fill('retry');
    await expect(viewer.locator('[data-match]')).toHaveAttribute('data-line', '843');
    await expect(viewer.locator('[data-match]')).toBeInViewport();
    await find.press('Escape');
    await expect(toggle).toBeFocused();
    await viewer.evaluate(el => (el as HTMLElement & { goTo(n: number): void }).goTo(1001));
    await expect(viewer.locator('[data-line="1001"]')).toBeInViewport();
    expect(await viewer.locator('[data-line]').count()).toBeLessThanOrEqual(250);
});

test('the source stays usable when the optional viewer chunk is unavailable', async ({ page }) => {
    await page.route(/\/pdx-code-viewer-[\w-]+\.js$/, route => route.abort());
    await page.goto('/components/pdx-button');
    await hydrated(page);
    const source = page.locator('details.source-block').first();
    const warning = page.waitForEvent('console', message => message.text().includes('Source viewer unavailable'));
    await source.locator('summary').click();
    await warning;
    await expect(source.locator('pre').first()).toBeVisible();
    await expect(source.locator('code').first()).toContainText('<template>');
});

test('the full screen toolbar returns to the page and the code stays LTR in an RTL layout', async ({ page }) => {
    await page.goto('/components/pdx-code-viewer');
    await hydrated(page);
    const viewer = page.locator('app-demo-comp-code-viewer-basic pdx-code-viewer');
    const toggle = viewer.locator('[data-command=expand]');
    await toggle.click();
    await expect.poll(() => page.evaluate(() => !!document.fullscreenElement)).toBe(true);
    await toggle.click();
    await expect.poll(() => page.evaluate(() => !!document.fullscreenElement)).toBe(false);
    await page.setViewportSize({ width: 390, height: 820 });
    await viewer.evaluate(el => el.setAttribute('dir', 'rtl'));
    await expect(viewer.locator('pre')).toHaveCSS('direction', 'ltr');
    const tools = viewer.locator('[data-part=toolbar]');
    expect(await tools.evaluate(el => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1);
});

test('a PDX editor colours a directive and a binding without changing the editable document', async ({ page }) => {
    await page.goto('/components/pdx-code-editor');
    await hydrated(page);
    const editor = page.locator('pdx-code-editor').first();
    const value = '<template>\n  <button @click="save" :disabled="busy">Save</button>\n</template>';
    await editor.evaluate((el, value) => Object.assign(el, { language: 'pdx', value }), value);
    await expect(editor.locator('[data-token=directive]')).toHaveText(['@click', ':disabled']);
    await expect(editor.locator('textarea')).toHaveValue(value);
});
