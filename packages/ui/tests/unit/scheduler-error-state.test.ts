// pdx-scheduler tells a failed load from an empty calendar (#1916).
//
// It has no source: the app loads the events and gives them as `events`. When that load fails the app
// sets `loadError`, and the scheduler shows the shared error state in the calendar's place: a
// `role="alert"` with a message and a Retry button that emits `pdx-retry`. The toolbar stays, so the
// period can still be moved; an empty calendar would say there is nothing on. When the app clears
// `loadError`, the calendar comes back.

import { describe, it, expect, beforeEach, vi } from 'vitest';
import { cleanup, tick } from './helpers';
import '../../src/scheduler/pdx-scheduler.pdx';

type Scheduler = HTMLElement & Record<string, unknown>;

async function mount(props: Record<string, unknown>, give?: (el: Scheduler) => void): Promise<Scheduler> {
    const el = document.createElement('pdx-scheduler') as Scheduler;
    Object.assign(el, { view: 'month', date: '2026-12-01', events: [], ...props });
    give?.(el);
    document.body.appendChild(el);
    await tick(100);
    // The alert is a chunk loaded on the first error: wait for it to be built, not for a fixed time.
    if (props.loadError) await vi.waitFor(() => { if (!errorPart(el)?.hasChildNodes()) throw new Error('the alert is not built yet'); });
    return el;
}

const errorPart = (el: Element) => el.querySelector<HTMLElement>('[data-part="error"]');
const hidden = (part: HTMLElement | null) => part === null || part.style.display === 'none';
const calendar = (el: Element) => el.querySelector<HTMLElement>('[data-part="grid"]');
const toolbar = (el: Element) => el.querySelector<HTMLElement>('[data-part="toolbar"]');

describe('pdx-scheduler error state', () => {
    beforeEach(cleanup);

    it('a load error shows an alert with Retry in the calendar\'s place, under the toolbar', async () => {
        const el = await mount({ loadError: new Error('503 Service Unavailable') });

        const error = errorPart(el);
        expect(error, 'no error part with a load error').not.toBeNull();
        expect(hidden(error), 'the error part is hidden').toBe(false);
        expect(error!.getAttribute('role')).toBe('alert');
        expect(error!.textContent).toContain('The data could not be loaded.');
        expect(error!.querySelector('button')?.textContent?.trim()).toBe('Retry');
        expect(calendar(el), 'the calendar shows beside the error').toBeNull();
        expect(toolbar(el), 'the toolbar went with the calendar').not.toBeNull();
        expect(toolbar(el)!.nextElementSibling, 'the alert is not under the toolbar').toBe(error);
        // The host's `error` state is measured in Chromium by the scheduler-error certification
        // scenario: happy-dom has no ElementInternals to carry it.
    });

    it('Retry emits pdx-retry, and clearing the error brings the calendar back', async () => {
        const el = await mount({ loadError: new Error('503 Service Unavailable') });
        let retried = 0;
        el.addEventListener('pdx-retry', () => { retried++; });

        errorPart(el)!.querySelector('button')!.click();
        expect(retried, 'Retry did not emit pdx-retry').toBe(1);

        el.loadError = null;
        await tick(100);
        expect(hidden(errorPart(el)), 'the alert stays once the error is cleared').toBe(true);
        expect(calendar(el), 'the calendar did not come back').not.toBeNull();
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

    it('clearing the error moves the focus from Retry into the calendar', async () => {
        const el = await mount({ loadError: new Error('503 Service Unavailable') });
        const retry = errorPart(el)!.querySelector('button')!;
        retry.focus();

        el.loadError = null;
        await tick(100);

        expect(calendar(el)?.contains(document.activeElement), `the focus is on ${document.activeElement?.tagName}, not in the calendar`).toBe(true);
    });

    it('an error snippet draws the alert with the error and a retry that emits pdx-retry', async () => {
        let given: Error | null = null;
        const el = await mount({ loadError: new Error('503 Service Unavailable') }, (s) => {
            s.error = (err: Error, retry: () => void) => {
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

    it('control: without a load error the calendar shows and no alert is built', async () => {
        const el = await mount({});
        expect(calendar(el)).not.toBeNull();
        expect(errorPart(el)).toBeNull();
    });
});
