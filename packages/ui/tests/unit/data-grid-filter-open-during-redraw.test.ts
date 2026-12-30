// A click on a column's funnel while the grid draws its header again.
//
// The filter panel is a chunk the grid loads on the click. A header is drawn again when rows arrive or
// columns change, and that replaces the funnel: the click was sent to a button that is no longer in
// the page by the time the panel has loaded. The panel must still open, on the funnel in its place.
// Here the load is held until the header has been replaced, so the order is the same on every run.

import { describe, it, expect, vi } from 'vitest';

const held = vi.hoisted(() => {
    let release!: () => void;
    const gate = new Promise<void>((resolve) => { release = resolve; });
    return { gate, release };
});

vi.mock('../../src/data-grid/grid-filter-popover', async (original) => {
    await held.gate;
    return original();
});

import '../../src/data-grid/pdx-data-grid.pdx';

const funnelOf = (grid: Element) => grid.querySelector<HTMLButtonElement>('[data-field="name"] .pdx-dg-filter-icon');
const popover = () => document.querySelector<HTMLElement>('.pdx-dg-filter-popover');

describe("a click on a column's funnel while the header is drawn again", () => {
    it('opens the filter on the funnel that took its place', async () => {
        const grid = document.createElement('pdx-data-grid') as HTMLElement & Record<string, unknown>;
        grid.columns = [{ field: 'name', header: 'Name' }];
        grid.data = [{ id: 1, name: 'Ada' }];
        document.body.appendChild(grid);
        await vi.waitFor(() => expect(funnelOf(grid)).toBeTruthy());
        const clicked = funnelOf(grid)!;
        clicked.focus();
        clicked.click();

        // The rows are sorted: the grid draws its header again, with a new funnel for «Name».
        (grid.querySelector('[data-field="name"]') as HTMLElement).click();
        await vi.waitFor(() => {
            expect(funnelOf(grid)).toBeTruthy();
            expect(funnelOf(grid)).not.toBe(clicked);
        });
        expect(clicked.isConnected).toBe(false);

        held.release();
        await vi.waitFor(() => expect(popover()).toBeTruthy(), { timeout: 3000 });
        expect(popover()!.getAttribute('aria-label')).toBe('Name');
        expect(popover()!.contains(document.activeElement)).toBe(true);
    }, 15_000);
});
