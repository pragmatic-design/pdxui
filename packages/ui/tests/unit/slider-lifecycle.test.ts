import { afterEach, expect, it, vi } from 'vitest';
import { cleanup } from './helpers';
import '../../src/slider/pdx-slider.pdx';

afterEach(cleanup);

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
