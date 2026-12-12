// pdx-file-upload's `edit` (#1861), measured in Chromium: the focus of the dialog the image is edited in
// (into the editor when it opens, back to the drop zone when it closes), the same inside a modal dialog
// (a dialog opened from a dialog), and the pixels of what Apply adds. happy-dom has neither focus
// management nor a canvas; the rest of the step is file-upload-edit.test.ts.
import { test, expect, type Page } from './contracts/fixture';
import { openPage, loadMarkup } from './contracts/measure';

const FU = '#f pdx-file-upload';

async function mount(page: Page, html: string): Promise<void> {
    await loadMarkup(page, html);
    await page.evaluate((markup) => {
        document.getElementById('f')?.remove();
        const f = document.createElement('div');
        f.id = 'f';
        f.style.width = '760px';
        f.innerHTML = markup;
        document.body.appendChild(f);
    }, html);
    await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
}

/**
 * Add a 100 × 50 PNG made in the page: picked from the focused drop zone, or (`dropped`) dropped on it
 * with the focus nowhere, as a drag from the desktop leaves it.
 */
async function pick(page: Page, dropped = false): Promise<void> {
    await page.locator(FU).evaluate(async (el, drop) => {
        const c = document.createElement('canvas');
        c.width = 100; c.height = 50;
        c.getContext('2d')!.fillRect(0, 0, 100, 50);
        const blob = await new Promise<Blob>((r) => c.toBlob((b) => r(b!), 'image/png'));
        const zone = el.querySelector('[data-part="dropzone"]') as HTMLElement;
        const file = new File([blob], 'photo.png', { type: 'image/png' });
        if (!drop) {
            zone.focus();
            (el as unknown as { addFiles(f: File[]): void }).addFiles([file]);
            return;
        }
        (document.activeElement as HTMLElement | null)?.blur();
        const data = new DataTransfer();
        data.items.add(file);
        zone.dispatchEvent(new DragEvent('drop', { dataTransfer: data, bubbles: true, cancelable: true }));
    }, dropped);
    // The editor's chunk, then the image decoded: the editor reports it with pdx-load.
    await expect(page.locator(`${FU} [data-part="editor"]`)).toHaveCount(1);
    await page.locator(`${FU} [data-part="editor"]`).evaluate((ed) => new Promise<void>((r) => {
        if (ed.querySelector('[data-part="zoomValue"]')?.textContent) r();
        else ed.addEventListener('pdx-load', () => requestAnimationFrame(() => r()), { once: true });
    }));
}

/** Where the focus is: inside the edit dialog's panel, on the drop zone, or elsewhere. */
const focusIn = (page: Page) => page.locator(FU).evaluate((el) => {
    const active = document.activeElement;
    if (el.querySelector('[data-part="editDialog"] [data-part="root"]')?.contains(active)) return 'dialog';
    if (active === el.querySelector('[data-part="dropzone"]')) return 'dropzone';
    return active?.tagName.toLowerCase() ?? 'none';
});

/** The files the upload holds, decoded: their name and size in pixels. */
const held = (page: Page) => page.locator(FU).evaluate(async (el) => {
    const out: string[] = [];
    for (const f of (el as unknown as { value: File[] }).value) {
        const bmp = await createImageBitmap(f);
        out.push(`${f.name} ${bmp.width}×${bmp.height}`);
    }
    return out;
});

test.beforeEach(async ({ page }) => { await openPage(page, '/gotchas.html?case=file-upload-edit'); });

test('the editor takes the focus when it opens, and Apply gives it back to the drop zone with the edit held', async ({ page }) => {
    await mount(page, '<pdx-file-upload edit></pdx-file-upload>');
    await pick(page);
    await expect.poll(() => focusIn(page)).toBe('dialog');
    await page.locator(`${FU} [data-part="editor"]`).evaluate((ed) => { (ed as unknown as { tool: string }).tool = 'rotate'; });
    await page.locator(`${FU} [data-part="rotateRightButton"]`).click();
    await page.locator(`${FU} [data-part="editApply"]`).click();
    await expect.poll(() => held(page)).toEqual(['photo.png 50×100']);
    await expect.poll(() => focusIn(page)).toBe('dropzone');
});

test('Escape keeps the image as picked and gives the focus back to the drop zone', async ({ page }) => {
    await mount(page, '<pdx-file-upload edit></pdx-file-upload>');
    await pick(page);
    await expect.poll(() => focusIn(page)).toBe('dialog');
    await page.keyboard.press('Escape');
    await expect.poll(() => held(page)).toEqual(['photo.png 100×50']);
    await expect.poll(() => focusIn(page)).toBe('dropzone');
});

test('an image dropped with the focus nowhere: the focus goes to the drop zone when the edit closes', async ({ page }) => {
    await mount(page, '<pdx-file-upload edit></pdx-file-upload>');
    await pick(page, true);
    await expect.poll(() => focusIn(page)).toBe('dialog');
    await page.locator(`${FU} [data-part="editApply"]`).click();
    await expect.poll(() => held(page)).toEqual(['photo.png 100×50']);
    await expect.poll(() => focusIn(page)).toBe('dropzone');
});

test('inside a modal dialog, Escape closes the edit and leaves the outer dialog open', async ({ page }) => {
    await mount(page, '<pdx-dialog open title="Your profile"><pdx-file-upload edit label="Your photo"></pdx-file-upload></pdx-dialog>');
    await pick(page);
    await expect.poll(() => focusIn(page)).toBe('dialog');
    // The edit dialog is on top: its Apply is what a click there reaches.
    const onTop = await page.locator(`${FU} [data-part="editApply"]`).evaluate((b) => {
        const r = b.getBoundingClientRect();
        return document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2) === b;
    });
    expect(onTop).toBe(true);
    await page.keyboard.press('Escape');
    await expect.poll(() => held(page)).toEqual(['photo.png 100×50']);
    await expect.poll(() => focusIn(page)).toBe('dropzone');
    expect(await page.locator('#f > pdx-dialog').evaluate((d) => (d as unknown as { open: boolean }).open)).toBe(true);
});
