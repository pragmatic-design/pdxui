// pdx-kanban tells a failed load from an empty board (#1916).
//
// It has no source: the app loads the cards and gives them as `items`. When that load fails the app
// sets `loadError`, and the board shows the shared error state in the board's place: a `role="alert"`
// with a message and a Retry button that emits `pdx-retry`. The columns, with their counts at 0 and
// their "no cards" lines, would otherwise say the board is empty. When the app clears `loadError`, the
// board comes back.

import { describe, it, expect, beforeEach, vi } from 'vitest';
import { cleanup, tick } from './helpers';
import '../../src/kanban/pdx-kanban.pdx';

type Board = HTMLElement & Record<string, unknown>;

const COLUMNS = [{ key: 'todo', label: 'To do' }, { key: 'done', label: 'Done' }];
const CARDS = [{ id: 1, title: 'Write the brief', status: 'todo' }];

async function mount(props: Record<string, unknown>, give?: (el: Board) => void): Promise<Board> {
    const el = document.createElement('pdx-kanban') as Board;
    Object.assign(el, { columns: COLUMNS, items: [], ...props });
    give?.(el);
    document.body.appendChild(el);
    await tick(100);
    // The alert is a chunk loaded on the first error: wait for it to be built, not for a fixed time.
    if (props.loadError) await vi.waitFor(() => { if (!errorPart(el)?.hasChildNodes()) throw new Error('the alert is not built yet'); });
    return el;
}

const errorPart = (el: Element) => el.querySelector<HTMLElement>('[data-part="error"]');
const hidden = (part: HTMLElement | null) => part === null || part.style.display === 'none';
const board = (el: Element) => el.querySelector<HTMLElement>('[data-part="root"]');

describe('pdx-kanban error state', () => {
    beforeEach(cleanup);

    it('a load error shows an alert with Retry in the board\'s place', async () => {
        const el = await mount({ loadError: new Error('503 Service Unavailable') });

        const error = errorPart(el);
        expect(error, 'no error part with a load error').not.toBeNull();
        expect(hidden(error), 'the error part is hidden').toBe(false);
        expect(error!.getAttribute('role')).toBe('alert');
        expect(error!.textContent).toContain('The data could not be loaded.');
        expect(error!.querySelector('button')?.textContent?.trim()).toBe('Retry');
        expect(hidden(board(el)), 'the board, with its empty columns, shows beside the error').toBe(true);
        // The host's `error` state is measured in Chromium by the kanban-error certification scenario:
        // happy-dom has no ElementInternals to carry it.
    });

    it('Retry emits pdx-retry, and clearing the error brings the board back', async () => {
        const el = await mount({ loadError: new Error('503 Service Unavailable') });
        let retried = 0;
        el.addEventListener('pdx-retry', () => { retried++; });

        errorPart(el)!.querySelector('button')!.click();
        expect(retried, 'Retry did not emit pdx-retry').toBe(1);

        el.items = CARDS;
        el.loadError = null;
        await tick(100);
        expect(hidden(errorPart(el)), 'the alert stays once the error is cleared').toBe(true);
        expect(hidden(board(el)), 'the board did not come back').toBe(false);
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

    it('clearing the error moves the focus from Retry to the board\'s card', async () => {
        const el = await mount({ loadError: new Error('503 Service Unavailable') });
        const retry = errorPart(el)!.querySelector('button')!;
        retry.focus();

        el.items = CARDS;
        el.loadError = null;
        await tick(100);

        expect(board(el)!.contains(document.activeElement), `the focus is on ${document.activeElement?.tagName}, not on the board`).toBe(true);
    });

    it('an error snippet draws the alert with the error and a retry that emits pdx-retry', async () => {
        let given: Error | null = null;
        const el = await mount({ loadError: new Error('503 Service Unavailable') }, (b) => {
            b.error = (err: Error, retry: () => void) => {
                given = err;
                const button = document.createElement('button');
                button.className = 'mine';
                button.textContent = `Failed: ${err.message}`;
                button.addEventListener('click', retry);
                return button;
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

    it('control: without a load error the board shows and no alert is built', async () => {
        const el = await mount({ items: CARDS });
        expect(hidden(board(el))).toBe(false);
        expect(errorPart(el)).toBeNull();
    });
});
