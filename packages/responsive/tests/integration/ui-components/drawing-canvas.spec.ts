import { test, expect } from './contracts/fixture';

interface Frame {
    label: string;
    errors: number;
    painted: string[];
    dirty: number[][];
}

test('canvas repaints old and new ink only, matching a fresh drawing through overlap, zoom and history', async ({ page }) => {
    await page.goto('/drawing-canvas.html');
    const result = await page.locator('output').innerText();
    expect(result).toMatch(/^\[/);
    const frames: Frame[] = JSON.parse(result);
    expect(frames.map(f => f.label)).toEqual([
        'initial', 'overlap', 'reverse', 'cancel', 'partial', 'undo', 'redo',
        'zoom', 'separate', 'restore', 'view change', 'offscreen', 'resize',
    ]);
    for (const { label, errors, dirty, painted } of frames) {
        expect(errors, label).toBe(0);
        if (label === 'offscreen') {
            expect(dirty).toEqual([]);
            expect(painted).toEqual([]);
        } else if (['initial', 'zoom', 'view change', 'resize'].includes(label)) {
            expect(dirty).toEqual([[0, 0, label === 'resize' ? 700 : 840, 420]]);
        } else {
            expect(dirty.length, label).toBeGreaterThan(0);
            expect(dirty.every(([x, y, w, h]) => x >= 0 && y >= 0 && x + w <= 840 && y + h <= 420), label).toBe(true);
            expect(new Set(painted).size, label).toBe(painted.length);
            if (label === 'separate' || label === 'restore') {
                expect(dirty).toHaveLength(2);
                expect(painted).toEqual(['e']);
            } else {
                expect(painted, label).not.toContain('e');
                expect(painted, label).toContain('ab');
            }
            if (label === 'overlap') expect(painted).toContain('c');
        }
    }
});

test('canvas shares drag cancellation with SVG after pan, zoom and CSS scaling', async ({ page }) => {
    await page.goto('/drawing-canvas.html');
    const canvas = page.locator('canvas');
    await expect(canvas).toHaveAttribute('data-ready', '');
    const image = () => canvas.evaluate(el => (el as HTMLCanvasElement).toDataURL());
    const before = await image();
    const box = (await canvas.boundingBox())!;
    // After redo, B starts at (94,54).
    const x = box.x + (18 + 1.75 * 115) * box.width / 700;
    const y = box.y + (12 + 1.75 * 66) * box.height / 420;
    await page.mouse.move(x, y);
    await page.mouse.down();
    await expect(canvas).toHaveAttribute('data-selected', 'b');
    await page.mouse.move(x + 33, y + 20);
    expect(await image() === before).toBe(false);
    await page.keyboard.press('Escape');
    await page.mouse.up();
    expect(await image() === before).toBe(true);
    expect(await canvas.getAttribute('data-moves')).toBeNull();
    await canvas.press('ArrowRight');
    const shifted = await image();
    expect(shifted === before).toBe(false);
    await expect(canvas).toHaveAttribute('data-moves', '1');
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + 4 * 1.75 * box.width / 700, y);
    await page.mouse.up();
    await expect(canvas).toHaveAttribute('data-moves', '2');
    await canvas.press('ArrowLeft');
    expect(await image() === shifted).toBe(true);
    await canvas.press('Delete');
    await canvas.press('ArrowLeft');
    expect(await image() === shifted).toBe(true);
});
