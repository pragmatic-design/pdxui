// A drop on pdx-rich-text lands at the drop point (#1853), through the same pipeline as a paste.
//
// The drops are synthetic: a DragEvent carrying a DataTransfer, dispatched on the editing area at the
// coordinates of a measured point of its text. Chromium hands a page no other way to drop external
// content. An internal move starts with the editor's own dragstart, on the same DataTransfer.
import { test, expect, type Page } from './contracts/fixture';
import { goToScenario } from './contracts/measure';
import { settle } from './contracts/assertions';
import { scenarioPage } from './contracts/generated/manifests';

const HOST = 'section:not([hidden]) [data-test="rt"]';
const CONTENT = `${HOST} .pdx-rt-content`;

/** The rich-text-basic scenario: one paragraph, «Hello world». */
async function open(page: Page): Promise<void> {
    await goToScenario(page, 'rich-text-basic', 'neutral', { page: scenarioPage['rich-text-basic'] });
    await settle(page);
}

interface DropData { html?: string; text?: string; file?: boolean }

/**
 * Drop `data` on the first paragraph's text at character `offset`, measured in the page. Returns
 * whether the drop's default was prevented: the editor took it.
 */
async function dropAt(page: Page, offset: number, data: DropData): Promise<boolean> {
    return page.locator(CONTENT).evaluate(async (el, d) => {
        const text = el.querySelector('p')!.firstChild!;
        const range = document.createRange();
        range.setStart(text, d.offset);
        range.collapse(true);
        const rect = range.getBoundingClientRect();
        const dataTransfer = new DataTransfer();
        if (d.html) dataTransfer.setData('text/html', d.html);
        if (d.text) dataTransfer.setData('text/plain', d.text);
        if (d.file) {
            const canvas = document.createElement('canvas');
            canvas.width = 8; canvas.height = 8;
            const blob = await new Promise<Blob>((r) => canvas.toBlob((b) => r(b!), 'image/png'));
            dataTransfer.items.add(new File([blob], 'dropped.png', { type: 'image/png' }));
        }
        const at = { clientX: rect.left + 1, clientY: rect.top + rect.height / 2 };
        el.dispatchEvent(new DragEvent('dragover', { dataTransfer, bubbles: true, cancelable: true, ...at }));
        const drop = new DragEvent('drop', { dataTransfer, bubbles: true, cancelable: true, ...at });
        el.dispatchEvent(drop);
        return drop.defaultPrevented;
    }, { offset, ...data });
}

/** The document's first paragraph, as the model holds it: its text runs and their marks. */
async function firstParagraph(page: Page): Promise<{ text: string; marks: string[] }[]> {
    return page.locator(HOST).evaluate((el) => {
        const json = (el as HTMLElement & { getJSON(): { content: { type: string; content?: { text?: string; marks?: { type: string }[] }[] }[] } }).getJSON();
        const p = json.content[0];
        return (p.content ?? []).map((n) => ({ text: n.text ?? '', marks: (n.marks ?? []).map((m) => m.type) }));
    });
}

const plain = (runs: { text: string }[]): string => runs.map((r) => r.text).join('');

test.describe('pdx-rich-text drop (#1853)', () => {
    test('text dropped in the middle of a paragraph lands at that point, in the model', async ({ page }) => {
        await open(page);
        expect(await dropAt(page, 6, { text: 'big ' }), 'the editor did not take the drop').toBe(true);
        await expect.poll(async () => plain(await firstParagraph(page))).toBe('Hello big world');
    });

    test('HTML with <b> dropped keeps the bold', async ({ page }) => {
        await open(page);
        await dropAt(page, 6, { html: '<b>big</b> ', text: 'big ' });
        await expect.poll(() => firstParagraph(page)).toEqual([
            { text: 'Hello ', marks: [] },
            { text: 'big', marks: ['bold'] },
            { text: ' world', marks: [] },
        ]);
    });

    test('a selection dragged within the editor moves, and one Ctrl+Z puts it back', async ({ page }) => {
        await open(page);
        // «Hello » selected, dragged by the editor's own dragstart, dropped after «world».
        await page.locator(CONTENT).evaluate((el) => {
            const text = el.querySelector('p')!.firstChild!;
            const selection = document.getSelection()!;
            const range = document.createRange();
            range.setStart(text, 0);
            range.setEnd(text, 6);
            selection.removeAllRanges();
            selection.addRange(range);
            document.dispatchEvent(new Event('selectionchange'));
        });
        await page.waitForTimeout(0);
        await page.locator(CONTENT).evaluate((el) => {
            const text = el.querySelector('p')!.firstChild!;
            const dataTransfer = new DataTransfer();
            const end = document.createRange();
            end.setStart(text, 11);
            end.collapse(true);
            const rect = end.getBoundingClientRect();
            const at = { clientX: rect.right, clientY: rect.top + rect.height / 2 };
            el.dispatchEvent(new DragEvent('dragstart', { dataTransfer, bubbles: true, cancelable: true }));
            el.dispatchEvent(new DragEvent('dragover', { dataTransfer, bubbles: true, cancelable: true, ...at }));
            el.dispatchEvent(new DragEvent('drop', { dataTransfer, bubbles: true, cancelable: true, ...at }));
            el.dispatchEvent(new DragEvent('dragend', { dataTransfer, bubbles: true }));
        });
        await expect.poll(async () => plain(await firstParagraph(page))).toBe('worldHello ');
        await page.locator(CONTENT).focus();
        await page.keyboard.press('Control+z');
        await expect.poll(async () => plain(await firstParagraph(page))).toBe('Hello world');
    });

    test('with a file provider, a dropped image file is uploaded and inserted', async ({ page }) => {
        await open(page);
        await page.locator(HOST).evaluate((el) => {
            const uploaded: string[] = [];
            (window as unknown as { uploaded: string[] }).uploaded = uploaded;
            (el as HTMLElement & { provider: unknown }).provider = {
                async list() { return { entries: [] }; },
                async stat(path: string) { return { path, name: '', kind: 'folder' }; },
                async createFolder() {}, async rename() {}, async move() {}, async remove() {},
                async upload(path: string, file: File) {
                    uploaded.push(`${path}/${file.name}`);
                    return { path: `${path}/${file.name}`, name: file.name, kind: 'file' };
                },
                async download(path: string) { return `https://files.example${path}`; },
            };
        });
        await dropAt(page, 6, { file: true });
        await expect.poll(() => page.evaluate(() => (window as unknown as { uploaded: string[] }).uploaded)).toEqual(['/images/dropped.png']);
        await expect(page.locator(`${CONTENT} img`)).toHaveAttribute('src', 'https://files.example/images/dropped.png');
    });

    test('pdx-paste fires for a drop, and cancelling it leaves the document unchanged', async ({ page }) => {
        await open(page);
        await page.locator(HOST).evaluate((el) => {
            const seen: string[] = [];
            (window as unknown as { seen: string[] }).seen = seen;
            el.addEventListener('pdx-paste', (e) => {
                seen.push((e as CustomEvent<{ text: string }>).detail.text);
                e.preventDefault();
            });
        });
        await dropAt(page, 6, { text: 'big ' });
        await expect.poll(() => page.evaluate(() => (window as unknown as { seen: string[] }).seen)).toEqual(['big ']);
        expect(plain(await firstParagraph(page))).toBe('Hello world');
    });

    test('a dragover shows where the drop lands, and leaving hides it', async ({ page }) => {
        await open(page);
        const caret = await page.locator(CONTENT).evaluate((el) => {
            const text = el.querySelector('p')!.firstChild!;
            const range = document.createRange();
            range.setStart(text, 6);
            range.collapse(true);
            const rect = range.getBoundingClientRect();
            const dataTransfer = new DataTransfer();
            dataTransfer.setData('text/plain', 'x');
            el.dispatchEvent(new DragEvent('dragover', { dataTransfer, bubbles: true, cancelable: true, clientX: rect.left + 1, clientY: rect.top + rect.height / 2 }));
            const line = el.parentElement!.querySelector<HTMLElement>('.pdx-rt-drop-caret');
            const box = line && !line.hidden ? line.getBoundingClientRect() : null;
            return box && { dx: Math.abs(box.left - rect.left), top: box.top, bottom: box.bottom, caretTop: rect.top, caretBottom: rect.bottom, width: box.width };
        });
        expect(caret, 'no drop caret shown').not.toBeNull();
        expect(caret!.dx, 'the caret is not at the drop point').toBeLessThanOrEqual(2);
        expect(caret!.width).toBeGreaterThan(0);
        expect(caret!.top).toBeLessThanOrEqual(caret!.caretBottom);
        expect(caret!.bottom).toBeGreaterThanOrEqual(caret!.caretTop);
        const hidden = await page.locator(CONTENT).evaluate((el) => {
            el.dispatchEvent(new DragEvent('dragleave', { bubbles: true, relatedTarget: document.body }));
            const line = el.parentElement!.querySelector<HTMLElement>('.pdx-rt-drop-caret');
            return !line || line.hidden;
        });
        expect(hidden).toBe(true);
    });
});
