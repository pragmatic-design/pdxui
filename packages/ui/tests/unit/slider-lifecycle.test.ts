import { afterEach, expect, it, vi } from 'vitest';
import { cleanup } from './helpers';
import '../../src/slider/pdx-slider.pdx';

afterEach(cleanup);

it('snaps decimal steps exactly in the range model and both accessible values', async () => {
    const el = Object.assign(document.createElement('pdx-slider'), {
        range: true, min: 0, max: 12, step: 0.01, minGap: 0.01, value: [2, 2.03],
    });
    document.body.append(el);
    await frame();
    const [start, end] = el.querySelectorAll<HTMLElement>('[role=slider]');
    key(start, 'ArrowRight');
    expect(el.value).toEqual([2.01, 2.03]);
    expect(start.getAttribute('aria-valuenow')).toBe('2.01');
    key(end, 'Home');
    expect(el.value).toEqual([2.01, 2.02]);
    expect(end.getAttribute('aria-valuenow')).toBe('2.02');
});

it('keeps decimal offsets and exponential increments when snapping a single value', async () => {
    const el = Object.assign(document.createElement('pdx-slider'), {
        min: 0.00000005, max: 1, step: 1e-7, value: 0.00000015,
    });
    document.body.append(el);
    await frame();
    key(el, 'ArrowRight');
    expect(el.value).toBe(0.00000025);
});

const frame = () => new Promise<void>(resolve => requestAnimationFrame(() => resolve()));
const key = (el: HTMLElement, key: string) => el.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }));

it('cancels work on immediate removal and owns one keyboard listener per mount', async () => {
    const el = document.createElement('pdx-slider');
    const changed = vi.fn();
    el.addEventListener('value-change', changed);
    document.body.append(el);
    el.remove();
    await frame();
    key(el, 'ArrowRight');
    expect(changed).not.toHaveBeenCalled();
    for (let i = 1; i <= 3; i++) {
        document.body.append(el);
        await frame();
        key(el, 'ArrowRight');
        expect(changed).toHaveBeenCalledTimes(i);
        el.remove();
    }
});

it('cancelling a captured pointer ends the gesture without committing it', async () => {
    const el = document.createElement('pdx-slider');
    el.setPointerCapture = vi.fn();
    el.releasePointerCapture = vi.fn();
    const ended = vi.fn();
    el.addEventListener('pdx-change-end', ended);
    document.body.append(el);
    await frame();
    const send = (type: string, pointerId: number) => el.dispatchEvent(new PointerEvent(type, { pointerId }));
    send('pointerdown', 1);
    send('pointercancel', 1);
    send('pointerup', 1);
    expect(ended).not.toHaveBeenCalled();
    send('pointerdown', 2);
    send('pointerup', 1);
    expect(ended).not.toHaveBeenCalled();
    send('pointerup', 2);
    expect(ended).toHaveBeenCalledOnce();
});

it('Home and End reach both ends of a large signed domain', async () => {
    const el = Object.assign(document.createElement('pdx-slider'), { min: -500000, max: 500000, value: 400000 });
    document.body.append(el);
    await frame();
    key(el, 'Home');
    expect(el.value).toBe(-500000);
    key(el, 'End');
    expect(el.value).toBe(500000);
});

it('formats the spoken and visible values without changing the form value', async () => {
    const el = Object.assign(document.createElement('pdx-slider'), {
        value: 25, valueText: (n: number) => n + ' ms',
    });
    document.body.append(el);
    await frame();
    const thumb = el.querySelector('[role="slider"]')!;
    expect(thumb.getAttribute('aria-valuenow')).toBe('25');
    expect(thumb.getAttribute('aria-valuetext')).toBe('25 ms');
    expect(thumb.textContent).toBe('25 ms');
    key(el, 'ArrowRight');
    await frame();
    expect(thumb.getAttribute('aria-valuetext')).toBe('26 ms');
    expect(el.value).toBe(26);
    el.valueText = n => '€' + n;
    await frame();
    expect(thumb.textContent).toBe('€26');
    Reflect.set(el, 'valueText', null);
    await frame();
    expect(thumb.hasAttribute('aria-valuetext')).toBe(false);
    expect(thumb.textContent).toBe('26');
});

it.each(['20,', '20,  '])('uses max when the range ends with an empty bound in %s', async value => {
    const el = Object.assign(document.createElement('pdx-slider'), { range: true, min: 0, max: 80 });
    el.setAttribute('value', value);
    document.body.append(el);
    await frame();
    expect([...el.querySelectorAll('[role=slider]')].map(t => t.getAttribute('aria-valuenow'))).toEqual(['20', '80']);
});

it('preserves a real zero at the high end of a range and labels both thumbs', async () => {
    const el = Object.assign(document.createElement('pdx-slider'), {
        range: true, min: -50, max: 50, value: [-20, 0], valueText: (n: number) => n + ' °C',
    });
    document.body.append(el);
    await frame();
    const thumbs = [...el.querySelectorAll('[role="slider"]')];
    expect(thumbs.map(t => t.getAttribute('aria-valuenow'))).toEqual(['-20', '0']);
    expect(thumbs.map(t => t.getAttribute('aria-valuetext'))).toEqual(['-20 °C', '0 °C']);
});
