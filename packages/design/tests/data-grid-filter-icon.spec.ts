import { test, expect, type Page } from '@playwright/test';

// The data-grid's header funnel takes room only while a filter is on (#1607).
//
// Shown for a moment — on hover, on focus inside the header — it lies over the cell, so nothing in
// the header moves when it appears and a 100px column never truncates its header ("Code" → "C…").
// While the column is filtered it stays shown, and then it takes its room like the caret does.
//
// Two of those states cannot be driven from a manifest scenario: a `hover` state rule hovers the
// element it measures, and an invisible funnel is a poor target; `.active` is set by the filter
// popover (`gc.popoverFilters`, grid-filter-popover.ts:21), which a scenario's setup cannot reach.
// Static markup here measures the CSS itself, in the header's own flex context. The resting state and
// the focus state are also measured on the real component, in data-grid.manifest.ts
// (`data-grid-narrow-column`), and the hover across themes in data-grid-header-hover.spec.ts.

const HARNESS = '/demo/test-harness.html';

/** A sortable header cell as grid-header.ts builds it: the sort button, then the funnel. */
async function mount(page: Page, iconClass = 'pdx-dg-filter-icon'): Promise<void> {
    await page.goto(HARNESS);
    await page.evaluate((cls) => {
        const host = document.createElement('div');
        host.id = 'dg-host';
        host.innerHTML = `
            <div class="pdx-dg-header" role="row" style="width: 200px">
                <div class="pdx-dg-th pdx-dg-th-sortable" role="columnheader" data-field="code" style="width: 100px">
                    <button class="pdx-dg-sort-btn" type="button">
                        <span class="pdx-dg-th-label">Code</span>
                        <span class="pdx-dg-sort">
                            <span class="pdx-dg-sort-caret pdx-dg-sort-caret-up"></span>
                            <span class="pdx-dg-sort-caret pdx-dg-sort-caret-down"></span>
                        </span>
                    </button>
                    <button class="${cls}" type="button" aria-label="Filter Code">
                        <svg width="14" height="14" viewBox="0 0 24 24"></svg>
                    </button>
                </div>
            </div>`;
        document.body.prepend(host);
    }, iconClass);
}

const FUNNEL = '#dg-host .pdx-dg-filter-icon';
const sortWidth = (page: Page) =>
    page.locator('#dg-host .pdx-dg-sort-btn').evaluate((el) => el.getBoundingClientRect().width);
const opacity = (page: Page) =>
    page.locator(FUNNEL).evaluate((el) => parseFloat(getComputedStyle(el).opacity));

test('at rest the funnel is invisible and out of the header\'s flow', async ({ page }) => {
    await mount(page);
    await expect(page.locator(FUNNEL)).toHaveCSS('opacity', '0');
    await expect(page.locator(FUNNEL)).toHaveCSS('position', 'absolute');
});

test('the label keeps the whole cell: nothing is truncated', async ({ page }) => {
    await mount(page);
    const cut = await page.locator('#dg-host .pdx-dg-th-label')
        .evaluate((el) => el.scrollWidth - el.clientWidth);
    expect(cut, 'the header label is cut in a 100px column').toBeLessThanOrEqual(0.5);
});

test('hovering the header shows the funnel and takes no room from the sort button', async ({ page }) => {
    await mount(page);
    const before = await sortWidth(page);
    await page.locator('#dg-host .pdx-dg-th').hover();
    // The opacity is transitioned (0.15s): poll rather than catch it mid-fade.
    await expect.poll(() => opacity(page)).toBeGreaterThanOrEqual(0.6);
    expect(await sortWidth(page), 'the sort button shrank under the pointer').toBeCloseTo(before, 1);
});

test('a filtered column shows its funnel with nothing hovered, and gives it its room', async ({ page }) => {
    await mount(page);
    const unfiltered = await sortWidth(page);
    await mount(page, 'pdx-dg-filter-icon active');
    await expect(page.locator(FUNNEL)).toHaveCSS('opacity', '1');
    // In the flow, positioned only to anchor its 24px tap square (adaptive.css, #1919).
    await expect(page.locator(FUNNEL)).toHaveCSS('position', 'relative');
    expect(unfiltered - await sortWidth(page), 'the funnel of a filtered column takes its 18px and the gap')
        .toBeGreaterThanOrEqual(18);
});
