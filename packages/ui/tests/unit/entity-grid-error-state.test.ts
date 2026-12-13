// pdx-entity-grid tells a failed load from no rows (#1916).
//
// It has no source: the app loads the rows and gives them as `data`. When that load fails the app
// sets `loadError`, and the grid shows the shared error state in the grid's place: a `role="alert"`
// with a message and a Retry button that emits `pdx-retry`, for the app to load again. When the app
// clears `loadError`, the grid comes back.

import { describe, it, expect, beforeEach, vi } from 'vitest';
import { cleanup, tick } from './helpers';
import '../../src/entity-grid/pdx-entity-grid.pdx';

type Grid = HTMLElement & Record<string, unknown>;

const COLUMNS = [{ field: 'name', header: 'Name' }];

async function mount(props: Record<string, unknown>, give?: (el: Grid) => void): Promise<Grid> {
    const el = document.createElement('pdx-entity-grid') as Grid;
    Object.assign(el, { columns: COLUMNS, data: [], ...props });
    give?.(el);
    document.body.appendChild(el);
    await tick(100);
    // The alert is a chunk loaded on the first error: wait for it to be built, not for a fixed time.
    if (props.loadError) await vi.waitFor(() => { if (!errorPart(el)?.hasChildNodes()) throw new Error('the alert is not built yet'); });
    return el;
}

// The entity grid's own alert, not the inner data grid's (which has an error part of its own, for a source).
const errorPart = (el: Element) => el.querySelector<HTMLElement>('.pdx-entity-grid > [data-part="error"]');
const hidden = (part: HTMLElement | null) => part === null || part.style.display === 'none';
const grid = (el: Element) => el.querySelector<HTMLElement>('pdx-data-grid');

describe('pdx-entity-grid error state', () => {
    beforeEach(cleanup);

    it('a load error shows an alert with Retry in the grid\'s place', async () => {
        const el = await mount({ loadError: new Error('503 Service Unavailable') });

        const error = errorPart(el);
        expect(error, 'no error part with a load error').not.toBeNull();
        expect(hidden(error), 'the error part is hidden').toBe(false);
        expect(error!.getAttribute('role')).toBe('alert');
        expect(error!.textContent).toContain('The data could not be loaded.');
        expect(error!.querySelector('button')?.textContent?.trim()).toBe('Retry');
        expect(hidden(grid(el)), 'the grid, with its empty state, shows beside the error').toBe(true);
        // The host's `error` state is measured in Chromium by the entity-grid-error certification
        // scenario: happy-dom has no ElementInternals to carry it.
    });

    it('Retry emits pdx-retry, and clearing the error brings the grid back', async () => {
        const el = await mount({ loadError: new Error('503 Service Unavailable') });
        let retried = 0;
        el.addEventListener('pdx-retry', () => { retried++; });

        errorPart(el)!.querySelector('button')!.click();
        expect(retried, 'Retry did not emit pdx-retry').toBe(1);

        el.data = [{ id: 1, name: 'Alice' }];
        el.loadError = null;
        await tick(100);
        expect(hidden(errorPart(el)), 'the alert stays once the error is cleared').toBe(true);
        expect(hidden(grid(el)), 'the grid did not come back').toBe(false);
    });

    it('a new error after a retry keeps the alert and the focus on Retry', async () => {
        const el = await mount({ loadError: new Error('503 Service Unavailable') });
        const retry = errorPart(el)!.querySelector('button')!;
        retry.focus();

        el.loadError = new Error('504 Gateway Timeout');
        await tick(100);

        expect(errorPart(el)!.querySelector('button'), 'the Retry button was drawn again').toBe(retry);
        expect(document.activeElement, 'the focus left Retry').toBe(retry);
    });

    it('clearing the error moves the focus from Retry into the grid', async () => {
        const el = await mount({ loadError: new Error('503 Service Unavailable') });
        const retry = errorPart(el)!.querySelector('button')!;
        retry.focus();

        el.data = [{ id: 1, name: 'Alice' }];
        el.loadError = null;
        await tick(100);

        expect(grid(el)!.contains(document.activeElement), `the focus is on ${document.activeElement?.tagName}, not in the grid`).toBe(true);
    });

    it('an error snippet draws the alert with the error and a retry that emits pdx-retry', async () => {
        let given: Error | null = null;
        const el = await mount({ loadError: new Error('503 Service Unavailable') }, (g) => {
            g.error = (err: Error, retry: () => void) => {
                given = err;
                const b = document.createElement('button');
                b.className = 'mine';
                b.textContent = `Failed: ${err.message}`;
                b.addEventListener('click', retry);
                return b;
            };
        });
        let retried = 0;
        el.addEventListener('pdx-retry', () => { retried++; });

        expect(errorPart(el)?.querySelector('.mine')?.textContent).toBe('Failed: 503 Service Unavailable');
        expect(given).toBeInstanceOf(Error);
        expect(errorPart(el)?.querySelector('.pdx-data-error-retry'), 'the default Retry is drawn beside the snippet').toBeNull();
        errorPart(el)!.querySelector<HTMLButtonElement>('.mine')!.click();
        expect(retried).toBe(1);
    });

    it('control: without a load error the grid shows and no alert is built', async () => {
        const el = await mount({ data: [{ id: 1, name: 'Alice' }] });
        expect(hidden(grid(el))).toBe(false);
        expect(errorPart(el)).toBeNull();
    });
});
