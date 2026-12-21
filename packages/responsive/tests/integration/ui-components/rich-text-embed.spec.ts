// pdx-rich-text's videos from the allow-list (#1872), drawn in a browser: the iframe the view builds
// carries the sandbox, referrer policy and title the allow-list gives it, and its frame keeps 16:9 on a
// phone and on a desktop. The two players' hosts are answered by a stub: the scenario is measured, not
// YouTube or Vimeo, and nothing leaves the machine.
import { test, expect, type Page } from './contracts/fixture';
import { goToScenario } from './contracts/measure';
import { settle } from './contracts/assertions';
import { scenarioPage } from './contracts/generated/manifests';

const EDITOR = 'section:not([hidden]) [data-test="rt-video"]';
const PLAYERS = ['https://www.youtube-nocookie.com/**', 'https://player.vimeo.com/**'];

async function open(page: Page, width: number): Promise<void> {
    for (const host of PLAYERS) {
        await page.route(host, (route) => route.fulfill({ contentType: 'text/html', body: '<!doctype html><title>player</title>' }));
    }
    await page.setViewportSize({ width, height: 900 });
    await goToScenario(page, 'rich-text-video', 'neutral', { page: scenarioPage['rich-text-video'] });
    await settle(page);
    await expect(page.locator(`${EDITOR} .pdx-rt-embed iframe`)).toHaveCount(2);
}

test.describe('pdx-rich-text videos', () => {
    test('each iframe is built from the allow-list: sandboxed, lazy, titled by its provider', async ({ page }) => {
        await open(page, 1280);
        const frames = await page.locator(`${EDITOR} .pdx-rt-embed iframe`).evaluateAll((list) => list.map((f) => ({
            src: f.getAttribute('src'),
            sandbox: f.getAttribute('sandbox'),
            referrerpolicy: f.getAttribute('referrerpolicy'),
            allow: f.getAttribute('allow'),
            loading: f.getAttribute('loading'),
            title: f.getAttribute('title'),
        })));
        const common = {
            sandbox: 'allow-scripts allow-same-origin',
            referrerpolicy: 'strict-origin-when-cross-origin',
            allow: 'fullscreen; picture-in-picture',
            loading: 'lazy',
        };
        expect(frames).toEqual([
            { ...common, src: 'https://www.youtube-nocookie.com/embed/aqz-KE-bpKQ', title: 'YouTube video' },
            { ...common, src: 'https://player.vimeo.com/video/1084537', title: 'Vimeo video' },
        ]);
        // The value carries links, never an iframe.
        const html = await page.locator(EDITOR).evaluate((el) => (el as HTMLElement & { getHTML(): string }).getHTML());
        expect(html).not.toContain('<iframe');
        expect(html).toContain('data-pdx-embed="youtube:aqz-KE-bpKQ"');
    });

    for (const width of [390, 1280]) {
        test(`the frame is 16:9 and as wide as the text at ${width}px`, async ({ page }) => {
            await open(page, width);
            const boxes = await page.locator(`${EDITOR} .pdx-rt-embed-frame`).evaluateAll((list) => list.map((f) => {
                const frame = f.getBoundingClientRect();
                const player = f.querySelector('iframe')!.getBoundingClientRect();
                const text = f.closest('.pdx-rt-content')!.querySelector('p')!.getBoundingClientRect();
                return { width: frame.width, height: frame.height, player: [player.width, player.height], text: text.width };
            }));
            expect(boxes).toHaveLength(2);
            for (const box of boxes) {
                expect(box.width).toBeGreaterThan(0);
                expect(Math.abs(box.height - (box.width * 9) / 16), `${box.width}×${box.height} is not 16:9`).toBeLessThanOrEqual(1);
                expect(Math.abs(box.width - box.text), 'the frame is as wide as a paragraph').toBeLessThanOrEqual(1);
                expect(box.player, 'the player fills its frame').toEqual([box.width, box.height]);
            }
        });
    }

    test('its remove button shows over the video and takes it out', async ({ page }) => {
        await open(page, 1280);
        const first = page.locator(`${EDITOR} .pdx-rt-embed`).first();
        const remove = first.locator('.pdx-rt-embed-del');
        await expect(remove).toBeHidden();
        await first.hover();
        await expect(remove).toBeVisible();
        await expect(remove).toHaveAttribute('aria-label', 'Remove video');
        await remove.click();
        await expect(page.locator(`${EDITOR} .pdx-rt-embed`)).toHaveCount(1);
        await expect(page.locator(`${EDITOR} .pdx-rt-embed iframe`)).toHaveAttribute('title', 'Vimeo video');
    });
});
