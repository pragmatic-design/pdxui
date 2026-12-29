import { test, expect, type Page } from '@playwright/test';

// A filterable header reserves the same space for the funnel at rest, on hover
// and after Apply, and leaves a short label its room in a 100px column.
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
                        <span class="pdx-dg-sort" aria-hidden="true"></span>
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

test('at rest the funnel is invisible but reserves a slot beside the label', async ({ page }) => {
    await mount(page);
    await expect(page.locator(FUNNEL)).toHaveCSS('opacity', '0');
    const label = await page.locator('#dg-host .pdx-dg-th-label').boundingBox();
    const funnel = await page.locator(FUNNEL).boundingBox();
    expect(label!.x + label!.width).toBeLessThanOrEqual(funnel!.x);
});

// The room, not the text: how wide Code is depends on the font the machine resolves (36px in
// Segoe UI, 38px in Inter at the header's size), and a label that does not fit is the component's
// to handle, which widens the column to its header (data-grid-narrow-column measures that on the
// real grid, in every theme). What the CSS owns is what the controls take: the padding, the caret
// and the funnel's slot leave the label 36 of 100px.
test('a 100px column leaves the label 36px beside its controls', async ({ page }) => {
    await mount(page);
    const room = await page.locator('#dg-host .pdx-dg-th-label').evaluate((el) => el.clientWidth);
    expect(room, 'the room the header leaves its label in a 100px column').toBeGreaterThanOrEqual(36);
});

test('hovering the header shows the funnel and takes no room from the sort button', async ({ page }) => {
    await mount(page);
    const before = await sortWidth(page);
    await page.locator('#dg-host .pdx-dg-th').hover();
    // The opacity is transitioned (0.15s): poll rather than catch it mid-fade.
    await expect.poll(() => opacity(page)).toBeGreaterThanOrEqual(0.6);
    expect(await sortWidth(page), 'the sort button shrank under the pointer').toBeCloseTo(before, 1);
});

test('filtering shows the funnel at rest without changing the reserved space', async ({ page }) => {
    await mount(page);
    const unfiltered = await sortWidth(page);
    await mount(page, 'pdx-dg-filter-icon active');
    await expect(page.locator(FUNNEL)).toHaveCSS('opacity', '1');
    const label = await page.locator('#dg-host .pdx-dg-th-label').boundingBox();
    const funnel = await page.locator(FUNNEL).boundingBox();
    expect(label!.x + label!.width).toBeLessThanOrEqual(funnel!.x);
    expect(await sortWidth(page), 'applying the filter keeps the sort and label still').toBeCloseTo(unfiltered, 1);
});
