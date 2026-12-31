import { readFileSync } from 'node:fs';
import { test, expect } from './fixture';

test('motion feedback replays, respects reduced motion and leaves actions usable', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await page.goto('/infra/motion', { waitUntil: 'networkidle' });
    const demo = page.locator('app-demo-infra-motion-feedback');
    const card = demo.locator('output');
    const add = demo.getByRole('button', { name: 'Add a seat' });
    await expect(card).toHaveText('2 seats');
    await card.evaluate(el => {
        const original = el.animate.bind(el);
        el.animate = (...args) => {
            el.dataset.plays = String(Number(el.dataset.plays ?? 0) + 1);
            return original(...args);
        };
    });
    await add.click();
    await add.click();
    await expect(card).toHaveText('4 seats');
    await expect(card).toHaveAttribute('data-plays', '2');
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await add.click();
    await expect(card).toHaveText('5 seats');
    await expect(card).toHaveAttribute('data-plays', '2');
    await expect(page.locator('.cmp-gallery details.source-block')).toHaveCount(9);
});

test('motion playback can be paused, reversed and cancelled from the demo', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await page.goto('/infra/motion', { waitUntil: 'networkidle' });
    const demo = page.locator('app-demo-infra-motion-playback');
    const press = (name: string) => demo.getByRole('button', { name, exact: true }).click();
    const state = () => demo.locator('.parcel').evaluate(el => el.getAnimations().map(a => [a.playState, Math.sign(a.playbackRate)]));
    await press('Play');
    await press('Pause');
    await expect.poll(state).toEqual([['paused', 1]]);
    // Reverse from a known position, even on a browser that paused on its first frame.
    await demo.locator('.parcel').evaluate(el => { el.getAnimations()[0].currentTime = 1600; });
    await press('Reverse');
    await expect.poll(state).toEqual([['running', -1]]);
    await press('Reset');
    await expect.poll(state).toEqual([]);
    await press('Play');
    await press('Pause');
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await expect.poll(state).toEqual([]);
    await expect(demo.getByRole('button', { name: 'Reverse' })).toBeDisabled();
});

test('a delivery panel reverses mid-flight and a newer selection owns both the panel and focus', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await page.setViewportSize({ width: 360, height: 900 });
    await page.goto('/infra/motion', { waitUntil: 'networkidle' });
    const demo = page.locator('app-demo-infra-motion-sequence');
    const first = demo.locator('[data-order="104"]');
    const last = demo.locator('[data-order="105"]');
    const detail = demo.locator('article');
    const close = demo.getByRole('button', { name: 'Close details' });
    const status = demo.locator('output');
    const animations = () => detail.evaluate(el => el.getAnimations({ subtree: true }).length);
    await first.scrollIntoViewIfNeeded();
    const offsets = await first.evaluate(button => {
        (button as HTMLElement).click();
        const clips = button.closest('section')!.querySelector('article')!.getAnimations({ subtree: true });
        return clips.map(clip => {
            clip.pause();
            clip.currentTime = 310;
            return clip.effect!.getTiming().delay;
        });
    });
    expect(offsets).toEqual([0, 120, 280]);
    await expect(close).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(first).toBeFocused();
    await expect(status).toHaveText('Closed');
    await expect(detail).toBeHidden();
    await expect.poll(animations).toBe(0);
    await demo.getByRole('switch', { name: 'Play in parallel' }).click();
    const starts = await demo.evaluate(el => {
        const [one, two] = el.querySelectorAll<HTMLButtonElement>('[data-order]');
        one.click();
        two.click();
        two.click();
        one.click();
        two.click();
        return el.querySelector('article')!.getAnimations({ subtree: true }).map(a => a.effect!.getTiming().delay);
    });
    expect(starts).toEqual([0, 0, 0]);
    await expect(status).toHaveText('Open');
    await expect(close).toBeFocused();
    await expect(detail).toContainText('Linen chair');
    await expect(last).toHaveAttribute('aria-expanded', 'true');
    await expect.poll(animations).toBe(0);
    await close.click();
    await expect(last).toBeFocused();
    await expect(detail).toBeHidden();
    expect(await demo.evaluate(node => node.scrollWidth - node.clientWidth)).toBeLessThanOrEqual(1);
});

test('motion reduction releases all paused clips and keeps the selected details usable', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await page.goto('/infra/motion', { waitUntil: 'networkidle' });
    const demo = page.locator('app-demo-infra-motion-sequence');
    const plays = await demo.evaluate(el => {
        el.querySelector<HTMLButtonElement>('[data-order]')!.click();
        const clips = el.getAnimations({ subtree: true }).filter(a => a.effect?.getTiming().fill === 'both');
        for (const clip of clips) clip.pause();
        return clips.length;
    });
    expect(plays).toBe(3);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await expect(demo.locator('output')).toHaveText('Open');
    await expect(demo.locator('article')).toContainText('Desk lamp');
    await expect.poll(() => demo.locator('article').evaluate(el => el.getAnimations({ subtree: true }).length)).toBe(0);
    await demo.getByRole('button', { name: 'Close details' }).click();
    await expect(demo.locator('output')).toHaveText('Closed');
    await expect(demo.locator('[data-order="104"]')).toBeFocused();
});

test('queue restores a single actionable card when undo interrupts removal', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await page.goto('/infra/motion', { waitUntil: 'networkidle' });
    const demo = page.locator('app-demo-infra-motion-queue');
    const card = demo.locator('[data-job="2"]');
    await card.scrollIntoViewIfNeeded();
    const result = await demo.evaluate(async root => {
        const old = root.querySelector<HTMLElement>('[data-job="2"]')!;
        const remove = old.querySelectorAll<HTMLButtonElement>('pdx-button button')[1];
        const undo = root.querySelector<HTMLButtonElement>('[data-undo] button')!;
        remove.focus();
        remove.click();
        await new Promise(requestAnimationFrame);
        const focus = document.activeElement === undo;
        const leaving = old.isConnected && old.inert;
        undo.click();
        await new Promise(requestAnimationFrame);
        return { leaving, focus, active: root.querySelectorAll('[data-job="2"]:not([inert])').length };
    });
    expect(result).toEqual({ leaving: true, focus: true, active: 1 });
    await expect(card).toHaveCount(1);
    await expect(card.getByRole('button', { name: 'Remove' })).toBeEnabled();
    await demo.getByRole('button', { name: 'Redo' }).click();
    await expect(card).toHaveCount(0);
});

test('queue preserves the keyed control and its focus through interrupted moves and a resize', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await page.setViewportSize({ width: 1440, height: 980 });
    await page.goto('/infra/motion', { waitUntil: 'networkidle' });
    const demo = page.locator('app-demo-infra-motion-queue');
    const card = demo.locator('[data-job="2"]');
    await card.scrollIntoViewIfNeeded();
    const height = await card.evaluate(el => el.getBoundingClientRect().height);
    await card.getByRole('button', { name: 'Details' }).click();
    await expect.poll(() => card.evaluate(el => el.getBoundingClientRect().height)).toBeGreaterThan(height);
    const result = await card.evaluate(async el => {
        if (!(el instanceof HTMLElement)) throw Error('Expected a queue card');
        const move = el.querySelector<HTMLButtonElement>('pdx-button button')!;
        const parent = el.parentElement!;
        const left = el.offsetLeft;
        move.focus();
        move.click();
        await new Promise(requestAnimationFrame);
        const moved = el.offsetLeft !== left && el.getAnimations().some(a => a.effect?.getTiming().duration === 260);
        move.click();
        await new Promise(requestAnimationFrame);
        return { moved, focus: document.activeElement === move, last: el === parent.lastElementChild };
    });
    expect(result).toEqual({ moved: true, focus: true, last: true });
    const names = demo.locator('[data-job]:not([inert]) strong');
    await expect(names).toHaveText(['Send invoices', 'Update inventory', 'Export report']);
    await expect(card.getByRole('button', { name: 'Details' })).toHaveAttribute('aria-expanded', 'true');
    const delays = await demo.evaluate(async root => {
        root.querySelector<HTMLButtonElement>('pdx-button button')!.click();
        await new Promise(requestAnimationFrame);
        return Array.from(root.querySelectorAll<HTMLElement>('[data-job="4"], [data-job="5"]'), el => getComputedStyle(el).transitionDelay);
    });
    expect(delays).toEqual(['0s, 0s', '0.06s']);
    await demo.getByRole('button', { name: 'Sort by name' }).click();
    await expect(names).toHaveText(['Check address', 'Export report', 'Print label', 'Send invoices', 'Update inventory']);
    await demo.getByRole('button', { name: 'Undo' }).click();
    await expect(names).toHaveText(['Send invoices', 'Update inventory', 'Export report', 'Check address', 'Print label']);
});

test('queue offers the same operations without motion at phone width in RTL', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.setViewportSize({ width: 360, height: 900 });
    await page.goto('/infra/motion', { waitUntil: 'networkidle' });
    const demo = page.locator('app-demo-infra-motion-queue');
    await demo.evaluate(el => el.setAttribute('dir', 'rtl'));
    await demo.getByRole('button', { name: 'Add two' }).click();
    await demo.getByRole('button', { name: 'Sort by name' }).click();
    await expect(demo.locator('[data-job]').first()).toHaveAttribute('data-job', '4');
    const queue = demo.locator('.queue');
    expect(await queue.evaluate(el => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1);
    expect(await queue.evaluate(el => el.getAnimations({ subtree: true }).length)).toBe(0);
    await expect(demo.getByRole('link', { name: 'virtualizer' })).toHaveAttribute('href', '/infra/virtualizer');
});

test('draft action owns progress, error, retry and the saved value without frame updates', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await page.goto('/infra/motion', { waitUntil: 'networkidle' });
    const demo = page.locator('app-demo-infra-motion-save');
    const status = demo.locator('output');
    const save = demo.getByRole('button', { name: 'Save draft' });
    const editor = demo.getByRole('textbox');
    await editor.fill('Ring twice');
    await demo.getByRole('checkbox').check();
    await save.click();
    await expect(status).toHaveText('Saving draft…');
    await expect(editor).toBeDisabled();
    const changes = await demo.locator('.notice').evaluate(async el => {
        const node = el.querySelector('svg')!;
        let updates = 0;
        const observer = new MutationObserver(records => updates += records.length);
        observer.observe(el, { attributes: true, childList: true, subtree: true, characterData: true });
        const playing = node.getAnimations().some(animation => animation.playState === 'running');
        for (let frame = 0; frame < 5; frame++) await new Promise(requestAnimationFrame);
        observer.disconnect();
        return { playing, updates };
    });
    expect(changes).toEqual({ playing: true, updates: 0 });
    await expect(status).toHaveText('Could not save. Try again.');
    await expect(demo.getByRole('checkbox')).not.toBeChecked();
    await expect(editor).toHaveValue('Ring twice');
    await demo.getByRole('button', { name: 'Retry' }).click();
    await expect(status).toHaveText('Draft saved.');
    await editor.fill('Leave outside');
    await expect(status).toHaveText('Unsaved changes');
});

test('cancelling a save preserves the draft and works without motion or Web Animations', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.setViewportSize({ width: 360, height: 900 });
    await page.goto('/infra/motion', { waitUntil: 'networkidle' });
    const demo = page.locator('app-demo-infra-motion-save');
    await demo.evaluate(() => Object.defineProperty(Element.prototype, 'animate', { value: undefined, configurable: true }));
    const save = demo.getByRole('button', { name: 'Save draft' });
    const cancel = demo.getByRole('button', { name: 'Cancel' });
    const editor = demo.getByRole('textbox');
    await editor.fill('Use the rear door');
    await save.click();
    await expect(demo.locator('output')).toHaveText('Saving draft…');
    expect(await demo.locator('.notice').evaluate(el => el.getAnimations({ subtree: true }).length)).toBe(0);
    await cancel.click();
    await expect(demo.locator('output')).toHaveText('Save cancelled. Your draft is still here.');
    await expect(editor).toHaveValue('Use the rear door');
    await expect(cancel).toBeDisabled();
    await save.click();
    await expect(demo.locator('output')).toHaveText('Draft saved.');
    expect(await demo.locator('.draft').evaluate(el => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1);
});

test('playground pins an independent reference, scrubs all clips and exports a runnable component', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await page.setViewportSize({ width: 375, height: 900 });
    await page.goto('/infra/motion', { waitUntil: 'networkidle' });
    const demo = page.locator('app-demo-infra-motion-playback');
    const control = (name: string) => demo.getByRole('slider', { name, exact: true });
    const track = demo.locator('[data-current]');
    await expect(track).toHaveCSS('display', 'grid');
    await expect(demo.locator('.tracks')).toHaveCSS('display', 'grid');
    expect(await demo.locator('section').evaluate(el => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1);
    await control('Duration').fill('1400');
    await demo.getByRole('button', { name: 'Use B as reference' }).click();
    await control('Duration').fill('2000');
    await control('Delay').fill('100');
    await control('Stagger').fill('400');
    await control('Repetitions').fill('1');
    await control('Midpoint').fill('30');
    await control('End').fill('80');
    await demo.getByLabel('Curve').selectOption('linear');
    await demo.getByLabel('Direction').selectOption('normal');
    await expect(demo.locator('[data-reference] span')).toContainText('1400 ms');
    await expect(track.locator('span')).toContainText('2000 ms');
    await control('Timeline').fill('1100');
    const clips = demo.locator('.tracks b');
    expect(await clips.evaluateAll(nodes => nodes.map(n => n.getAnimations()[0].currentTime))).toEqual([1100, 1100, 1100, 1100]);
    await demo.getByRole('button', { name: 'Play', exact: true }).click();
    await expect.poll(() => control('Timeline').evaluate(el => Number((el as HTMLInputElement).value))).toBeGreaterThan(1100);
    await demo.getByRole('button', { name: 'Pause' }).click();
    await demo.getByText('Source for B', { exact: true }).click();
    const pending = page.waitForEvent('download');
    await demo.getByRole('button', { name: 'Download B as .pdx' }).click();
    const download = await pending;
    const source = readFileSync(await download.path(), 'utf8');
    expect(source).toBe(await demo.locator('.export code').textContent());
    expect(download.suggestedFilename()).toBe('delivery-route.pdx');
    // Capture both staggered labels at their own start, midpoint and end.
    const samples = async (labels: import('@playwright/test').Locator) => labels.evaluateAll(nodes => nodes.map((node, i) => {
        const animation = node.getAnimations()[0];
        animation.pause();
        return [0, 1000, 2000].map(t => {
            animation.currentTime = 100 + i * 400 + t;
            const x = new DOMMatrix(getComputedStyle(node).transform).m41;
            return Math.round(100 * x / (3 * node.getBoundingClientRect().width));
        });
    }));
    const preview = await samples(track.locator('b'));
    expect(preview).toEqual([[0, 30, 80], [0, 30, 80]]);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await expect.poll(() => clips.evaluateAll(nodes => nodes.flatMap(n => n.getAnimations()).length)).toBe(0);
    await expect(control('Timeline')).toHaveValue('0');

    const { compile } = await import('@pdxui/compiler');
    expect(compile(source, download.suggestedFilename()).warnings).toEqual([]);
    // Exercise the same public paste-and-play path as a reader, in a fresh frame.
    const blank = await page.context().newPage();
    try {
        await blank.emulateMedia({ reducedMotion: 'no-preference' });
        await blank.goto('/playground', { waitUntil: 'domcontentloaded' });
        await expect(blank.locator('.pg-status')).toHaveText('✓ compiled', { timeout: 15_000 }); // Allow a cold preview frame to render the precompiled example.
        await blank.locator('.pg-editor textarea').fill(source);
        const previewFrame = blank.frameLocator('iframe.pg-frame').locator('#preview');
        await previewFrame.getByRole('button', { name: 'Play' }).click();
        expect(await samples(previewFrame.locator('.lane b'))).toEqual(preview);
    } finally {
        await blank.close();
    }
});

test('release constrains a card, interrupts a return and supports keyboard, cancellation and RTL', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await page.goto('/infra/motion', { waitUntil: 'networkidle' });
    const demo = page.locator('app-demo-infra-motion-release');
    const card = demo.locator('.swipe-ticket');
    const track = demo.locator('.track');
    const output = demo.locator('output');
    const gap = () => card.evaluate(el => {
        const box = el.getBoundingClientRect();
        const rail = el.parentElement!.getBoundingClientRect();
        return [Math.round(box.left - rail.left), Math.round(rail.right - box.right)];
    });
    const drag = async (delta: number) => {
        await track.scrollIntoViewIfNeeded();
        const start = await card.boundingBox();
        if (!start) throw Error('Card is missing');
        await page.mouse.move(start.x + 12, start.y + 12);
        await page.mouse.down();
        await page.mouse.move(start.x + 12 + delta, start.y + 12);
    };
    await demo.getByRole('checkbox').uncheck();
    await drag(36);
    await expect.poll(async () => (await gap())[0]).toBe(36);
    await page.mouse.up();
    await expect.poll(() => card.evaluate(el => el.getAnimations().length)).toBe(1);
    await demo.getByRole('button', { name: 'Reset card' }).click();
    await expect.poll(async () => (await gap())[0]).toBe(0);
    await drag(64);
    await card.dispatchEvent('pointercancel', { pointerId: 1 });
    await page.mouse.up();
    await expect(output).toContainText('Code hidden.');
    await expect.poll(async () => (await gap())[0]).toBe(0);
    await demo.getByRole('button', { name: 'Reveal code' }).press('Enter');
    await expect(output).toContainText('5042');
    await expect.poll(async () => (await gap())[1]).toBe(0);
    await demo.getByRole('button', { name: 'Hide code' }).press('Space');
    await demo.evaluate(el => el.setAttribute('dir', 'rtl'));
    await page.setViewportSize({ width: 375, height: 900 });
    await expect(card).toHaveCSS('width', '128px');
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await drag(-180);
    await page.mouse.up();
    await expect(output).toContainText('5042');
    expect((await gap())[0]).toBe(0);
    expect(await card.evaluate(el => el.getAnimations().length)).toBe(0);
    await page.setViewportSize({ width: 1280, height: 900 });
    await expect(card).toHaveCSS('width', '160px');
    expect((await gap())[0]).toBe(0);
});

test('native reading progress follows scroll and resize independently of the final note', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 900 });
    await page.goto('/infra/motion', { waitUntil: 'networkidle' });
    const demo = page.locator('app-demo-infra-motion-reading');
    const reader = demo.getByRole('region');
    const bar = demo.getByRole('progressbar');
    const value = () => bar.evaluate(el => (el as HTMLProgressElement).value);
    await reader.scrollIntoViewIfNeeded();
    await expect.poll(value).toBe(0);
    await expect(demo.locator('output')).toHaveText('Support note out of view');
    // Native Page Down can still be scrolling when the first progress update arrives.
    const scrolled = await reader.evaluateHandle(el => ({
        done: new Promise<void>(resolve => el.addEventListener('scrollend', () => resolve(), { once: true })),
    }));
    await reader.press('PageDown');
    await scrolled.evaluate(state => state.done);
    await scrolled.dispose();
    await expect.poll(value).toBeGreaterThan(0);
    await reader.press('End');
    await expect.poll(value).toBe(100);
    await expect(demo.locator('output')).toHaveText('Support note in view');
    await page.setViewportSize({ width: 1280, height: 900 });
    await reader.evaluate(el => el.scrollTop = (el.scrollHeight - el.clientHeight) / 2);
    await expect.poll(async () => Math.abs(await value() - 50)).toBeLessThanOrEqual(1);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    // The wider layout shortens the sections above the reader. It can keep
    // focus off screen, where a native Home key need not scroll the region.
    await reader.scrollIntoViewIfNeeded();
    await expect(reader).toBeInViewport({ ratio: 1 });
    await expect(reader).toBeFocused();
    await reader.press('Home');
    await expect.poll(value).toBe(0);
    await expect(demo.locator('output')).toHaveText('Support note out of view');
});
