// pdx-date-picker draws a time picker only in a mode with a time, and loads it only then. Alone in
// its file, so that nothing else has defined the time picker.

import { it, expect, vi } from 'vitest';
import { tick } from './helpers';
import { settlePrefetches } from '../../src/shared/lazy-tags';
import '../../src/date-picker/pdx-date-picker.pdx';

async function mount(attrs: Record<string, string> = {}): Promise<HTMLElement> {
    const el = document.createElement('pdx-date-picker');
    for (const [name, value] of Object.entries(attrs)) el.setAttribute(name, value);
    document.body.appendChild(el);
    await tick(40);
    return el;
}

it('a picker of dates does not load the time picker', async () => {
    const el = await mount();
    await settlePrefetches();
    expect(el.querySelector('pdx-calendar')).not.toBeNull();
    expect(el.querySelector('pdx-time-picker')).toBeNull();
    expect(customElements.get('pdx-time-picker')).toBeUndefined();
    el.remove();
});

it('a picker with a time draws the time picker and loads it as its panel is built', async () => {
    const el = await mount({ mode: 'datetime' });
    const time = el.querySelector('pdx-time-picker');
    expect(time).not.toBeNull();
    await vi.waitFor(() => expect(customElements.get('pdx-time-picker')).toBeDefined(), { timeout: 30_000 });
    // The element made before its definition arrived is the time picker now, with what it was given.
    await vi.waitFor(() => expect(time!.querySelector('input, [role="spinbutton"], button')).not.toBeNull());
    expect(time!.getAttribute('inline')).toBe('');
    el.remove();
}, 60_000);
