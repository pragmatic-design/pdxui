import { test, expect, type Page } from '@playwright/test';

// pdx-pdf-viewer over the pdf.js engine, on the three-page fixture (fixtures/three-pages.ts), in the dev
// server and in a production build: what the pages look like, where their text lies, what is drawn
// and what is not, and what a keyboard and a screen reader get. The logic without a browser is
// packages/ui/tests/unit/pdf-viewer.test.ts.

async function open(page: Page, height: number, attrs: Record<string, string> = {}): Promise<void> {
    await page.goto('/');
    await expect(page.locator('body')).toHaveAttribute('data-ready', 'true');
    await page.evaluate(async ([h, a]) => { await window.pdfTest.viewer(h, a); }, [height, attrs] as const);
}

const pageBox = (page: Page, n: number) => page.locator(`pdx-pdf-viewer [data-part="page"][data-page="${n}"]`);

/** Whether the canvas of page `n` is drawn: its pixel at (x, y) points from the top left, at `scale`. */
function pixel(page: Page, n: number, x: number, y: number, scale: number): Promise<number[] | null> {
    return page.evaluate(([n, x, y, scale]) => {
        const canvas = document.querySelector(`pdx-pdf-viewer [data-page="${n}"] canvas`) as HTMLCanvasElement | null;
        if (!canvas) return null;
        const ratio = canvas.width / parseFloat(canvas.style.width);
        return [...canvas.getContext('2d')!.getImageData(x * scale * ratio, y * scale * ratio, 1, 1).data];
    }, [n, x, y, scale] as const);
}

test('every page has a box of its size and an accessible name; page 2 draws its square', async ({ page }) => {
    await open(page, 900, { zoom: '1' });
    const names = await page.locator('pdx-pdf-viewer [data-part="page"]').evaluateAll((els) => els.map((e) => [e.getAttribute('role'), e.getAttribute('aria-label')]));
    expect(names).toEqual([['group', 'Page 1 of 3'], ['group', 'Page 2 of 3'], ['group', 'Page 3 of 3']]);
    await expect(page.getByRole('region', { name: 'PDF document' })).toBeVisible();

    await page.evaluate(() => (document.querySelector('pdx-pdf-viewer') as HTMLElement & { goToPage(n: number): void }).goToPage(2));
    await expect(pageBox(page, 2).locator('canvas')).toHaveCount(1);
    const box = await pageBox(page, 2).boundingBox();
    expect([Math.round(box!.width), Math.round(box!.height)]).toEqual([792, 612]);
    // The square spans (100,100)–(300,300) in PDF space: its centre is 200 from the left and 412 from the top.
    await expect.poll(() => pixel(page, 2, 200, 412, 1)).toEqual([0, 0, 0, 255]);
    expect(await pixel(page, 2, 600, 100, 1)).toEqual([255, 255, 255, 255]);
});

test('the text layer lies over the drawn text, and is what is selected', async ({ page }) => {
    await open(page, 900, { zoom: '1.5' });
    const span = pageBox(page, 1).locator('[data-part="text"] span', { hasText: 'First page' });
    await expect(span).toHaveCount(1);
    const [p, s] = await Promise.all([pageBox(page, 1).boundingBox(), span.boundingBox()]);
    // Set at x 72, 24 pt, baseline 96 pt down; at 150%: from 108 px in, its top above 144 px and its
    // bottom near it, as wide as the drawn words (a little over 100 pt).
    expect(s!.x - p!.x).toBeCloseTo(108, -1);
    expect(s!.y - p!.y).toBeGreaterThan(144 - 36);
    expect(s!.y - p!.y).toBeLessThan(144);
    expect(s!.width).toBeGreaterThan(150);
    expect(s!.width).toBeLessThan(220);
    // A dark pixel of the drawn "F" lies inside the span's box.
    const inside = await pixel(page, 1, 72 + 3, 96 - 8, 1.5);
    expect(inside![0]).toBeLessThan(128);

    const selected = await page.evaluate(() => {
        const layer = document.querySelector('pdx-pdf-viewer [data-page="1"] [data-part="text"]')!;
        getSelection()!.selectAllChildren(layer);
        return getSelection()!.toString();
    });
    expect(selected).toContain('First page');
});

test('only the pages near the viewport are drawn; the others hold no canvas until they come near', async ({ page }) => {
    await open(page, 300, { zoom: '1' });
    await expect(pageBox(page, 1).locator('canvas')).toHaveCount(1);
    expect(await pageBox(page, 3).locator('canvas').count()).toBe(0);
    await page.evaluate(() => (document.querySelector('pdx-pdf-viewer') as HTMLElement & { goToPage(n: number): void }).goToPage(3));
    await expect(pageBox(page, 3).locator('canvas')).toHaveCount(1);
    await expect(pageBox(page, 1).locator('canvas')).toHaveCount(0);
});

test('zooming keeps the page shown, and rotating turns the page and its text together', async ({ page }) => {
    await open(page, 600, { zoom: '1' });
    const viewer = page.locator('pdx-pdf-viewer');
    await page.evaluate(() => (document.querySelector('pdx-pdf-viewer') as HTMLElement & { goToPage(n: number): void }).goToPage(2));
    await viewer.locator('[data-part="zoomInButton"]').click();
    await expect.poll(() => viewer.evaluate((el) => (el as HTMLElement & { zoom: unknown }).zoom)).toBe(1.25);
    expect(await viewer.evaluate((el) => (el as HTMLElement & { page: number }).page)).toBe(2);
    await expect.poll(async () => Math.round((await pageBox(page, 2).boundingBox())!.width)).toBe(990);

    await viewer.locator('[data-part="rotateButton"]').click();
    await expect.poll(async () => { const b = await pageBox(page, 1).boundingBox(); return [Math.round(b!.width), Math.round(b!.height)]; })
        .toEqual([Math.round(842 * 1.25), Math.round(595 * 1.25)]);
    // Turned a quarter clockwise, page 1's line reads downwards near the right edge.
    await viewer.evaluate((el) => (el as HTMLElement & { goToPage(n: number): void }).goToPage(1));
    const span = pageBox(page, 1).locator('[data-part="text"] span', { hasText: 'First page' });
    await expect(span).toHaveCount(1);
    const [p, s] = await Promise.all([pageBox(page, 1).boundingBox(), span.boundingBox()]);
    expect(s!.height).toBeGreaterThan(s!.width);
    expect(s!.x - p!.x).toBeGreaterThan(p!.width * 0.8);
});

test('the keyboard: N and P page, + zooms, R turns; going to a page is announced', async ({ page }) => {
    await open(page, 600, { zoom: '1' });
    const viewer = page.locator('pdx-pdf-viewer');
    await viewer.getByRole('region', { name: 'PDF document' }).focus();
    await page.keyboard.press('n');
    await expect(viewer.locator('[data-part="status"]')).toHaveText('Page 2 of 3');
    expect(await viewer.evaluate((el) => (el as HTMLElement & { page: number }).page)).toBe(2);
    await expect(viewer.getByRole('spinbutton', { name: 'Page number' })).toHaveValue('2');
    await page.keyboard.press('p');
    await expect(viewer.locator('[data-part="status"]')).toHaveText('Page 1 of 3');
    await page.keyboard.press('+');
    await expect.poll(() => viewer.evaluate((el) => (el as HTMLElement & { zoom: unknown }).zoom)).toBe(1.25);
    await page.keyboard.press('r');
    await expect.poll(() => viewer.evaluate((el) => (el as HTMLElement & { rotation: unknown }).rotation)).toBe(90);
});

test('scrolling through the pages moves the page shown, and the field follows', async ({ page }) => {
    await open(page, 600, { zoom: '1' });
    const viewer = page.locator('pdx-pdf-viewer');
    await viewer.locator('[data-part="pages"]').evaluate((el) => { el.scrollTop = el.scrollHeight; });
    await expect.poll(() => viewer.evaluate((el) => (el as HTMLElement & { page: number }).page)).toBe(3);
    await expect(viewer.getByRole('spinbutton', { name: 'Page number' })).toHaveValue('3');
});
