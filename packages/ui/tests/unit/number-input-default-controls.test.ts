// pdx-number-input draws no steppers unless asked (#1617). A form or a cell editor wants a plain field
// that formats a number; the − and + buttons are `controls="both"` (or `"right"`). Without them the
// arrow keys still step, by the digit before the caret (`stepMode="auto"`), as they always did with
// `controls="none"`.
import { describe, it, expect, beforeEach } from 'vitest';
import '../../src/number-input/pdx-number-input.pdx';

type NumberInput = HTMLElement & { value: number | null };

async function until<T>(pick: () => T | null | undefined, what: string): Promise<T> {
    for (let i = 0; i < 30; i++) {
        const found = pick();
        if (found) return found;
        await new Promise(r => requestAnimationFrame(r));
    }
    throw new Error(`never appeared: ${what}`);
}

async function mountNumber(attrs: Record<string, string>): Promise<{ el: NumberInput; input: HTMLInputElement }> {
    const el = document.createElement('pdx-number-input') as NumberInput;
    for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
    document.body.appendChild(el);
    const input = await until(() => el.querySelector('input'), 'the inner input');
    return { el, input };
}

const steppers = (el: Element) => el.querySelectorAll('[data-part="decrement"], [data-part="increment"]').length;

beforeEach(() => { document.body.innerHTML = ''; });

describe('pdx-number-input controls', () => {
    it('without controls, the field draws no stepper buttons', async () => {
        const { el } = await mountNumber({ value: '5' });
        expect(steppers(el)).toBe(0);
    });

    it('without controls, ↑ with the caret after the last digit raises the units', async () => {
        const { el, input } = await mountNumber({ value: '5' });
        input.focus();
        input.setSelectionRange(input.value.length, input.value.length);
        input.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowUp', bubbles: true }));
        await new Promise(r => requestAnimationFrame(r));
        expect(el.value).toBe(6);
    });

    it('without controls the field is still a spinbutton: a negative value is said with its sign', async () => {
        // `allow-negative` shows the number unsigned, the sign being its own button: the value said is
        // the one place the sign reaches a screen reader, and a textbox cannot say a value.
        const { input } = await mountNumber({ value: '-75.5', 'allow-negative': '', precision: '2' });
        await until(() => input.getAttribute('aria-valuenow'), 'aria-valuenow');
        expect(input.getAttribute('role')).toBe('spinbutton');
        expect(input.getAttribute('aria-valuenow')).toBe('-75.5');
    });

    it('without controls, Home keeps moving the caret: the bound keys are the steppers\'', async () => {
        const { el, input } = await mountNumber({ value: '42', min: '0', max: '100' });
        const e = new KeyboardEvent('keydown', { key: 'Home', bubbles: true, cancelable: true });
        input.dispatchEvent(e);
        expect(e.defaultPrevented).toBe(false);
        expect(el.value).toBe(42);
    });

    it('controls="both" draws the two steppers, and ↑ adds one step', async () => {
        const { el, input } = await mountNumber({ value: '5', step: '0.5', controls: 'both' });
        expect(el.querySelector('[data-part="decrement"]')).not.toBeNull();
        expect(el.querySelector('[data-part="increment"]')).not.toBeNull();
        input.focus();
        input.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowUp', bubbles: true }));
        await new Promise(r => requestAnimationFrame(r));
        expect(el.value).toBe(5.5);
    });
});
