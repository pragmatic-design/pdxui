// Three editing gestures of pdx-rich-text, with real keys and no pauses between them.
//
// Chromium is where the selection is asynchronous: the model learns of a selection change from a
// queued selectionchange, so a shortcut pressed right after Shift+Ctrl+Left can run on the old
// caret. That shows at automation speed — a macro, a fast typist, every end-to-end test — and not
// at human speed. The other two gestures can fail at any speed: bold at a caret doing nothing, and
// select-all plus delete sending the next letter into a paragraph of its own.
import { test, expect, type Page } from './contracts/fixture';
import { goToScenario } from './contracts/measure';
import { settle } from './contracts/assertions';
import { scenarioPage } from './contracts/generated/manifests';

const CONTENT = 'section:not([hidden]) [data-test="rt"] .pdx-rt-content';

/** The rich-text-basic scenario: one paragraph, «Hello world»; the caret at the end of it. */
async function open(page: Page): Promise<void> {
    await goToScenario(page, 'rich-text-basic', 'neutral', { page: scenarioPage['rich-text-basic'] });
    await settle(page);
    await page.locator(CONTENT).click();
    await page.keyboard.press('End');
}

const html = (page: Page): Promise<string> => page.locator(CONTENT).innerHTML();

test.describe('pdx-rich-text editing gestures', () => {
    test('bold at a caret: Ctrl+B, then typing, writes bold text there', async ({ page }) => {
        await open(page);
        await page.keyboard.press('Home');
        for (let i = 0; i < 5; i++) await page.keyboard.press('ArrowRight'); // Hello| world
        await page.keyboard.press('Control+b');
        await page.keyboard.type('XY');
        expect(await html(page)).toBe('<p>Hello<strong>XY</strong> world</p>');
    });

    test('the control: Ctrl+B twice at a caret leaves the typing plain', async ({ page }) => {
        await open(page);
        await page.keyboard.press('Home');
        for (let i = 0; i < 5; i++) await page.keyboard.press('ArrowRight');
        await page.keyboard.press('Control+b');
        await page.keyboard.press('Control+b');
        await page.keyboard.type('XY');
        expect(await html(page)).toBe('<p>HelloXY world</p>');
    });

    test('Shift+Ctrl+Left then Ctrl+B at once bolds the word just selected', async ({ page }) => {
        await open(page);
        await page.keyboard.press('Shift+Control+ArrowLeft');
        await page.keyboard.press('Control+b');
        expect(await html(page)).toBe('<p>Hello <strong>world</strong></p>');
    });

    test('Ctrl+A, Backspace, then «Abc» gives one paragraph «Abc»', async ({ page }) => {
        await open(page);
        await page.keyboard.press('Control+a');
        await page.keyboard.press('Backspace');
        await page.keyboard.type('Abc');
        expect(await html(page)).toBe('<p>Abc</p>');
    });
});

// A paste lands at the caret, keeps its formatting, and leaves the caret at the end of what it pasted
// (#1845): the next letter typed goes there.
test.describe('pdx-rich-text paste', () => {
    /**
     * Put the DOM caret at `offset` in the first paragraph's text and paste `html` and `text` there, in
     * one task: the selectionchange that tells the model of the new caret is queued and has not run when
     * the paste arrives, as with a paste from the context menu right after a click, or a script's.
     */
    async function pasteAt(page: Page, offset: number, html: string, text: string): Promise<void> {
        await page.locator(CONTENT).evaluate((el, data) => {
            const textNode = el.querySelector('p')!.firstChild!;
            const range = document.createRange();
            range.setStart(textNode, data.offset);
            range.collapse(true);
            const sel = document.getSelection()!;
            sel.removeAllRanges();
            sel.addRange(range);
            const clipboardData = new DataTransfer();
            clipboardData.setData('text/html', data.html);
            clipboardData.setData('text/plain', data.text);
            el.dispatchEvent(new ClipboardEvent('paste', { clipboardData, bubbles: true, cancelable: true }));
        }, { offset, html, text });
    }

    test('two paragraphs pasted mid-word split it, and the caret is at the end of the pasted text', async ({ page }) => {
        await open(page);
        await pasteAt(page, 6, '<p>one</p><p><b>two</b></p>', 'one\n\ntwo'); // Hello |world
        const caret = await page.evaluate(() => {
            const s = document.getSelection()!;
            return { text: s.anchorNode?.textContent, offset: s.anchorOffset };
        });
        expect(caret, 'the DOM caret after «two»').toEqual({ text: 'two', offset: 3 });
        await page.keyboard.type('Z');
        expect(await html(page)).toBe('<p>Hello one</p><p><strong>two</strong>Zworld</p>');
    });

    /** Put `html` and `text` on the system clipboard, as a copy from another page does. */
    async function copy(page: Page, html: string, text: string): Promise<void> {
        await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
        await page.evaluate((data) => navigator.clipboard.write([new ClipboardItem({
            'text/html': new Blob([data.html], { type: 'text/html' }),
            'text/plain': new Blob([data.text], { type: 'text/plain' }),
        })]), { html, text });
    }

    // Chromium hands the paste a web page's bold word as `<html><head></head><body><b>bold</b></body></html>`:
    // inline markup with no block around it, which stays in the line.
    test('Ctrl+V of a bold word copied from a page puts it in the line, bold', async ({ page }) => {
        await open(page);
        await copy(page, '<b>bold</b>', 'bold');
        await page.keyboard.press('Control+V');
        expect(await html(page)).toBe('<p>Hello world<strong>bold</strong></p>');
    });

    // #1849. Measured: Chromium dispatches a paste for Ctrl+Shift+V, with the text alone on its
    // clipboardData; the editor makes it plain text itself too, from the key, for a browser that does not.
    test('Ctrl+Shift+V of the same bold word pastes it as plain text', async ({ page }) => {
        await open(page);
        await copy(page, '<b>bold</b>', 'bold');
        await page.keyboard.press('Control+Shift+V');
        expect(await html(page)).toBe('<p>Hello worldbold</p>');
    });
});

// A maximum length (#1865): real keys stop at it, and a longer value set from outside is the form's
// `tooLong` and the host's `:state(over-limit)` — ElementInternals, which only a browser has.
test.describe('pdx-rich-text maxlength', () => {
    type Limited = HTMLElement & {
        maxlength: number; setHTML(html: string): void; getText(): string;
        checkValidity(): boolean; validity: ValidityState; validationMessage: string;
    };
    const HOST = 'section:not([hidden]) [data-test="rt"]';

    test('typing stops at the limit: «Hello world» with maxlength 13 takes «ab» of «abc»', async ({ page }) => {
        await open(page);
        await page.locator(HOST).evaluate((el) => { (el as Limited).maxlength = 13; });
        await page.keyboard.type('abc');
        expect(await html(page)).toBe('<p>Hello worldab</p>');
    });

    test('a longer value set from outside stays whole, is tooLong and over-limit, and valid once shortened', async ({ page }) => {
        await open(page);
        const state = () => page.locator(HOST).evaluate((el) => {
            const host = el as Limited;
            return {
                text: host.getText(), valid: host.checkValidity(), tooLong: host.validity.tooLong,
                over: host.matches(':state(over-limit)'), message: host.validationMessage,
            };
        });
        await page.locator(HOST).evaluate((el) => {
            (el as Limited).maxlength = 5;
            (el as Limited).setHTML('<p>abcdefgh</p>');
        });
        await expect.poll(async () => (await state()).text).toBe('abcdefgh');
        expect(await state()).toEqual({ text: 'abcdefgh', valid: false, tooLong: true, over: true, message: 'Maximum 5 characters' });
        await page.locator(CONTENT).click();
        await page.keyboard.press('End');
        for (let i = 0; i < 3; i++) await page.keyboard.press('Backspace');
        expect(await state()).toEqual({ text: 'abcde', valid: true, tooLong: false, over: false, message: '' });
    });
});

// Tab nests a list item, and Shift+Tab lifts that item alone, not the whole list.
test.describe('pdx-rich-text list indentation', () => {
    /** A bullet list «a», «b», the caret at the end of «b». */
    async function twoItems(page: Page): Promise<void> {
        await open(page);
        await page.keyboard.press('Control+a');
        await page.keyboard.press('Backspace');
        await page.keyboard.press('Control+Shift+8');
        await page.keyboard.type('a');
        await page.keyboard.press('Enter');
        await page.keyboard.type('b');
        expect(await html(page), 'the starting list').toBe('<ul><li><p>a</p></li><li><p>b</p></li></ul>');
    }

    test('Tab on the second item nests it, keeps focus, and the typing goes on in it', async ({ page }) => {
        await twoItems(page);
        await page.keyboard.press('Tab');
        await page.keyboard.type('X');
        expect(await html(page)).toBe('<ul><li><p>a</p><ul><li><p>bX</p></li></ul></li></ul>');
        await expect(page.locator(CONTENT)).toBeFocused();
    });

    test('Shift+Tab lifts the nested item back, and only that item', async ({ page }) => {
        await twoItems(page);
        await page.keyboard.press('Tab');
        await page.keyboard.press('Shift+Tab');
        await page.keyboard.type('Y');
        expect(await html(page)).toBe('<ul><li><p>a</p></li><li><p>bY</p></li></ul>');
        await page.keyboard.press('Shift+Tab');
        expect(await html(page)).toBe('<ul><li><p>a</p></li></ul><p>bY</p>');
    });
});

// Fullscreen and print (#1868), measured in the browser: the geometry against the window, and the
// print media with the host marked as printing.
test.describe('pdx-rich-text fullscreen and print', () => {
    const HOST_SEL = 'section:not([hidden]) [data-test="rt-fullscreen"]';
    const FS_CONTENT = `${HOST_SEL} .pdx-rt-content`;

    type Box = { x: number; y: number; width: number; height: number };
    const box = async (page: Page, selector: string): Promise<Box> => {
        const b = await page.locator(selector).boundingBox();
        if (!b) throw new Error(`${selector} has no box`);
        return b;
    };

    /** The scenario turns fullscreen on from its button; the focus goes into the text. */
    async function openFullscreen(page: Page): Promise<void> {
        await goToScenario(page, 'rich-text-fullscreen', 'neutral', { page: scenarioPage['rich-text-fullscreen'] });
        await settle(page);
        await page.locator(FS_CONTENT).click();
    }

    for (const [width, height] of [[1280, 800], [390, 844]] as const) {
        test(`at ${width}px the editor covers the window, and Escape puts it back where it was`, async ({ page }) => {
            await page.setViewportSize({ width, height });
            await openFullscreen(page);
            const viewport = { x: 0, y: 0, width, height };
            const near = (a: Box, b: Box): void => {
                for (const k of ['x', 'y', 'width', 'height'] as const) expect(Math.abs(a[k] - b[k]), `${k}: ${a[k]} vs ${b[k]}`).toBeLessThanOrEqual(1);
            };
            near(await box(page, HOST_SEL), viewport);
            const scrollable = await page.evaluate(() => getComputedStyle(document.documentElement).overflow);
            expect(scrollable, 'the page behind scrolls while the editor is fullscreen').toBe('hidden');

            await page.keyboard.press('Escape');
            const before = await box(page, HOST_SEL);
            expect(before.width, 'out of fullscreen it is back in its 560px box').toBeLessThan(width === 390 ? 391 : 561);
            await expect(page.locator(FS_CONTENT), 'Escape took the focus out of the text').toBeFocused();
            expect(await page.evaluate(() => getComputedStyle(document.documentElement).overflow)).not.toBe('hidden');

            // On again from the button, off again with Escape: the same box as before.
            await page.locator(`${HOST_SEL} [data-command="toggleFullscreen"]`).click();
            near(await box(page, HOST_SEL), viewport);
            await expect(page.locator(`${HOST_SEL} [data-command="toggleFullscreen"]`)).toHaveAttribute('aria-pressed', 'true');
            await page.keyboard.press('Escape');
            near(await box(page, HOST_SEL), before);
            await expect(page.locator(`${HOST_SEL} [data-command="toggleFullscreen"]`)).toHaveAttribute('aria-pressed', 'false');
        });
    }

    test('printing shows the document alone, at its full length', async ({ page }) => {
        await openFullscreen(page);
        await page.keyboard.press('Escape');
        // Something of the page's own beside the editor, which the print must leave out; and the
        // browser's print, which would open a dialog, stood in for: the mark stays until afterprint.
        await page.evaluate(() => {
            const note = document.createElement('p');
            note.id = 'outside';
            note.textContent = 'Not part of the document';
            document.body.prepend(note);
            window.print = (): void => undefined;
        });
        await page.locator(`${HOST_SEL} [data-command="print"]`).click();
        await page.emulateMedia({ media: 'print' });

        await expect(page.locator('#outside'), 'the page around the editor prints').toBeHidden();
        await expect(page.locator(`${HOST_SEL} [data-part="toolbar"]`), 'the toolbar prints').toBeHidden();
        await expect(page.locator(FS_CONTENT)).toBeVisible();
        const sizes = await page.evaluate((sel) => {
            const content = document.querySelector<HTMLElement>(sel)!;
            const field = content.parentElement!;
            return { content: content.getBoundingClientRect().height, scroll: content.scrollHeight, field: field.getBoundingClientRect().height };
        }, FS_CONTENT);
        expect(sizes.content, 'the document is cut at the 160px max-height').toBeGreaterThan(160);
        expect(Math.abs(sizes.content - sizes.scroll), 'the document is cut inside its own box').toBeLessThanOrEqual(1);
        expect(sizes.field, 'the frame around the text cuts it').toBeGreaterThanOrEqual(sizes.content - 1);

        // The control: once the browser says the print is over, a print shows the page as it is.
        await page.evaluate(() => window.dispatchEvent(new Event('afterprint')));
        await expect(page.locator('#outside')).toBeVisible();
        await expect(page.locator(`${HOST_SEL} [data-part="toolbar"]`)).toBeVisible();
    });
});
