// `<pdx-masked-input>` presets.
//
// phone-intl must not assume a two-digit country code — 15551234567 is not "+15 (551) 234-567";
// the time preset opens a numeric keyboard; and the date preset does not take "13/45/2024" as a
// complete, valid value.
import { describe, it, expect, beforeEach, vi } from 'vitest';import { cleanup, tick } from './helpers';

import '../../src/masked-input/pdx-masked-input.pdx';

type Masked = HTMLElement & { value: string; getFormatted(): string; isValid(): boolean };

async function mountMask(mask: string): Promise<{ el: Masked; input: HTMLInputElement; changes: unknown[] }> {
    document.body.innerHTML = `<pdx-masked-input mask="${mask}" aria-label="Field"></pdx-masked-input>`;
    await tick(20);
    const el = document.body.firstElementChild as Masked;
    const input = el.querySelector('input') as HTMLInputElement;
    // Its model's event (#479): the unmasked value, on each write.
    const changes: unknown[] = [];
    el.addEventListener('value-change', (e) => changes.push((e as CustomEvent).detail.value));
    return { el, input, changes };
}

/** Type `text` and commit it, as a user does: input, then change on blur. */
async function type(input: HTMLInputElement, text: string): Promise<void> {
    input.value = text;
    input.dispatchEvent(new Event('input', { bubbles: true }));
    input.dispatchEvent(new Event('change', { bubbles: true }));
    await tick(20);
}

describe('pdx-masked-input phone-intl', () => {
    beforeEach(cleanup);

    it.each([
        ['15551234567', '+1 (555) 123-4567'],
        ['442071234567', '+44 (207) 123-4567'],
        ['390612345678', '+39 (061) 234-5678'],
        ['3531234567890', '+353 (123) 456-7890'],
        ['74951234567', '+7 (495) 123-4567'],
    ])('%s is formatted as %s: the country code is as long as its prefix says', async (digits, formatted) => {
        const { el, input, changes } = await mountMask('phone-intl');
        await type(input, digits);
        expect(input.value).toBe(formatted);
        expect(changes.at(-1)).toBe(digits);
        expect(el.getFormatted()).toBe(formatted);
        expect(el.value).toBe(digits);
    });

    it('a partial number shows only what was typed', async () => {
        const { input } = await mountMask('phone-intl');
        await type(input, '1555');
        expect(input.value).toBe('+1 (555');
        await type(input, '3');
        expect(input.value).toBe('+3');
    });
});

describe('pdx-masked-input keyboards', () => {
    beforeEach(cleanup);

    it.each(['time', 'date', 'phone', 'phone-intl', 'card', 'ssn', 'zip'])('%s opens a numeric keyboard', async (mask) => {
        const { input } = await mountMask(mask);
        expect(input.getAttribute('inputmode')).toBe('numeric');
    });

    it('a mask with letter slots keeps a text keyboard', async () => {
        const { input } = await mountMask('AA-###-AA');
        expect(input.getAttribute('inputmode')).toBe('text');
    });
});

describe('pdx-masked-input date and time ranges', () => {
    beforeEach(cleanup);

    // `date-us` keeps the unmasked digits as its value; `date` gives ISO, below (#1512).
    it.each([
        ['date-us', '13452024', '13/45/2024'],
        ['date-us', '02302024', '02/30/2024'],
        ['date-us', '02292023', '02/29/2023'],
        ['time', '2460', '24:60'],
        ['time', '1275', '12:75'],
    ])('%s %s is out of range: aria-invalid and isValid() false, the digits untouched', async (mask, digits, formatted) => {
        const { el, input, changes } = await mountMask(mask);
        await type(input, digits);
        expect(input.value).toBe(formatted);
        expect(input.getAttribute('aria-invalid')).toBe('true');
        expect(changes.at(-1)).toBe(digits);
        expect(el.getFormatted()).toBe(formatted);
        expect(el.isValid()).toBe(false);
    });

    it.each([
        ['date-us', '12252024', '12/25/2024'],
        ['date-us', '02292024', '02/29/2024'],
        ['time', '2359', '23:59'],
        ['time', '0000', '00:00'],
    ])('%s %s is valid', async (mask, digits, formatted) => {
        const { el, input, changes } = await mountMask(mask);
        await type(input, digits);
        expect(input.value).toBe(formatted);
        expect(input.hasAttribute('aria-invalid')).toBe(false);
        expect(changes.at(-1)).toBe(digits);
        expect(el.getFormatted()).toBe(formatted);
        expect(el.isValid()).toBe(true);
    });

    // happy-dom's locale is en-US: `date` reads month first here, as `date-us` does.
    it('date: a valid date is its ISO value, the display as typed', async () => {
        const { el, input, changes } = await mountMask('date');
        await type(input, '02292024');
        expect(input.value).toBe('02/29/2024');
        expect(changes.at(-1)).toBe('2024-02-29');
        expect(el.isValid()).toBe(true);
    });

    it('date: an out-of-range date is invalid and no value, as a native date input', async () => {
        const { el, input } = await mountMask('date');
        await type(input, '02302024');
        expect(input.value).toBe('02/30/2024');
        expect(input.getAttribute('aria-invalid')).toBe('true');
        expect(el.value).toBe('');
        expect(el.isValid()).toBe(false);
    });

    it('an incomplete date is not judged', async () => {
        const { el, input } = await mountMask('date');
        await type(input, '13');
        expect(input.hasAttribute('aria-invalid')).toBe(false);
        expect(el.isValid()).toBe(true);
    });
});

// A pending rAF must not put an old value back.
//
// `onInput` schedules `requestAnimationFrame(() => input.value = masked)` with the value captured
// at that moment. Written unconditionally, it undoes anything that changes the field before the
// frame lands — a clear, a fast second keystroke, a programmatic write.
//
// In the site's `masked-input-presets.spec.ts` that shows as a `fill('')` after typing an impossible
// date leaving the field reading "13/45/2024" through five seconds of Playwright retries: the
// component, not the test racing itself.
describe('pdx-masked-input — a pending frame does not undo a later write', () => {
    beforeEach(cleanup);

    it('stays empty when cleared right after typing', async () => {
        const { input } = await mountMask('##/##/####');

        // Type, and do NOT let the frame run: this is the state a fast clear arrives in.
        input.value = '13452024';
        input.dispatchEvent(new Event('input', { bubbles: true }));

        // Clear, as `fill('')` and the exposed clear() both do.
        input.value = '';
        input.dispatchEvent(new Event('input', { bubbles: true }));

        await tick(40);   // both frames have run by now
        expect(input.value, 'a pending frame restored the value that was typed before the clear').toBe('');
    });

    it('keeps the last keystroke when two arrive in one frame', async () => {
        const { input } = await mountMask('##/##/####');

        input.value = '12';
        input.dispatchEvent(new Event('input', { bubbles: true }));
        input.value = '1225';
        input.dispatchEvent(new Event('input', { bubbles: true }));

        await tick(40);
        expect(input.value, 'the first frame overwrote the second keystroke').toBe('12/25');
    });

    // A keystroke the mask rejects leaves the formatted text as it was: the field must read it back in
    // the same event, not a frame later, or the rejected character shows until the frame lands.
    it('a rejected keystroke is gone from the field in the same event', async () => {
        const { el, input } = await mountMask('phone');
        await type(input, '5');
        expect(input.value).toBe('(5');

        input.value = '(5a';
        input.dispatchEvent(new Event('input', { bubbles: true }));
        expect(input.value, 'the letter stays in the field until the next frame').toBe('(5');
        expect(el.getFormatted()).toBe('(5');
        expect(el.value).toBe('5');
    });

    // With `::value` the formatted text is written back in the keystroke's own event (above), so the
    // frame that wrote it again a frame later did no work (#1287): a keystroke asks for none.
    it('a keystroke schedules no frame: the event has written the field already', async () => {
        const { input } = await mountMask('phone');
        // Spied over the keystroke's own events only: `tick` waits with a frame of its own.
        const frames = vi.spyOn(window, 'requestAnimationFrame');
        input.value = '5551234567';
        input.dispatchEvent(new Event('input', { bubbles: true }));
        input.dispatchEvent(new Event('change', { bubbles: true }));
        expect(frames, 'a keystroke asked for a frame to write the field again').not.toHaveBeenCalled();
        frames.mockRestore();
        expect(input.value).toBe('(555) 123-4567');
    });

    it('the exposed clear() survives a pending frame', async () => {
        const { el, input } = await mountMask('##/##/####');

        input.value = '13452024';
        input.dispatchEvent(new Event('input', { bubbles: true }));
        (el as unknown as { clear(): void }).clear();

        await tick(40);
        expect(input.value, 'clear() was undone by the frame the keystroke scheduled').toBe('');
        expect(el.value, 'the host kept the cleared value').toBe('');
    });
});
