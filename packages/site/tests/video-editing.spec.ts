import { test, expect, hydrated } from './fixture';

test.beforeEach(async ({ page }) => {
    await page.goto('/components/pdx-video-editor', { waitUntil: 'domcontentloaded' });
    await hydrated(page);
});

test('the first keyboard seek works on focus before the filmstrip module arrives', async ({ page }) => {
    const demo = page.locator('app-demo-comp-video-editor-basic');
    const strip = demo.locator('.pdx-cut-strip');
    let release!: () => void;
    const gate = new Promise<void>(resolve => { release = resolve; });
    const moduleUrl = /\/filmstrip(?:-[\w-]+\.js|\.ts)(?:\?|$)/;
    let pending = false;
    await page.route(moduleUrl, async route => {
        pending = true;
        await gate;
        await route.continue();
    });
    try {
        await demo.locator('[data-part=prepare]').press('Enter');
        await expect.poll(() => pending).toBe(true);
        await expect(strip).toBeFocused();
        await page.keyboard.press('Shift+ArrowRight');
        await expect(strip).toHaveAttribute('aria-valuenow', '1');
    } finally { release(); }
    await expect(strip.locator('canvas')).toHaveAttribute('data-samples', '16');
    await strip.press('o');
    await expect(demo.getByRole('spinbutton').last()).toHaveValue('1');
});

test('one docked timeline starts clean, drag selects and detaching keeps the decoder and selection', async ({ page }) => {
    const demo = page.locator('app-demo-comp-video-editor-basic');
    await demo.getByRole('button', { name: 'Load timeline' }).click();
    const strip = demo.locator('.pdx-cut-strip');
    const handles = demo.locator('pdx-slider [role=slider]');
    const seek = demo.locator('[data-part=timeline]');
    await expect(strip.locator('canvas')).toHaveAttribute('data-samples', '16');
    await expect(handles).toHaveCount(0);
    await expect(seek).toBeHidden();
    await expect(demo.getByRole('spinbutton')).toHaveCount(0);
    await expect(demo.locator('output')).toHaveText('Full video');
    const player = demo.locator('[data-part=player]');
    const tools = demo.locator('[data-part=tools]');
    const gap = async () => {
        const a = (await player.boundingBox())!, b = (await tools.boundingBox())!;
        return b.y - a.y - a.height;
    };
    expect(Math.abs(await gap())).toBeLessThan(1);
    const video = await demo.locator('video').elementHandle();
    await strip.scrollIntoViewIfNeeded();
    const box = (await strip.boundingBox())!;
    const x = box.x + box.width / 4, y = box.y + box.height / 2;
    await page.mouse.click(x, y);
    await expect(handles).toHaveCount(0);
    await expect.poll(() => video!.evaluate((v: HTMLVideoElement) => v.currentTime)).toBeCloseTo(3, 1);
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + box.width / 4, y, { steps: 8 });
    await page.mouse.up();
    await expect(handles).toHaveCount(2);
    await expect.poll(async () => Number(await handles.last().getAttribute('aria-valuenow'))).toBeCloseTo(6, 1);
    await demo.getByRole('button', { name: 'Detach timeline' }).click();
    await expect(seek).toBeVisible();
    expect(await gap()).toBeGreaterThan(2);
    expect(await video!.evaluate(v => v.isConnected)).toBe(true);
    await demo.getByRole('button', { name: 'Dock timeline' }).click();
    await expect(handles).toHaveCount(2);
    await demo.getByRole('button', { name: 'Undo' }).click();
    await expect(handles).toHaveCount(0);
    await strip.press('i');
    await expect(handles).toHaveCount(2);
    await strip.press('Escape');
    await expect(handles).toHaveCount(0);
});

test('YouTube controls opt in, forward commands and destroy the external player', async ({ page }) => {
    const demo = page.locator('app-demo-comp-video-player-external');
    const scripts: string[] = [];
    await page.route('https://www.youtube-nocookie.com/**', route => route.fulfill({ contentType: 'text/html', body: 'Provider' }));
    await page.route('https://www.youtube.com/iframe_api', route => {
        scripts.push(route.request().url());
        return route.fulfill({ contentType: 'application/javascript', body: `
          window.YT = { Player: class {
            constructor(frame, { events }) {
              this.events = events;
              this.frame = frame;
              this.t = 0;
              queueMicrotask(() => events.onReady({ target: this }));
            }
            getDuration() { return 120; }
            getCurrentTime() { return this.t; }
            getAvailablePlaybackRates() { return [1, 1.5]; }
            playVideo() {
              if (!this.frame.allow.includes('autoplay') || this.frame.dataset.block) {
                this.events.onAutoplayBlocked();
                return;
              }
              this.frame.dataset.play = 'yes'; this.events.onStateChange({ data: 1 }); }
            pauseVideo() { this.frame.dataset.play = 'no'; this.events.onStateChange({ data: 2 }); }
            seekTo(t) { this.t = t; this.frame.dataset.seek = String(t); }
            mute() { this.frame.dataset.mute = 'yes'; }
            unMute() { this.frame.dataset.mute = 'no'; }
            setVolume(n) { this.frame.dataset.gain = String(n); }
            setPlaybackRate(n) { this.frame.dataset.rate = String(n); }
            destroy() { document.body.dataset.destroyed = 'yes'; }
          } };
          window.onYouTubeIframeAPIReady();
        ` });
    });
    await demo.locator('input').fill('fixture1234');
    expect(scripts).toEqual([]);
    await demo.getByRole('button', { name: 'Load from YouTube' }).click();
    const player = demo.locator('pdx-video-player');
    const frame = player.locator('iframe');
    await expect(frame).toHaveAttribute('src', /enablejsapi=1/);
    await expect(player.locator('[data-part=timeline]')).toHaveAttribute('max', '120');
    await player.locator('[data-part=playButton]').click();
    await expect(frame).toHaveAttribute('data-play', 'yes');
    await player.locator('[data-part=timeline]').press('End');
    await expect(frame).toHaveAttribute('data-seek', '120');
    await player.locator('[data-part=volume]').press('ArrowLeft');
    await expect(frame).toHaveAttribute('data-gain', '95');
    await player.locator('[data-part=mute]').click();
    await expect(frame).toHaveAttribute('data-mute', 'yes');
    await player.locator('select').selectOption('1.5');
    await expect(frame).toHaveAttribute('data-rate', '1.5');
    await player.locator('[data-part=playButton]').click();
    await expect(frame).toHaveAttribute('data-play', 'no');
    await frame.evaluate(el => el.setAttribute('data-block', 'once'));
    await player.locator('[data-part=playButton]').click();
    await expect(player.locator('[role=status]')).toContainText('embedded player');
    await expect(player.locator('[data-part=playButton]')).toHaveAccessibleName('Play');
    await frame.evaluate(el => el.removeAttribute('data-block'));
    await player.locator('[data-part=playButton]').click();
    await expect(frame).toHaveAttribute('data-play', 'yes');
    await expect(player.locator('[role=status]')).toBeEmpty();
    await demo.getByRole('button', { name: 'Close player' }).click();
    await expect(page.locator('body')).toHaveAttribute('data-destroyed', 'yes');
    expect(scripts).toHaveLength(1);
    await expect(demo.locator('iframe, video')).toHaveCount(0);
});

test.describe('touch trimming', () => {
    test.use({ hasTouch: true, viewport: { width: 390, height: 900 } });
    test('the filmstrip and assembly claim horizontal gestures before swipe navigation', async ({ page }) => {
        const demo = page.locator('app-demo-comp-video-editor-sequence');
        await demo.evaluate(el => el.setAttribute('dir', 'rtl'));
        const edit = demo.getByRole('group', { name: 'Assembly', exact: true });
        await edit.getByRole('button', { name: 'Load preview' }).tap();
        const strip = demo.locator('.pdx-cut-strip');
        await expect(strip.locator('canvas')).toHaveAttribute('data-samples', '16');
        const cuts = edit.locator('.cuts button');
        const cdp = await page.context().newCDPSession(page);
        for (const handle of [strip, cuts.first()]) {
            await handle.scrollIntoViewIfNeeded();
            const box = (await handle.boundingBox())!;
            const x = box.x + box.width / 2, y = box.y + box.height / 2;
            await page.evaluate(() => {
                document.addEventListener('pointerdown', e => {
                    document.body.dataset.claimed = String(e.defaultPrevented);
                }, { once: true });
            });
            await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
            await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: x + 120, y }] });
            await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
            await expect(page.locator('body')).toHaveAttribute('data-claimed', 'true');
        }
        await expect(cuts.first()).toContainText('6.00');
        await edit.getByRole('button', { name: 'Undo' }).tap();
        await expect(cuts.first()).toContainText('0.00–3.00');
    });
});

test('fit the frame strip to a phone and reuse its samples after resizing', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 920 });
    const demo = page.locator('app-demo-comp-video-editor-basic');
    await demo.getByRole('button', { name: 'Load timeline' }).click();
    const canvas = demo.locator('.pdx-cut-strip canvas');
    await expect(canvas).toHaveAttribute('data-samples', '16');
    const read = () => canvas.evaluate((el: HTMLCanvasElement) => el.width);
    const small = await read();
    expect(small).toBeLessThan(400);
    await page.setViewportSize({ width: 1280, height: 920 });
    await expect.poll(read).toBeGreaterThan(small);
    await expect(canvas).toHaveAttribute('data-samples', '16');
});

test('trim handles sit on the frames and zoom keeps the active time in view', async ({ page }) => {
    const demo = page.locator('app-demo-comp-video-editor-basic');
    await demo.getByRole('button', { name: 'Restore saved cut' }).click();
    await demo.getByRole('button', { name: 'Load timeline' }).click();
    const strip = demo.locator('.pdx-cut-strip');
    const tools = demo.locator('[data-part=tools]');
    const box = (await strip.boundingBox())!;
    for (const [index, time] of [2, 6].entries()) {
        const handle = (await tools.getByRole('slider').nth(index).boundingBox())!;
        expect(Math.abs(handle.y + handle.height / 2 - box.y - box.height / 2)).toBeLessThan(2);
        expect(handle.height).toBeGreaterThanOrEqual(box.height - 4);
        expect(handle.width).toBeGreaterThanOrEqual(24);
        const grip = await tools.getByRole('slider').nth(index).evaluate(el => getComputedStyle(el, '::before').width);
        expect(parseFloat(grip)).toBeLessThanOrEqual(10);
        expect(Math.abs(handle.x + handle.width / 2 - box.x - box.width * time / 12)).toBeLessThan(2);
    }
    await strip.click({ position: { x: box.width * 0.8, y: 30 } });
    await expect.poll(() => demo.locator('video').evaluate((v: HTMLVideoElement) => v.currentTime)).toBeCloseTo(9.6, 1);
    for (let i = 0; i < 3; i++) await demo.getByRole('button', { name: 'Zoom in' }).click();
    await expect(demo.locator('[data-part=playhead]')).toBeInViewport();
});

test('trim a source into the assembly, reorder cuts and play across the join', async ({ page }) => {
    const demo = page.locator('app-demo-comp-video-editor-sequence');
    const cuts = demo.locator('.cuts button');
    const edit = demo.getByRole('group', { name: 'Assembly', exact: true });
    const run = (name: string) => edit.getByRole('button', { name, exact: true }).click();
    await expect(edit).toBeVisible();
    await run('Load preview');
    await expect(demo.locator('.pdx-cut-strip canvas')).toHaveAttribute('data-samples', '16');
    const a = (await cuts.first().boundingBox())!;
    const b = (await cuts.last().boundingBox())!;
    expect(a.width / b.width).toBeCloseTo(3 / 4, 1);
    await cuts.first().dragTo(cuts.last());
    await expect(cuts.first()).toContainText('6.00');
    await run('Undo');
    await expect(cuts.first()).toContainText('0.00–3.00');
    const end = demo.getByRole('spinbutton').last();
    await end.fill('0.60');
    await end.press('Tab');
    await run('Update cut');
    await run('Add cut');
    await expect(cuts).toHaveCount(3);
    await expect(cuts.last()).toContainText('0.60');
    await run('Play sequence');
    await expect(cuts.nth(1)).toHaveAttribute('aria-pressed', 'true');
    await expect.poll(() => demo.locator('video').evaluate((v: HTMLVideoElement) => v.currentTime)).toBeGreaterThanOrEqual(6);
    await run('Stop');
    await expect(demo.locator('video')).toHaveJSProperty('paused', true);
});

test('sample frames, scrub, slide the selection, zoom, cancel and use keyboard commands', async ({ page }) => {
    const demo = page.locator('app-demo-comp-video-editor-basic');
    await demo.getByRole('button', { name: 'Restore saved cut' }).click();
    await demo.getByRole('button', { name: 'Load timeline' }).click();
    const strip = demo.locator('.pdx-cut-strip');
    await expect(strip.locator('canvas')).toHaveAttribute('data-samples', '16');
    await strip.scrollIntoViewIfNeeded();
    const box = (await strip.boundingBox())!;
    const move = (position: number) => page.mouse.move(box.x + box.width * position / 12, box.y + 32, { steps: 4 });
    await move(9);
    await page.mouse.click(box.x + box.width * 0.75, box.y + 32);
    await expect.poll(() => demo.locator('video').evaluate((v: HTMLVideoElement) => v.currentTime)).toBeCloseTo(9, 1);
    await move(4);
    await page.mouse.down();
    await move(6);
    await page.mouse.up();
    const read = () => demo.getByRole('spinbutton').first().evaluate(e => (e as HTMLInputElement).valueAsNumber);
    await expect.poll(read).toBeCloseTo(4, 1);
    await demo.getByRole('button', { name: 'Undo' }).click();
    await expect.poll(read).toBe(2);
    await move(4);
    await page.mouse.down();
    await move(6);
    await page.keyboard.press('Escape');
    await page.mouse.up();
    await expect.poll(read).toBe(2);
    await strip.press('Shift+ArrowRight');
    await expect.poll(read).toBe(3);
    await demo.getByRole('button', { name: 'Zoom in' }).click();
    await expect.poll(async () => (await strip.boundingBox())!.width).toBeGreaterThan(box.width * 1.9);
});

test('reversible sequence edits and unsupported effects', async ({ page }) => {
    const demo = page.locator('app-demo-comp-video-editor-sequence');
    const cuts = demo.locator('.cuts button');
    const run = (name: string) => demo.getByRole('group', { name: 'Assembly', exact: true }).getByRole('button', { name, exact: true }).click();
    await run('Split');
    await expect(cuts).toHaveCount(3);
    // Finish scrolling before the context menu opens. A scroll dismisses the menu.
    await cuts.first().evaluate(el => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
    await cuts.first().click({ button: 'right' });
    await page.getByRole('menuitem', { name: 'Copy' }).click();
    await run('Paste');
    await expect(cuts).toHaveCount(4);
    await run('Later');
    await expect(cuts.nth(2)).toHaveAttribute('aria-pressed', 'true');
    await run('warm');
    await run('Load preview');
    await run('Preview cut');
    await expect(demo.locator('video')).toHaveCSS('filter', 'sepia(0.55)');
    await run('Check export');
    await expect(demo.locator('output')).toContainText('Export blocked');
    await run('Undo');
    await run('Check export');
    await expect(demo.locator('output')).toContainText('4 cuts');
    await run('Redo');
    await expect(cuts.nth(2)).toContainText('warm');
    // As above: the output's text has moved the page since, and a scroll dismisses the menu.
    await cuts.first().evaluate(el => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
    await cuts.first().click({ button: 'right' });
    await page.getByRole('menuitem', { name: 'Cut', exact: true }).click();
    await expect(cuts).toHaveCount(3);
});

test('external reference stays usable with native controls if the API is blocked after consent', async ({ page }) => {
    const demo = page.locator('app-demo-comp-video-player-external');
    const requests: string[] = [];
    await page.route('https://www.youtube.com/iframe_api', route => route.fulfill({ status: 503 }));
    await page.route('https://www.youtube-nocookie.com/**', route => {
        requests.push(route.request().url());
        return route.fulfill({ contentType: 'text/html', body: 'Provider' });
    });
    await demo.locator('input').fill('bad.id');
    await expect(demo.getByRole('button')).toBeDisabled();
    await demo.locator('input').fill('fixture1234');
    expect(requests).toEqual([]);
    await demo.getByRole('button').click();
    await expect.poll(() => requests.length).toBe(1);
    expect(requests[0]).toContain('/embed/fixture1234?');
    await expect(demo.locator('iframe')).toBeVisible();
    await expect(demo.locator('[data-part=surface], [data-part=controls]')).toHaveCount(0);
    await demo.getByRole('button', { name: 'Close player' }).click();
    await expect(demo.locator('iframe')).toHaveCount(0);
});
