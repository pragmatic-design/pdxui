import { test, expect, hydrated } from './fixture';

test('short sections retain a scroll interval and a direct link at the end of the page', async ({ page }) => {
    await page.setViewportSize({ width: 1680, height: 950 });
    await page.goto('/components/pdx-scroll-spy');
    await hydrated(page);
    const toc = page.locator('.cmp-toc');
    const props = toc.getByText('Props', { exact: true });
    const events = toc.getByText('Events', { exact: true });
    const bottom = (gap: number) => page.evaluate(gap => window.scrollTo({ top: document.documentElement.scrollHeight - innerHeight - gap, behavior: 'instant' }), gap);
    await expect(props).toBeVisible();
    await bottom(120);
    await expect.soft(props).toHaveAttribute('aria-current', 'location', { timeout: 1500 });
    await bottom(0);
    await expect(events).toHaveAttribute('aria-current', 'location');
    await props.click();
    await expect(props).toHaveAttribute('aria-current', 'location');
    await events.click();
    await expect(events).toHaveAttribute('aria-current', 'location');
});

test('return to top stays within reach without covering the footer', async ({ page }) => {
    await page.goto('/docs/compiler');
    await hydrated(page);
    for (const width of [1440, 390]) {
        await page.setViewportSize({ width, height: 780 });
        for (const top of [1650, 1e7]) {
            await page.evaluate(top => window.scrollTo({ top, behavior: 'instant' }), top);
            const button = page.getByRole('button', { name: 'Back to top' });
            await expect(button).toBeInViewport();
            const rect = (await button.boundingBox())!;
            expect.soft(rect.y + rect.height + 8).toBeLessThan((await page.locator('.site-footer').boundingBox())!.y);
        }
    }
});

test('the component highlight introduces the whole catalogue', async ({ page }) => {
    await page.goto('/');
    await hydrated(page);
    await page.locator('.hero [data-highlight="1"]').click();
    await expect(page.locator('.hero h1')).toContainText(/components you need/i);
    await expect(page.locator('.hero .primary')).toHaveAttribute('href', '/components');
});

test('Playground highlights PDX and completes tags, properties, runes and local bindings', async ({ page }) => {
    await page.goto('/playground');
    await hydrated(page);
    const editor = page.locator('pdx-code-editor.pg-editor');
    await expect(editor.locator('[data-token=directive]').first()).toBeVisible();
    const input = editor.locator('textarea');
    for (const [source, label, expected] of [
        ['<template><pdx-but', 'pdx-button', '<template><pdx-button'],
        ['<template><pdx-button var', 'variant', '<template><pdx-button variant'],
        ['<template><pdx-button @cli', '@click', '<template><pdx-button @click'],
        ['<script>let n = $sig', '$signal', '<script>let n = $signal'],
        ['<script>let amount = 0; const net = amou', 'amount', '<script>let amount = 0; const net = amount'],
        ['<style>.notice { backg', 'background', '<style>.notice { background'],
    ]) {
        await input.fill(source);
        await input.press('Control+Space');
        const choice = editor.locator('.pdx-ce-hints button').filter({ hasText: label }).first();
        await choice.click();
        await expect(input).toHaveValue(expected);
    }
    await input.fill('<template><pdx-swi');
    await input.pressSequentially('t');
    await expect(editor.locator('.pdx-ce-hints')).toContainText('pdx-switch');
});

test('Open Playground runs the bundled example and its store even if the visible text was changed', async ({ page }) => {
    await page.goto('/components/pdx-button');
    await hydrated(page);
    const source = page.locator('details.source-block').first();
    await source.locator('summary').click();
    const link = source.getByRole('link', { name: /Open Playground/i });
    await expect(link).toBeVisible();
    await source.locator('pre code').first().evaluate(el => { el.textContent = 'replacement text'; });
    const [tab] = await Promise.all([page.context().waitForEvent('page'), link.click()]);
    const preview = tab.frameLocator('iframe.pg-frame');
    await expect(preview.locator('pdx-button').first()).toContainText('Primary', { timeout: 20000 });
    await preview.locator('pdx-button button').first().click();
    await expect(tab.locator('.pg-status')).toContainText('compiled');
    await expect(tab.locator('.pg-editor textarea')).toHaveValue(/variant="primary"/);
    await expect(tab.getByText('state.pdx.ts', { exact: true }).first()).toBeVisible();
    await tab.close();
});

test('unrecognised links cannot populate the editor with URL text', async ({ page }) => {
    await page.goto('/playground?example=__proto__%2Fdemo-not-bundled&source=replace-me#replace-me');
    await hydrated(page);
    await expect(page.locator('.pg-status')).toContainText('Example unavailable');
    await expect(page.locator('.pg-editor textarea')).toHaveValue(/Live PDX component/);
    await expect(page.locator('.pg-editor textarea')).not.toHaveValue(/replace-me/);
    await page.locator('.pg-editor textarea').fill('<template><p class="retry">Recovered</p></template>');
    await expect(page.frameLocator('iframe.pg-frame').locator('.retry')).toHaveText('Recovered');
});

test('the example link also opens a standalone source and keeps it editable', async ({ page }) => {
    await page.goto('/components/pdx-scroll-spy');
    await hydrated(page);
    const block = page.locator('details.source-block').first();
    await block.locator('summary').click();
    const href = await block.getByRole('link', { name: /Open Playground/i }).getAttribute('href');
    expect(href).toMatch(/^\/playground\?example=/);
    await page.goto(href!);
    await expect(page.frameLocator('iframe.pg-frame').locator('pdx-scroll-spy .spy-nav')).toBeVisible({ timeout: 20000 });
    await page.locator('.pg-editor textarea').fill('<template><p class="after">New example</p></template>');
    await expect(page.frameLocator('iframe.pg-frame').locator('.after')).toHaveText('New example');
});
