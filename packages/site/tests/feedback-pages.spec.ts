/**
 * The Feedback pages show what they say (#1532). The toast "Types" buttons are each the colour of the
 * toast they fire: "Success" was a primary button and "Info" a secondary one, red like the danger.
 * And each overlay page's first demo, opened with a real click, takes the focus into the overlay and,
 * where Escape closes it, gives it back to the trigger.
 */
import { test, expect, hydrated, type Page } from './fixture';

async function gallery(page: Page, tag: string): Promise<void> {
    await page.goto(`/components/${tag}`, { waitUntil: 'domcontentloaded' });
    await page.locator('.cmp-gallery section').first().waitFor();
    await hydrated(page);
}

/** The button variant that wears a toast type's colour: an error is the danger variant. */
const VARIANT_OF: Record<string, string> = { success: 'success', error: 'danger', warning: 'warning', info: 'info' };

/**
 * The overlay pages, and whether Escape closes the overlay of their first demo. An alert dialog does
 * not close on Escape unless `close-on-escape`, by design: its first demo is the default.
 */
const OVERLAYS: Array<{ tag: string; escapeCloses: boolean }> = [
    { tag: 'pdx-dialog', escapeCloses: true },
    { tag: 'pdx-alert-dialog', escapeCloses: false },
    { tag: 'pdx-drawer', escapeCloses: true },
    { tag: 'pdx-bottom-sheet', escapeCloses: true },
    { tag: 'pdx-popover', escapeCloses: true },
    { tag: 'pdx-overlay-stack', escapeCloses: true },
    { tag: 'pdx-overlay-outlet', escapeCloses: true },
];

/** Whether the focused element is inside an open overlay: a modal or popover surface that is shown. */
const focusInOverlay = (page: Page) => page.evaluate(() => {
    let el: Element | null = document.activeElement;
    // Into open shadow roots, should a component use one.
    while (el?.shadowRoot?.activeElement) el = el.shadowRoot.activeElement;
    const surface = el?.closest('[role="dialog"], [role="alertdialog"], dialog, [popover]');
    if (!surface) return false;
    const box = surface.getBoundingClientRect();
    return box.width > 0 && box.height > 0;
});

for (const { tag, escapeCloses } of OVERLAYS) {
    test(`${tag}: the first demo's trigger, clicked, takes the focus into the overlay${escapeCloses ? ', and Escape gives it back' : ''}`, async ({ page }) => {
        await gallery(page, tag);
        // The first demo: the first section with a trigger (the overlay outlet opens with a "Why", text only).
        const trigger = page.locator('.cmp-gallery section').locator('button:visible, pdx-button:visible').first();
        // Control: before the click no overlay holds the focus, so the check below can fail.
        expect(await focusInOverlay(page)).toBe(false);
        await trigger.click();
        await expect.poll(() => focusInOverlay(page), 'the focus is not in an open overlay').toBe(true);
        if (!escapeCloses) return;
        await page.keyboard.press('Escape');
        await expect.poll(() => trigger.evaluate((t) => t === document.activeElement || t.contains(document.activeElement)),
            'Escape did not give the focus back to the trigger').toBe(true);
    });
}

// #1534: the breadcrumb's Slot Template snippet added its own arrow, and the default separator stayed:
// "Home → / Docs → / API Reference". One separator between two crumbs, in every section.
test('breadcrumb: between two crumbs one separator, in every section', async ({ page }) => {
    await gallery(page, 'pdx-breadcrumb');
    const trails = page.locator('.cmp-gallery pdx-breadcrumb');
    expect(await trails.count()).toBeGreaterThan(1);
    const doubled = await trails.evaluateAll((bs) => bs.flatMap((b, i) => {
        const items = [...b.querySelectorAll('[data-part="item"]')];
        // A crumb's own text that ends in an arrow or a slash is a second separator.
        return items.filter((it) => /[→›>/\\]\s*$/.test((it.textContent ?? '').replace(/\s+$/, '')
            .replace(((it.querySelector('[data-part="separator"]')?.textContent) ?? '\u0000'), '')))
            .map((it) => `trail ${i}: "${it.textContent?.trim()}"`);
    }));
    expect(doubled).toEqual([]);
});

test('toast: each "Types" button is the variant of the toast it fires', async ({ page }) => {
    await gallery(page, 'pdx-toast');
    const section = page.locator('.cmp-gallery section', { has: page.locator('h2', { hasText: /^Types$/ }) });
    const buttons = section.locator('pdx-button');
    await expect(buttons).toHaveCount(4);
    for (let i = 0; i < 4; i++) {
        const button = buttons.nth(i);
        await button.click();
        const toast = page.locator('[data-part="toast"]').last();
        await expect(toast).toBeVisible();
        const type = await toast.evaluate((t) => [...t.classList].find((c) => /^pdx-toast-(success|error|warning|info)$/.test(c))?.slice('pdx-toast-'.length));
        expect(type, 'the toast has no type class').toBeTruthy();
        await expect(button, `the button that fires a ${type} toast`).toHaveAttribute('variant', VARIANT_OF[type!]);
    }
});
