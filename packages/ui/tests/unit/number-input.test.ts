// A value TYPED into pdx-number-input is its model (#479): each keystroke writes it and announces
// `value-change`, live, and the host's `value` follows, which pdx-inline-edit type="number" saves. The
// commit is the inner input's native `change`: the browser fires it after typing, on blur or Enter, and
// the component dispatches it itself after a value no typing produced — a step, an arrow key, the wheel —
// as a native number input does for its spin buttons.

import { describe, it, expect, beforeEach } from 'vitest';
import { required, defineFormats } from '@pdxui/core';
import '../../src/number-input/pdx-number-input.pdx';
import '../../src/inline-edit/full';

type NumberInput = HTMLElement & { value: number | null };

async function frames(n = 2): Promise<void> {
    for (let i = 0; i < n; i++) await new Promise(r => requestAnimationFrame(r));
}

/** Wait until `pick()` finds something, frame by frame. */
async function until<T>(pick: () => T | null | undefined, what: string): Promise<T> {
    for (let i = 0; i < 30; i++) {
        const found = pick();
        if (found) return found;
        await new Promise(r => requestAnimationFrame(r));
    }
    throw new Error(`never appeared: ${what}`);
}

async function mountNumber(attrs: Record<string, string> = {}): Promise<{ el: NumberInput; input: HTMLInputElement }> {
    const el = document.createElement('pdx-number-input') as NumberInput;
    for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
    document.body.appendChild(el);
    const input = await until(() => el.querySelector('input'), 'the inner input');
    // The field's handlers are its template's, bound at render (#1210): the inner input, found above,
    // already listens. The TypeScript version set them in onMount, as `onkeydown`, which was waited for.
    return { el, input };
}

function type(input: HTMLInputElement, text: string): void {
    input.value = text;
    input.dispatchEvent(new Event('input', { bubbles: true }));
}

function record(el: HTMLElement, name: string): unknown[] {
    const seen: unknown[] = [];
    el.addEventListener(name, (e) => seen.push((e as CustomEvent).detail?.value));
    return seen;
}

/** How many native `change` events reach the host: the commits. */
function commits(el: HTMLElement): () => number {
    let n = 0;
    el.addEventListener('change', (e) => { if (!(e instanceof CustomEvent)) n++; });
    return () => n;
}

beforeEach(() => { document.body.innerHTML = ''; });

describe('number input in the active numbering system', () => {
    it('reformats an unchanged amount on a locale switch without emitting a new value', async () => {
        const { el, input } = await mountNumber({ value: '1234.56', locale: 'it-IT', precision: '2' });
        await frames();
        const changes = record(el, 'value-change');
        expect(input.value).toBe(new Intl.NumberFormat('it-IT').format(1234.56));
        el.setAttribute('locale', 'ar-EG');
        await frames();
        expect(input.value).toBe('١٬٢٣٤٫٥٦');
        expect(el.value).toBe(1234.56);
        expect(changes).toEqual([]);
    });

    it('selects only the integer on focus for a localised zero', async () => {
        const { input } = await mountNumber({ value: '0', locale: 'ar-EG', precision: '2' });
        await frames();
        input.focus();
        await frames();
        expect(input.value.slice(input.selectionStart!, input.selectionEnd!)).toBe('٠');
    });

    it('can replace an existing decimal, while rejecting a second one', async () => {
        const { input } = await mountNumber({ locale: 'it-IT', precision: '2' });
        input.value = '1.234,56';
        const comma = () => input.dispatchEvent(new KeyboardEvent('keydown', { key: ',', cancelable: true, bubbles: true }));
        input.setSelectionRange(6, 6);
        expect(comma()).toBe(false);
        input.setSelectionRange(5, 6);
        expect(comma()).toBe(true);
    });

    it('keeps percentages as ratios on input, blur and caret stepping', async () => {
        defineFormats({ numberFormats: { testRatio: { style: 'percent', maximumFractionDigits: 1 } } });
        const { el, input } = await mountNumber({ locale: 'en-US', format: 'testRatio' });
        type(input, '12.3%');
        expect(el.value).toBe(0.123);
        input.dispatchEvent(new FocusEvent('blur'));
        expect(input.value).toBe('12.3%');
        input.setSelectionRange(2, 2);
        input.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowUp', cancelable: true, bubbles: true }));
        expect(el.value).toBe(0.133);
        expect(input.value).toBe('13.3%');
    });

    it.each(['ar-EG', 'fa-IR', 'bn-BD', 'de-DE', 'en-IN', 'fr-FR'])('reads its own digits and separators in %s', async locale => {
        const { el, input } = await mountNumber({ locale, precision: '2' });
        const display = new Intl.NumberFormat(locale).format(12345.67);
        type(input, display);
        expect(el.value, display).toBe(12345.67);
    });

    it('accepts a decimal separator after the locale grouping separator', async () => {
        const { input } = await mountNumber({ locale: 'it-IT', precision: '2' });
        input.value = '1.234';
        const event = new KeyboardEvent('keydown', { key: ',', cancelable: true, bubbles: true });
        input.dispatchEvent(event);
        expect(event.defaultPrevented).toBe(false);
    });
});

describe('pdx-number-input writes a typed value to its model', () => {
    it('typing then blur announces the typed value once, and reflects it', async () => {
        const { el, input } = await mountNumber({ step: '0.1' });
        const changes = record(el, 'value-change');
        type(input, '2.5');
        input.dispatchEvent(new FocusEvent('blur'));
        expect(changes).toEqual([2.5]);
        expect(el.value).toBe(2.5);
    });

    it('leaves IME candidate keys to the keyboard without stepping or committing a value', async () => {
        const { el, input } = await mountNumber({ step: '1' });
        const count = commits(el);
        type(input, '12');
        const changes = record(el, 'value-change');
        for (const key of ['ArrowUp', 'ArrowDown', 'Enter', 'Process', 'PageUp']) {
            const event = new KeyboardEvent('keydown', { key, isComposing: key !== 'Process', cancelable: true, bubbles: true });
            input.dispatchEvent(event);
            expect(event.defaultPrevented, key).toBe(false);
        }
        expect(changes).toEqual([]);
        expect(count()).toBe(0);
        expect(el.value).toBe(12);
        input.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowUp', bubbles: true }));
        expect(el.value).toBe(13);
        expect(count()).toBe(1);
    });

    it('Enter and blur after typing announce nothing more', async () => {
        const { el, input } = await mountNumber({ step: '0.1' });
        const changes = record(el, 'value-change');
        type(input, '7.3');
        input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }));
        input.dispatchEvent(new FocusEvent('blur'));
        expect(changes).toEqual([7.3]);
    });

    it('focus and blur with no edit announce nothing, and commit nothing', async () => {
        const { el, input } = await mountNumber();
        const changes = record(el, 'value-change');
        const committed = commits(el);
        input.dispatchEvent(new FocusEvent('focus'));
        input.dispatchEvent(new FocusEvent('blur'));
        expect(changes).toEqual([]);
        expect(committed()).toBe(0);
    });

    it('ArrowUp announces the value and commits it at once: the native change, from the component', async () => {
        const { el, input } = await mountNumber();
        const changes = record(el, 'value-change');
        const committed = commits(el);
        input.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowUp' }));
        expect(changes).toEqual([1]);
        expect(committed()).toBe(1);
    });

    it('typing announces each keystroke, and commits nothing itself: the browser\'s change does', async () => {
        const { el, input } = await mountNumber();
        const inputs = record(el, 'value-change');
        const committed = commits(el);
        type(input, '4');
        type(input, '42');
        expect(inputs).toEqual([4, 42]);
        expect(committed()).toBe(0);
    });
});

// pdx-number-input can be empty, as the native <input type="number"> can. `null`, `undefined`, ''
// and NaN show an empty field, not «0» (or `min`), a cleared field stays empty on blur, and the
// placeholder shows: a number nobody entered would look like data.
describe('pdx-number-input can be empty', () => {
    it('with no value the field is empty, the placeholder shows, and value is null', async () => {
        const { el, input } = await mountNumber({ placeholder: 'Dose' });
        expect(input.value, 'an empty field shows a number').toBe('');
        expect(input.placeholder).toBe('Dose');
        expect(el.value).toBeNull();
    });

    it('with min="1" and no value the field is still empty, not «1»', async () => {
        const { el, input } = await mountNumber({ min: '1' });
        expect(input.value).toBe('');
        expect(el.value).toBeNull();
    });

    it('value set to null, undefined, \'\' or NaN after mount empties the field', async () => {
        for (const empty of [null, undefined, '', NaN]) {
            const { el, input } = await mountNumber();
            el.value = 5;
            await frames();
            expect(input.value).toBe('5');
            (el as unknown as { value: unknown }).value = empty;
            await frames();
            expect(input.value, `value = ${String(empty)} did not empty the field`).toBe('');
            el.remove();
        }
    });

    it('clearing a field holding 5 and leaving it announces null and keeps it empty', async () => {
        const { el, input } = await mountNumber();
        el.value = 5;
        await frames();
        const changes = record(el, 'value-change');
        type(input, '');
        input.dispatchEvent(new FocusEvent('blur'));
        expect(changes).toEqual([null]);
        expect(input.value, 'the cleared field snapped back to a number').toBe('');
        expect(el.value).toBeNull();
    });

    it('leaving an empty field empty announces nothing', async () => {
        const { el, input } = await mountNumber();
        const changes = record(el, 'value-change');
        input.dispatchEvent(new FocusEvent('focus'));
        input.dispatchEvent(new FocusEvent('blur'));
        expect(changes).toEqual([]);
    });

    it('ArrowUp on an empty field starts from min: min="1" gives 1', async () => {
        const { el, input } = await mountNumber({ min: '1' });
        const changes = record(el, 'value-change');
        input.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowUp' }));
        expect(changes).toEqual([1]);
        expect(input.value).toBe('1');
    });

    it('the stepper on an empty field with no min starts from 0: + gives 1', async () => {
        const { el } = await mountNumber({ controls: 'both' });
        const changes = record(el, 'value-change');
        const plus = el.querySelector<HTMLButtonElement>('button[aria-label="Increase"]')!;
        plus.click();
        expect(changes).toEqual([1]);
    });

    it('the control: value 0 shows «0», and zero is not empty', async () => {
        const { el, input } = await mountNumber();
        el.value = 0;
        await frames();
        expect(input.value).toBe('0');
        expect(el.value).toBe(0);
    });

    it('a required validator sees an empty field as missing, and a zero as present', async () => {
        const { el, input } = await mountNumber();
        el.value = 5;
        await frames();
        type(input, '');
        input.dispatchEvent(new FocusEvent('blur'));
        expect(required()(el.value), 'an emptied field passed «required»').toBeTruthy();
        el.value = 0;
        await frames();
        expect(required()(el.value)).toBeUndefined();
    });
});

describe('pdx-inline-edit type="number" saves what was typed', () => {
    // An integer on purpose: this measures the event wiring only. The decimals are measured below.
    it('edit 29.5 → type 31 → Enter: value-change carries 31, not the starting value', async () => {
        const edit = document.createElement('pdx-inline-edit') as HTMLElement & { value: unknown };
        edit.setAttribute('type', 'number');
        document.body.appendChild(edit);
        edit.value = 29.5;
        const display = await until(() => edit.querySelector<HTMLElement>('.pdx-inline-edit-display'), 'the display');
        const saved = record(edit, 'value-change');
        display.click();
        const input = await until(() => edit.querySelector<HTMLInputElement>('pdx-number-input input'), 'the number editor');
        await frames(3); // the inline editor wires its own Enter handler two frames after building
        type(input, '31');
        input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }));
        expect(saved.at(-1)).toBe(31);
    });
});

describe('pdx-inline-edit keeps the decimals typed into a number or currency', () => {
    // A number editor with no step and no precision means step 1 → 0 decimals, and roundTo() would
    // round every typed value to an integer.
    async function editTo(attrs: Record<string, string>, start: number, typed: string): Promise<unknown> {
        const edit = document.createElement('pdx-inline-edit') as HTMLElement & { value: unknown };
        for (const [k, v] of Object.entries(attrs)) edit.setAttribute(k, v);
        document.body.appendChild(edit);
        edit.value = start;
        const display = await until(() => edit.querySelector<HTMLElement>('.pdx-inline-edit-display'), 'the display');
        const saved = record(edit, 'value-change');
        display.click();
        const input = await until(() => edit.querySelector<HTMLInputElement>('pdx-number-input input'), 'the number editor');
        await frames(3);
        type(input, typed);
        input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }));
        return saved.at(-1);
    }

    it('type="number": 29.5 edited to «30.2» saves 30.2', async () => {
        expect(await editTo({ type: 'number' }, 29.5, '30.2')).toBe(30.2);
    });

    it('type="currency" EUR: 12.5 edited to «12.75» saves 12.75', async () => {
        expect(await editTo({ type: 'currency', currency: 'EUR', locale: 'en-US' }, 12.5, '12.75')).toBe(12.75);
    });

    it('type="currency" JPY: the currency has no minor unit, «1200.4» saves 1200', async () => {
        expect(await editTo({ type: 'currency', currency: 'JPY', locale: 'en-US' }, 1000, '1200.4')).toBe(1200);
    });

    it('control — precision="0" still rounds «30.2» to 30', async () => {
        expect(await editTo({ type: 'number', precision: '0' }, 29.5, '30.2')).toBe(30);
    });
});
