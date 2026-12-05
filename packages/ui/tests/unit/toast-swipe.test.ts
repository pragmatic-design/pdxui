// A toast is dismissed with a swipe on a touch screen (#1703): a touch drag moves it with the
// finger, past 40% of its width it is dismissed, short of that it returns. A mouse drag does
// nothing: on a desktop the toast pauses on hover and its text stays selectable.
import { describe, it, expect, afterEach } from 'vitest';
import '../../src/toast/pdx-toast.pdx';
import { toast, getToastQueue } from '../../src/toast/toast-service';

afterEach(() => {
    toast.clear();
    document.body.innerHTML = '';
});

const frames = (n = 3) => new Promise<void>((resolve) => {
    let left = n;
    const step = () => (--left <= 0 ? resolve() : requestAnimationFrame(step));
    requestAnimationFrame(step);
});

function pointer(el: Element, type: string, clientX: number, pointerType = 'touch'): void {
    el.dispatchEvent(new PointerEvent(type, { clientX, clientY: 0, pointerType, bubbles: true, pointerId: 1 }));
}

async function mountWithToast(attrs: Record<string, string> = { position: 'bottom-right' }): Promise<HTMLElement> {
    const host = document.createElement('pdx-toast');
    for (const [k, v] of Object.entries(attrs)) host.setAttribute(k, v);
    document.body.appendChild(host);
    toast.add({ message: 'Saved', duration: 0 });
    await frames();
    const el = host.querySelector<HTMLElement>('[data-toast-id]');
    if (!el) throw new Error('no toast drawn');
    el.getBoundingClientRect = () => ({ x: 0, y: 0, top: 0, left: 0, right: 300, bottom: 60, width: 300, height: 60, toJSON() {} });
    return el;
}

describe('swipe to dismiss (#1703)', () => {
    it('follows the finger and returns when released short of the threshold', async () => {
        const el = await mountWithToast();
        pointer(el, 'pointerdown', 100);
        pointer(el, 'pointermove', 130);
        expect(el.style.transform).toContain('30px');
        pointer(el, 'pointerup', 130);
        expect(el.style.transform).toBe('');
        expect(getToastQueue().count()).toBe(1);
    });

    it('dismisses past 40% of its width', async () => {
        const el = await mountWithToast();
        pointer(el, 'pointerdown', 100);
        pointer(el, 'pointermove', 230);
        pointer(el, 'pointerup', 230);
        expect(getToastQueue().count()).toBe(0);
    });

    it('does not move against the swipe direction', async () => {
        const el = await mountWithToast({ position: 'bottom-left' });
        pointer(el, 'pointerdown', 200);
        pointer(el, 'pointermove', 260); // right, but a left stack swipes left
        expect(el.style.transform).toBe('');
        pointer(el, 'pointermove', 60);
        expect(el.style.transform).toContain('-140px');
    });

    it('ignores a mouse drag', async () => {
        const el = await mountWithToast();
        pointer(el, 'pointerdown', 100, 'mouse');
        pointer(el, 'pointermove', 250, 'mouse');
        pointer(el, 'pointerup', 250, 'mouse');
        expect(el.style.transform).toBe('');
        expect(getToastQueue().count()).toBe(1);
    });

    it('swipe-direction="none" turns it off', async () => {
        const el = await mountWithToast({ 'swipe-direction': 'none' });
        pointer(el, 'pointerdown', 100);
        pointer(el, 'pointermove', 250);
        pointer(el, 'pointerup', 250);
        expect(el.style.transform).toBe('');
        expect(getToastQueue().count()).toBe(1);
    });
});
