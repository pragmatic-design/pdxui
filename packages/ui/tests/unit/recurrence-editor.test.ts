// pdx-recurrence-editor (#1681): pdx-scheduler's repetition fields as a field of their own. Its value is
// an RRULE: read into the fields, written from them on each edit with value-change, never rewritten when
// nothing was edited; the summary says it in words; `start` anchors what a rule leaves to it.
import { describe, it, expect, beforeEach } from 'vitest';
import { cleanup, tick } from './helpers';

import '../../src/recurrence-editor/pdx-recurrence-editor.pdx';

type Editor = HTMLElement & Record<string, any>;

async function mount(attrs: Record<string, string>): Promise<{ el: Editor; changes: string[] }> {
    const el = document.createElement('pdx-recurrence-editor') as Editor;
    el.setAttribute('locale', 'en-US');
    for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
    const changes: string[] = [];
    el.addEventListener('value-change', (e) => changes.push((e as CustomEvent).detail.value));
    document.body.appendChild(el);
    await tick(30);
    return { el, changes };
}

const summary = (el: Element) => (el.querySelector('[data-part="summary"]') as HTMLElement).textContent?.trim();

describe('pdx-recurrence-editor (#1681)', () => {
    beforeEach(cleanup);

    it('reads its value and says it, and writes nothing while nothing is edited', async () => {
        const { el, changes } = await mount({ value: 'RRULE:FREQ=WEEKLY;BYDAY=WE,MO;INTERVAL=2;UNTIL=20270331' });
        expect(summary(el)).toBe('Every 2 weeks on Monday and Wednesday, until March 31, 2027');
        expect(el.value).toBe('RRULE:FREQ=WEEKLY;BYDAY=WE,MO;INTERVAL=2;UNTIL=20270331');
        expect(changes).toEqual([]);
        // The weekday toggles show the rule's days.
        const pressed = [...el.querySelectorAll('pdx-toggle')].filter((t) => (t as Editor).pressed).map((t) => (t as Editor).value);
        expect(pressed.sort()).toEqual(['MO', 'WE']);
    });

    it('an edit writes the rule its fields make, with value-change', async () => {
        const { el, changes } = await mount({ value: 'FREQ=DAILY' });
        const group = el.querySelector('pdx-toggle-group');
        expect(group, 'no weekdays on a daily rule').toBeNull();
        const select = el.querySelector('pdx-select') as Editor;
        select.value = 'WEEKLY';
        select.dispatchEvent(new CustomEvent('value-change', { detail: { value: 'WEEKLY' } }));
        await tick(30);
        expect(el.value).toBe('FREQ=WEEKLY');
        expect(changes).toEqual(['FREQ=WEEKLY']);
        expect(summary(el)).toBe('Every week');
    });

    it('a value set from outside is read into the fields', async () => {
        const { el, changes } = await mount({ value: '' });
        expect(summary(el)).toBe('Does not repeat');
        el.value = 'FREQ=MONTHLY;BYDAY=-1FR;COUNT=6';
        await tick(30);
        expect(summary(el)).toBe('Every month on the last Friday, 6 times');
        expect(changes, 'a value set from outside is not echoed').toEqual([]);
    });

    it('a monthly rule left to the start says the start\'s day, and follows it', async () => {
        const { el } = await mount({ value: 'FREQ=MONTHLY', start: '2026-03-17' });
        expect(summary(el)).toBe('Every month on day 17');
        el.start = '2026-04-09';
        await tick(30);
        expect(summary(el)).toBe('Every month on day 9');
        expect(el.value, 'the rule itself is unchanged').toBe('FREQ=MONTHLY');
    });

    it('a rule the fields cannot say is shown as custom and kept as it was', async () => {
        const { el, changes } = await mount({ value: 'FREQ=YEARLY;BYMONTH=6,7' });
        expect(summary(el)).toBe('Custom rule');
        expect(el.value).toBe('FREQ=YEARLY;BYMONTH=6,7');
        expect(changes).toEqual([]);
    });
});
