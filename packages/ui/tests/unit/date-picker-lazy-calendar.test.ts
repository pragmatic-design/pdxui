// pdx-date-picker loads its calendar when its panel is opened, not with itself; an `inline` picker,
// which draws the calendar as content, asks for it as it is built. Alone in its file, so that nothing
// else has defined the calendar.

import { it, expect, vi } from 'vitest';
import { tick } from './helpers';
import '../../src/date-picker/pdx-date-picker.pdx';

type Picker = HTMLElement & { show(): void };

async function mount(attrs: Record<string, string> = {}): Promise<Picker> {
    const el = document.createElement('pdx-date-picker') as Picker;
    for (const [name, value] of Object.entries(attrs)) el.setAttribute(name, value);
    document.body.appendChild(el);
    await tick(40);
    return el;
}

it('a picker opened before its calendar has arrived draws it, and takes the focus in, once it has', async () => {
    // A connection that saves data is not prefetched on (lazy-tags.ts): the calendar is then asked for
    // by the opening alone, whatever the idle time before it.
    Object.defineProperty(navigator, 'connection', { value: { saveData: true }, configurable: true });
    const el = await mount({ value: '2026-09-11' });
    const calendar = el.querySelector('pdx-calendar');
    expect(calendar, 'the calendar element is made with the panel').not.toBeNull();
    expect(customElements.get('pdx-calendar')).toBeUndefined();
    el.show();
    await vi.waitFor(() => expect(customElements.get('pdx-calendar')).toBeDefined(), { timeout: 30_000 });
    // The element made before its definition arrived is the calendar now, on the month of the value.
    await vi.waitFor(() => expect(calendar!.querySelector('.pdx-cal-title')?.textContent).toMatch(/2026/));
    await vi.waitFor(() => expect(calendar!.contains(document.activeElement)).toBe(true));
    Reflect.deleteProperty(navigator, 'connection');
    el.remove();
}, 60_000);

it('an inline picker asks for its calendar as it is built', async () => {
    // The first test defined it: what is held here is that an inline picker draws it without a gesture.
    const el = await mount({ inline: '', value: '2026-09-11' });
    await vi.waitFor(() => expect(el.querySelector('pdx-calendar .pdx-cal-title')?.textContent).toMatch(/2026/));
    el.remove();
});
