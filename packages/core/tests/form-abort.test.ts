import { describe, expect, it, vi } from 'vitest';
import { createForm, FORM_INTERNALS, type FormInternals } from '../src/form/form';

function remote() {
    const signals: AbortSignal[] = [];
    const check = (_value: string, signal?: AbortSignal) => {
        if (!signal) return Promise.resolve(undefined);
        signals.push(signal);
        return new Promise<undefined>((_, reject) => {
            signal.addEventListener('abort', () => reject(signal.reason), { once: true });
        });
    };
    const form = createForm({
        initialValues: { email: 'ann', home: { city: 'Rome' } },
        asyncValidators: { email: check, 'home.city': check },
        validateOn: 'onChange', asyncDebounceMs: 1,
    });
    return { form, signals };
}

describe('remote validators release obsolete requests', () => {
    it('aborts only the edited field, including a nested path, and cancels pending timers on setValues', async () => {
        vi.useFakeTimers();
        try {
            const { form, signals } = remote();
            form.email.onChange('new');
            form['home.city'].onChange('Bari');
            await vi.advanceTimersByTimeAsync(1);
            expect(signals).toHaveLength(2);
            form['home.city'].onChange('Milan');
            expect(signals.map(s => s.aborted)).toEqual([false, true]);
            form.setValues({ home: { city: 'Naples' } });
            await vi.advanceTimersByTimeAsync(1);
            expect(signals).toHaveLength(2);
            form.dispose();
            expect(signals.every(s => s.aborted)).toBe(true);
        } finally {
            vi.useRealTimers();
        }
    });

    it('validating one step leaves the pending check in another step intact', async () => {
        vi.useFakeTimers();
        try {
            const { form, signals } = remote();
            form.email.onChange('new');
            await vi.advanceTimersByTimeAsync(1);
            const internals = (form as { [FORM_INTERNALS]?: FormInternals })[FORM_INTERNALS]!;
            const step = internals.validateFields!(['home.city']);
            expect(signals.map(s => s.aborted)).toEqual([false, false]);
            form['home.city'].reset();
            expect(await step).toBe(false);
            expect(signals.map(s => s.aborted)).toEqual([false, true]);
            form.dispose();
            expect(signals[0].aborted).toBe(true);
        } finally {
            vi.useRealTimers();
        }
    });

    it('a submit superseded by another validation or reset cannot publish an abort as a server error', async () => {
        const { form, signals } = remote();
        const first = form.validate();
        expect(signals).toHaveLength(2);
        const second = form.validate();
        expect(signals.map(s => s.aborted)).toEqual([true, true, false, false]);
        form.reset();
        expect(signals.every(s => s.aborted)).toBe(true);
        expect(await Promise.all([first, second])).toEqual([false, false]);
        expect(form.state()).toBe('idle');
        expect(form.submitError()).toBeUndefined();
    });

    it('a rejected abort during an edit prevents success even when the value comes back', async () => {
        const { form, signals } = remote();
        const pending = form.validate();
        expect(signals).toHaveLength(2);
        form.setValues({ email: 'other', home: { city: 'Bari' } });
        form.setValues({ email: 'ann', home: { city: 'Rome' } });
        expect(await pending).toBe(false);
        expect(form.state()).toBe('idle');
        expect(form.submitError()).toBeUndefined();
    });
});
