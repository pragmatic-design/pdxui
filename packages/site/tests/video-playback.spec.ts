import { test, expect, hydrated, type Page } from './fixture';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const player = 'app-demo-comp-video-player-basic';
const editor = 'app-demo-comp-video-editor-basic';
const clip = fileURLToPath(new URL('../public/demo-images/orbit.webm', import.meta.url));

// Register before the action. Both events can arrive between two polls
// when the selected range lasts only 650 ms.
async function observePlayback(host: import('@playwright/test').Locator) {
    await host.evaluate(el => {
        el.addEventListener('play', () => {
            el.setAttribute('data-test-playback', 'playing');
            el.addEventListener('pause', () => el.setAttribute('data-test-playback', 'paused'), { capture: true, once: true });
        }, { capture: true, once: true });
    });
}

async function visit(page: Page, name: string) {
    await page.goto('/components/pdx-video-' + name, { waitUntil: 'domcontentloaded' });
    await hydrated(page);
    const demo = page.locator(name === 'player' ? player : editor);
    await expect(demo.locator('pdx-video-player [data-part=playButton]')).toBeVisible();
    return demo;
}

test('loads video only on demand and uses real timed captions and keyboard controls', async ({ page }) => {
    const requests: string[] = [];
    page.on('request', r => { if (r.url().endsWith('.webm')) requests.push(r.url()); });
    const demo = await visit(page, 'player');
    const play = demo.locator('[data-part=playButton]');
    await expect(demo.locator('video')).toHaveCount(0);
    expect(requests).toEqual([]);
    await expect(demo.locator('select')).toHaveValue('1');
    await expect(demo.locator('[data-part=captions]')).toHaveAccessibleName(/CC.*Captions/);
    await play.press('Enter');
    const video = demo.locator('video');
    await expect.poll(() => video.evaluate((v: HTMLVideoElement) => v.currentTime)).toBeGreaterThan(0.1);
    expect(requests.length).toBeGreaterThan(0);
    await play.press('k');
    await expect(video).toHaveJSProperty('paused', true);
    await expect(play).toHaveAccessibleName('Play');
    expect(await video.evaluate((v: HTMLVideoElement) => [v.textTracks[0].mode, v.textTracks[0].cues?.length])).toEqual(['showing', 4]);
    await play.press('c');
    await expect.poll(() => video.evaluate((v: HTMLVideoElement) => v.textTracks[0].mode)).toBe('disabled');
    await play.press('m');
    await expect(video).toHaveJSProperty('muted', true);
    await demo.locator('select').selectOption('1.5');
    await expect(video).toHaveJSProperty('playbackRate', 1.5);
    await play.press('ArrowRight');
    await expect.poll(() => video.evaluate((v: HTMLVideoElement) => v.currentTime)).toBeGreaterThanOrEqual(5);
    await demo.locator('pdx-video-player summary').click();
    await demo.locator('pdx-video-player details button').nth(2).press('Enter');
    await expect(video).toHaveJSProperty('paused', false);
    await expect.poll(() => video.evaluate((v: HTMLVideoElement) => v.currentTime)).toBeGreaterThanOrEqual(6);
    await play.click();
    await expect(video).toHaveJSProperty('paused', true);
});

test('metadata, selection preview, keyboard steps and one undo for an entire drag', async ({ page }) => {
    const demo = await visit(page, 'editor');
    await demo.getByRole('button', { name: 'Load timeline' }).click();
    await demo.getByRole('button', { name: 'Restore saved cut' }).click();
    const video = demo.locator('video');
    const tools = demo.locator('[data-part=tools]');
    const left = tools.getByRole('slider').first();
    await expect(left).toHaveAttribute('aria-valuenow', '2');
    await expect(video).toHaveJSProperty('paused', true);
    await left.press('ArrowRight');
    await expect(demo.locator('output')).toContainText('2.01');
    await tools.getByRole('button', { name: 'Undo' }).click();
    await expect(left).toHaveAttribute('aria-valuenow', '2');
    const box = await left.boundingBox();
    if (!box) throw new Error('Missing start handle');
    const x = box.x + box.width / 2, y = box.y + box.height / 2;
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + 70, y, { steps: 9 });
    await page.mouse.up();
    await expect.poll(async () => Number(await left.getAttribute('aria-valuenow'))).toBeGreaterThan(2.2);
    await tools.getByRole('button', { name: 'Undo' }).click();
    await expect(left).toHaveAttribute('aria-valuenow', '2');
    const end = tools.getByRole('spinbutton').last();
    await end.fill('2.65');
    await end.press('Tab');
    await expect(demo.locator('output')).toContainText('2.65');
    await observePlayback(video);
    await tools.getByRole('button', { name: 'Play selection' }).click();
    await expect(video).toHaveAttribute('data-test-playback', 'paused');
    await expect(video).toHaveJSProperty('paused', true);
    expect(await video.evaluate((v: HTMLVideoElement) => v.currentTime)).toBeCloseTo(2.65, 2);
    await tools.getByRole('button', { name: 'Reset' }).click();
    await expect(demo.locator('output')).toHaveText('Full video');
    await expect(tools.locator('pdx-slider')).toHaveCount(0);
    await expect(tools.getByRole('slider')).toHaveAttribute('aria-valuemax', '12');
});

test('application receives the exact selection and downloads edit instructions', async ({ page }) => {
    await visit(page, 'editor');
    const demo = page.locator('app-demo-comp-video-editor-handoff');
    await demo.getByRole('button', { name: 'Load timeline' }).click();
    const start = demo.getByRole('spinbutton').first();
    await start.fill('3.5');
    await start.press('Tab');
    const [download] = await Promise.all([
        page.waitForEvent('download'),
        demo.getByRole('button', { name: 'Export selection' }).click(),
    ]);
    expect(download.suggestedFilename()).toBe('orbits.edit.json');
    expect(JSON.parse(readFileSync(await download.path(), 'utf8'))).toEqual({
        version: 1, asset: 'orbits', start: 3.5, end: 12, unit: 'seconds',
    });
});

test('starts a preview from the editor ready event after immediate undo and redo', async ({ page }) => {
    const demo = await visit(page, 'editor');
    const host = demo.locator('pdx-video-editor');
    await host.evaluate(el => {
        const api = el as HTMLElement & {
            setClip(start: number, end: number): boolean;
            undo(): boolean;
            redo(): boolean;
            preview(): Promise<void>;
        };
        el.addEventListener('pdx-video-ready', () => {
            if (api.setClip(1, 1.65) && api.undo() && api.redo()) void api.preview();
        }, { once: true });
    });
    await observePlayback(host);
    await host.locator('[data-part=prepare]').click();
    const video = host.locator('video');
    await expect(host).toHaveAttribute('data-test-playback', 'paused');
    await expect(video).toHaveJSProperty('paused', true);
    expect(await video.evaluate((v: HTMLVideoElement) => v.currentTime)).toBeCloseTo(1.65, 2);
});

test('switches local recordings without retaining the previous source, selection or history', async ({ page }) => {
    await visit(page, 'editor');
    const demo = page.locator('app-demo-comp-video-editor-local');
    const file = demo.locator('input[type=file]');
    await file.setInputFiles(clip);
    await demo.getByRole('button', { name: 'Load timeline' }).click();
    const start = demo.getByRole('spinbutton').first();
    await start.fill('3');
    await start.press('Tab');
    await expect(demo.getByRole('button', { name: 'Undo' })).toBeEnabled();
    const video = demo.locator('video');
    const url = await video.evaluate((v: HTMLVideoElement) => v.src);
    expect(url).toMatch(/^blob:/);
    await file.setInputFiles(clip);
    await expect(video).toHaveCount(0);
    await demo.getByRole('button', { name: 'Load timeline' }).click();
    await expect(start).toHaveValue('0');
    await expect(demo.getByRole('button', { name: 'Undo' })).toBeDisabled();
    expect(await page.evaluate(async src => {
        try { await fetch(src); return true; } catch { return false; }
    }, url)).toBe(false);
    await demo.getByRole('button', { name: 'Release recording' }).click();
    await expect(video).toHaveCount(0);
});

test('mobile transcript timestamps stay intact and the paused frame is unobstructed', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 900 });
    const demo = await visit(page, 'player');
    const root = demo.locator('pdx-video-player');
    await root.locator('summary').click();
    const wrapped = await root.locator('details bdi').evaluateAll(labels => labels.filter(label => {
        const range = document.createRange();
        range.selectNodeContents(label);
        return range.getClientRects().length > 1;
    }).map(label => label.textContent));
    expect(wrapped).toEqual([]);
    await root.locator('details button').nth(1).click();
    await expect(root.locator('video')).toHaveJSProperty('paused', false);
    await root.locator('[data-part=playButton]').click();
    await expect(root.locator('video')).toHaveJSProperty('paused', true);
    await expect(root.locator('[data-part=start]')).toHaveCount(0);
});

test('preparing the timeline from the keyboard moves focus to the start handle', async ({ page }) => {
    const demo = await visit(page, 'editor');
    await demo.getByRole('button', { name: 'Restore saved cut' }).click();
    await demo.locator('[data-part=prepare]').press('Enter');
    await expect(demo.locator('pdx-slider [role=slider]').first()).toBeFocused();
});

for (const kind of ['player', 'editor']) {
    test(`playground gives the video ${kind} a usable stage and loads only on action`, async ({ page }) => {
        await visit(page, kind);
        await page.getByRole('button', { name: 'Open playground' }).click();
        const stage = page.locator('.pp-stage');
        const media = stage.locator('pdx-video-' + kind);
        await expect(media.locator('[data-part=playButton]')).toBeVisible();
        const contentWidth = await stage.evaluate(el => {
            const css = getComputedStyle(el);
            return el.clientWidth - parseFloat(css.paddingLeft) - parseFloat(css.paddingRight);
        });
        expect(await media.evaluate(el => el.clientWidth)).toBeGreaterThanOrEqual(contentWidth - 1);
        await expect(media.locator('video')).toHaveCount(0);
        await media.locator(kind === 'editor' ? '[data-part=prepare]' : '[data-part=playButton]').click();
        await expect(media.locator('video')).toHaveJSProperty('duration', 12);
    });
}
