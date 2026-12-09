// pdx-dialog without a modal, moved by its header and sized by its corners (#1709), with real pointer
// events: the page behind it takes a click, a drag of the header moves the panel by as much, a drag of
// a corner sizes it, the viewport holds both, and on a narrow screen it sits at the bottom and stays.
import type { Page } from '@playwright/test';
import { test, expect } from './contracts/fixture';
import { goToScenario } from './contracts/measure';
import { settle } from './contracts/assertions';
import { scenarioPage } from './contracts/generated/manifests';

type Box = { x: number; y: number; width: number; height: number };

const DLG = 'section:not([hidden]) [data-test="dlg"]';
const PANEL = `${DLG} .pdx-dialog-panel`;
const HEADER = `${DLG} .pdx-dialog-header`;

async function open(page: Page, width = 1280): Promise<void> {
    await page.setViewportSize({ width, height: 800 });
    await goToScenario(page, 'dialog-floating', 'neutral', { page: scenarioPage['dialog-floating'] });
    await page.locator(PANEL).waitFor();
    await settled(page);
}

/** A frame, and the panel's open animation over: its scale-in would shrink every box measured during it. */
async function settled(page: Page): Promise<void> {
    await settle(page);
    await page.locator(PANEL).evaluate((el) => Promise.all(el.getAnimations().map((a) => a.finished)));
}

/** Wait until the panel is placed: moving and resizing come in a module loaded on first use. */
async function placed(page: Page): Promise<void> {
    await page.locator(`${PANEL}[data-pdx-transform-item]`).waitFor();
    await settled(page);
}

const box = async (page: Page, sel: string) => (await page.locator(sel).boundingBox()) as Box;

async function drag(page: Page, from: { x: number; y: number }, dx: number, dy: number): Promise<void> {
    await page.mouse.move(from.x, from.y);
    await page.mouse.down();
    // Several steps, as a hand moves: the first passes the primitive's threshold, the rest follow.
    await page.mouse.move(from.x + dx / 2, from.y + dy / 2, { steps: 4 });
    await page.mouse.move(from.x + dx, from.y + dy, { steps: 4 });
    await page.mouse.up();
    await settle(page);
}

/** A point on the header's title, away from the close button. */
async function onTitle(page: Page) {
    const h = await box(page, HEADER);
    return { x: h.x + 40, y: h.y + h.height / 2 };
}

test('the page behind a non-modal dialog takes a click, and the dialog stays open', async ({ page }) => {
    await open(page);
    await page.evaluate(() => {
        const b = document.querySelector('section:not([hidden]) [data-test="behind"]')!;
        b.addEventListener('click', () => { (window as unknown as { clicks: number }).clicks = ((window as unknown as { clicks?: number }).clicks ?? 0) + 1; });
    });
    await page.locator('section:not([hidden]) [data-test="behind"]').click();
    expect(await page.evaluate(() => (window as unknown as { clicks?: number }).clicks ?? 0)).toBe(1);
    expect(await page.locator(DLG).evaluate((el) => (el as HTMLElement & { open: boolean }).open)).toBe(true);
});

test('a drag of the header by 100 px moves the dialog by 100 px', async ({ page }) => {
    await open(page);
    await placed(page);
    const before = await box(page, PANEL);
    await drag(page, await onTitle(page), 100, 60);
    const after = await box(page, PANEL);
    expect(Math.abs(after.x - before.x - 100), `moved ${after.x - before.x} px across`).toBeLessThanOrEqual(1);
    expect(Math.abs(after.y - before.y - 60), `moved ${after.y - before.y} px down`).toBeLessThanOrEqual(1);
    expect(after.width).toBeCloseTo(before.width, 0);
});

test('a drag on the body does not move it, and its text can be selected', async ({ page }) => {
    await open(page);
    await placed(page);
    const before = await box(page, PANEL);
    const p = await box(page, `${DLG} p`);
    // Along the first line of the paragraph: its middle can fall between two lines.
    await drag(page, { x: p.x + 4, y: p.y + 8 }, 120, 0);
    const after = await box(page, PANEL);
    expect(after.x).toBeCloseTo(before.x, 0);
    const selected = await page.evaluate(() => String(getSelection()));
    expect(selected.length, 'dragging over the text selected none of it').toBeGreaterThan(0);
});

test('a drag of its south-east corner sizes it, and the viewport holds the size', async ({ page }) => {
    await open(page);
    await placed(page);
    const before = await box(page, PANEL);
    const corner = { x: before.x + before.width - 1, y: before.y + before.height - 1 };
    await drag(page, corner, 80, 40);
    const grown = await box(page, PANEL);
    expect(Math.abs(grown.width - before.width - 80), `grew ${grown.width - before.width} px wide`).toBeLessThanOrEqual(1.5);
    expect(Math.abs(grown.height - before.height - 40), `grew ${grown.height - before.height} px tall`).toBeLessThanOrEqual(1.5);

    await drag(page, { x: grown.x + grown.width - 1, y: grown.y + grown.height - 1 }, 2000, 2000);
    const held = await box(page, PANEL);
    const vp = page.viewportSize()!;
    expect(held.x + held.width, 'the right edge left the viewport').toBeLessThanOrEqual(vp.width + 0.5);
    expect(held.y + held.height, 'the bottom edge left the viewport').toBeLessThanOrEqual(vp.height + 0.5);
});

test('a drag far past the edge leaves the dialog inside the viewport', async ({ page }) => {
    await open(page);
    await placed(page);
    await drag(page, await onTitle(page), -3000, -3000);
    const p = await box(page, PANEL);
    expect(p.x).toBeGreaterThanOrEqual(-0.5);
    expect(p.y).toBeGreaterThanOrEqual(-0.5);
});

test('with draggable="true" written on the host, the header still moves it, not a native drag', async ({ page }) => {
    await open(page);
    await placed(page);
    await page.locator(DLG).evaluate((el) => el.setAttribute('draggable', 'true'));
    const before = await box(page, PANEL);
    await drag(page, await onTitle(page), 100, 0);
    const after = await box(page, PANEL);
    expect(Math.abs(after.x - before.x - 100)).toBeLessThanOrEqual(1);
});

test('a modal dialog dragged by its header stays open: the release is not a press on the backdrop', async ({ page }) => {
    await open(page);
    await page.locator(DLG).evaluate(async (el) => {
        const d = el as HTMLElement & { open: boolean; modal: boolean };
        d.open = false;
        await new Promise((r) => setTimeout(r, 50));
        d.modal = true;
        d.open = true;
    });
    await placed(page);
    const before = await box(page, PANEL);
    await drag(page, await onTitle(page), 100, 0);
    expect(await page.locator(DLG).evaluate((el) => (el as HTMLElement & { open: boolean }).open), 'the drag closed it').toBe(true);
    const after = await box(page, PANEL);
    expect(Math.abs(after.x - before.x - 100)).toBeLessThanOrEqual(1);
});

test('a press that starts in a modal dialog and is released on its backdrop does not close it', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await goToScenario(page, 'dialog-open', 'neutral', { page: scenarioPage['dialog-open'] });
    await page.locator(PANEL).waitFor();
    await settled(page);
    const p = await box(page, `${DLG} p`);
    // From the body's text to the backdrop beside the panel, as selecting a line overshoots.
    await drag(page, { x: p.x + 4, y: p.y + p.height / 2 }, -p.x + 10, 0);
    expect(await page.locator(DLG).evaluate((el) => (el as HTMLElement & { open: boolean }).open), 'the release on the backdrop closed it').toBe(true);
    // The control: a press and a release both on the backdrop still close it.
    await page.mouse.click(10, 10);
    await settle(page);
    expect(await page.locator(DLG).evaluate((el) => (el as HTMLElement & { open: boolean }).open)).toBe(false);
});

test('the control: under 768 px it sits full width at the bottom, and the header does not move it', async ({ page }) => {
    await open(page, 390);
    const before = await box(page, PANEL);
    expect(before.width, 'not full width').toBeCloseTo(390, 0);
    expect(before.y + before.height, 'not at the bottom').toBeCloseTo(800, 0);
    await drag(page, await onTitle(page), 0, -200);
    const after = await box(page, PANEL);
    expect(after.y).toBeCloseTo(before.y, 0);
    expect(await page.locator(`${PANEL}[data-pdx-transform-item]`).count()).toBe(0);
});
