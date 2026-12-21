// pdx-scheduler says which period it shows at start (#1996). `period-change` fired only when the period
// moved, so an app that loads its events by period had nothing to load the first one from: it had to
// work out the view's range itself, or load nothing until the first click.

import { describe, it, expect, beforeEach, vi } from 'vitest';
import { cleanup } from './helpers';
import '../../src/scheduler/pdx-scheduler.pdx';

type Scheduler = HTMLElement & Record<string, unknown>;
type Period = { view: string; start: string; end: string };

function create(props: Record<string, unknown>): Scheduler {
    const el = document.createElement('pdx-scheduler') as Scheduler;
    Object.assign(el, { events: [], ...props });
    return el;
}

describe('pdx-scheduler period-change at mount', () => {
    beforeEach(cleanup);

    it('a listener bound before the mount hears the first period, once', async () => {
        const el = create({ view: 'week', date: '2026-10-01', firstDay: 1 });
        const seen: Period[] = [];
        el.addEventListener('period-change', (e) => seen.push((e as CustomEvent<Period>).detail));
        document.body.appendChild(el);
        await vi.waitFor(() => { expect(seen).toHaveLength(1); });
        expect(seen[0]).toEqual({ view: 'week', start: '2026-09-28', end: '2026-10-05' });
        await new Promise((r) => setTimeout(r, 50));
        expect(seen).toHaveLength(1);
    });

    it('a listener added right after the element is appended hears it too', async () => {
        const el = create({ view: 'month', date: '2026-12-15' });
        document.body.appendChild(el);
        const seen: Period[] = [];
        el.addEventListener('period-change', (e) => seen.push((e as CustomEvent<Period>).detail));
        await vi.waitFor(() => { expect(seen).toHaveLength(1); });
        expect(seen[0].view).toBe('month');
    });
});
