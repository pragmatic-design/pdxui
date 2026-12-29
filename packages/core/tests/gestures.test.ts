// Tests for gesture recognition: swipe, longpress, pinch.

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { onSwipe, onLongpress, onPinch } from '../src/component/gestures';

function createPointerEvent(type: string, opts: Partial<PointerEvent> = {}): PointerEvent {
    return new PointerEvent(type, {
        clientX: opts.clientX ?? 0,
        clientY: opts.clientY ?? 0,
        pointerId: (opts as any).pointerId ?? 1,
        bubbles: true,
    });
}

describe('onSwipe', () => {
    let el: HTMLElement;
    beforeEach(() => { el = document.createElement('div'); document.body.appendChild(el); });

    it.each(['mouse', 'pen'])('cancels a %s release outside without consuming the next press', pointerType => {
        const callback = vi.fn(), onCancel = vi.fn();
        const dispose = onSwipe(el, 'right', callback, { onCancel });
        const press = (clientX: number) => el.dispatchEvent(new PointerEvent('pointerdown', {
            bubbles: true, pointerId: 7, pointerType, clientX,
        }));
        const release = (target: HTMLElement, clientX: number) => target.dispatchEvent(new PointerEvent('pointerup', {
            bubbles: true, pointerId: 7, pointerType, clientX,
        }));
        press(5);
        release(document.body, 125);
        expect(callback).not.toHaveBeenCalled();
        press(120);
        release(el, 185);
        dispose();
        expect(onCancel).toHaveBeenCalledOnce();
        expect(callback).toHaveBeenCalledOnce();
    });

    it.each(['pointerup', 'pointercancel', 'lostpointercapture'])('recovers when a child stops %s', type => {
        const child = el.appendChild(document.createElement('button'));
        const callback = vi.fn(), onCancel = vi.fn();
        const dispose = onSwipe(el, 'right', callback, { onCancel });
        try {
            child.addEventListener(type, event => event.stopPropagation(), { once: true });
            child.dispatchEvent(createPointerEvent('pointerdown'));
            child.dispatchEvent(createPointerEvent(type, { clientX: 120 }));
            expect(callback).not.toHaveBeenCalled();
            el.dispatchEvent(createPointerEvent('pointerdown', { pointerId: 2 }));
            el.dispatchEvent(createPointerEvent('pointerup', { pointerId: 2, clientX: 120 }));
            expect(callback).toHaveBeenCalledOnce();
            expect(onCancel).toHaveBeenCalledOnce();
        } finally { dispose(); }
    });

    it('leaves a completed swipe to the innermost matching surface', () => {
        const card = document.createElement('section');
        el.appendChild(card);
        const outer = vi.fn(), inner = vi.fn();
        const stop = onSwipe(el, 'right', outer);
        const dispose = onSwipe(card, 'right', inner);
        function swipe() {
            card.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
            card.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, cancelable: true, clientX: 120 }));
        }
        swipe();
        expect(inner).toHaveBeenCalledOnce();
        expect(outer).not.toHaveBeenCalled();
        dispose();
        swipe();
        expect(outer).toHaveBeenCalledOnce();
        stop();
    });

    it('tracks one pointer until its own release, capture loss or disposal', () => {
        const onMove = vi.fn(), onCancel = vi.fn(), dismiss = vi.fn();
        const dispose = onSwipe(el, 'right', dismiss, { onMove, onCancel });
        const send = (type: string, pointerId: number, clientX = 0) =>
            el.dispatchEvent(createPointerEvent(type, { pointerId, clientX }));
        send('pointerdown', 1, 10);
        send('pointerdown', 2, 20);
        send('pointermove', 2, 200);
        send('pointerup', 2, 200);
        send('pointercancel', 2);
        send('pointermove', 1, 60);
        expect.soft(onMove.mock.calls).toEqual([[50, 0]]);
        send('lostpointercapture', 1);
        send('pointerup', 1, 200);
        expect.soft(onCancel).toHaveBeenCalledTimes(1);
        expect.soft(dismiss).not.toHaveBeenCalled();
        send('pointerdown', 3);
        dispose();
        dispose();
        expect(onCancel).toHaveBeenCalledTimes(2);
    });

    it('detects swipe left', () => {
        const callback = vi.fn();
        const dispose = onSwipe(el, 'left', callback, { threshold: 30 });

        el.dispatchEvent(createPointerEvent('pointerdown', { clientX: 200, clientY: 100 }));
        el.dispatchEvent(createPointerEvent('pointerup', { clientX: 100, clientY: 100 }));

        expect(callback).toHaveBeenCalledOnce();
        dispose();
    });

    it('detects swipe right', () => {
        const callback = vi.fn();
        const dispose = onSwipe(el, 'right', callback, { threshold: 30 });

        el.dispatchEvent(createPointerEvent('pointerdown', { clientX: 100, clientY: 100 }));
        el.dispatchEvent(createPointerEvent('pointerup', { clientX: 200, clientY: 100 }));

        expect(callback).toHaveBeenCalledOnce();
        dispose();
    });

    it('detects swipe up', () => {
        const callback = vi.fn();
        const dispose = onSwipe(el, 'up', callback, { threshold: 30 });

        el.dispatchEvent(createPointerEvent('pointerdown', { clientX: 100, clientY: 200 }));
        el.dispatchEvent(createPointerEvent('pointerup', { clientX: 100, clientY: 100 }));

        expect(callback).toHaveBeenCalledOnce();
        dispose();
    });

    it('detects swipe down', () => {
        const callback = vi.fn();
        const dispose = onSwipe(el, 'down', callback, { threshold: 30 });

        el.dispatchEvent(createPointerEvent('pointerdown', { clientX: 100, clientY: 100 }));
        el.dispatchEvent(createPointerEvent('pointerup', { clientX: 100, clientY: 200 }));

        expect(callback).toHaveBeenCalledOnce();
        dispose();
    });

    it('ignores swipe below threshold', () => {
        const callback = vi.fn();
        const dispose = onSwipe(el, 'left', callback, { threshold: 100 });

        el.dispatchEvent(createPointerEvent('pointerdown', { clientX: 200, clientY: 100 }));
        el.dispatchEvent(createPointerEvent('pointerup', { clientX: 170, clientY: 100 }));

        expect(callback).not.toHaveBeenCalled();
        dispose();
    });

    it('ignores wrong direction', () => {
        const callback = vi.fn();
        const dispose = onSwipe(el, 'left', callback, { threshold: 30 });

        el.dispatchEvent(createPointerEvent('pointerdown', { clientX: 100, clientY: 100 }));
        el.dispatchEvent(createPointerEvent('pointerup', { clientX: 200, clientY: 100 }));

        expect(callback).not.toHaveBeenCalled();
        dispose();
    });

    it('dispose removes listeners', () => {
        const callback = vi.fn();
        const dispose = onSwipe(el, 'left', callback, { threshold: 30 });
        dispose();

        el.dispatchEvent(createPointerEvent('pointerdown', { clientX: 200, clientY: 100 }));
        el.dispatchEvent(createPointerEvent('pointerup', { clientX: 100, clientY: 100 }));

        expect(callback).not.toHaveBeenCalled();
    });
});

it('does not turn a two-finger gesture into two long presses', () => {
    vi.useFakeTimers();
    const el = document.createElement('div');
    const press = vi.fn();
    const dispose = onLongpress(el, press);
    try {
        el.dispatchEvent(createPointerEvent('pointerdown', { pointerId: 1 }));
        el.dispatchEvent(createPointerEvent('pointerdown', { pointerId: 2 }));
        vi.advanceTimersByTime(600);
        expect(press).not.toHaveBeenCalled();
    } finally {
        dispose();
        vi.useRealTimers();
    }
});

it('pinch ignores hover and releases the previous touch action on capture loss', () => {
    const el = document.createElement('div');
    const pinch = vi.fn();
    const dispose = onPinch(el, pinch);
    el.style.touchAction = 'pan-y';
    const send = (type: string, pointerId: number) =>
        el.dispatchEvent(createPointerEvent(type, { pointerId, clientX: 40 * pointerId }));
    send('pointermove', 3);
    send('pointerdown', 1);
    expect.soft(el.style.touchAction).toBe('pan-y');
    send('pointerdown', 2);
    expect(el.style.touchAction).toBe('none');
    send('pointermove', 2);
    expect.soft(pinch).toHaveBeenCalledOnce();
    send('lostpointercapture', 2);
    expect.soft(el.style.touchAction).toBe('pan-y');
    dispose();
    expect(el.style.touchAction).toBe('pan-y');
});

describe('onLongpress', () => {
    let el: HTMLElement;
    beforeEach(() => { el = document.createElement('div'); document.body.appendChild(el); });

    it('fires after hold duration', async () => {
        vi.useFakeTimers();
        const callback = vi.fn();
        const dispose = onLongpress(el, callback, { duration: 200 });

        el.dispatchEvent(createPointerEvent('pointerdown', { clientX: 100, clientY: 100 }));
        vi.advanceTimersByTime(250);

        expect(callback).toHaveBeenCalledOnce();
        dispose();
        vi.useRealTimers();
    });

    it('cancels on move beyond tolerance', async () => {
        vi.useFakeTimers();
        const callback = vi.fn();
        const dispose = onLongpress(el, callback, { duration: 200, tolerance: 5 });

        el.dispatchEvent(createPointerEvent('pointerdown', { clientX: 100, clientY: 100 }));
        el.dispatchEvent(createPointerEvent('pointermove', { clientX: 120, clientY: 100 }));
        vi.advanceTimersByTime(300);

        expect(callback).not.toHaveBeenCalled();
        dispose();
        vi.useRealTimers();
    });

    it.each(['pointerup', 'pointercancel', 'blur'])('a press ended by %s outside the element does not swallow the next one', type => {
        vi.useFakeTimers();
        const callback = vi.fn();
        const dispose = onLongpress(el, callback, { duration: 200 });
        try {
            el.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerId: 7, pointerType: 'mouse' }));
            el.dispatchEvent(new PointerEvent('pointermove', { bubbles: true, pointerId: 7, pointerType: 'mouse', clientX: 80 }));
            if (type === 'blur') window.dispatchEvent(new Event('blur'));
            else document.body.dispatchEvent(new PointerEvent(type, { bubbles: true, pointerId: 7, pointerType: 'mouse', clientX: 80 }));
            el.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerId: 9, pointerType: 'touch' }));
            vi.advanceTimersByTime(250);
            expect(callback).toHaveBeenCalledOnce();
        } finally {
            dispose();
            vi.useRealTimers();
        }
    });

    it('cancels on pointerup before duration', () => {
        vi.useFakeTimers();
        const callback = vi.fn();
        const dispose = onLongpress(el, callback, { duration: 500 });

        el.dispatchEvent(createPointerEvent('pointerdown', { clientX: 100, clientY: 100 }));
        vi.advanceTimersByTime(100);
        el.dispatchEvent(createPointerEvent('pointerup'));

        vi.advanceTimersByTime(500);
        expect(callback).not.toHaveBeenCalled();
        dispose();
        vi.useRealTimers();
    });
});

describe('onPinch', () => {
    let el: HTMLElement;
    beforeEach(() => { el = document.createElement('div'); document.body.appendChild(el); });

    it('fires with scale on two-pointer move', () => {
        const callback = vi.fn();
        const dispose = onPinch(el, callback);

        // First finger
        el.dispatchEvent(new PointerEvent('pointerdown', {
            clientX: 100, clientY: 100, pointerId: 1, bubbles: true,
        }));
        // Second finger
        el.dispatchEvent(new PointerEvent('pointerdown', {
            clientX: 200, clientY: 100, pointerId: 2, bubbles: true,
        }));
        // Move second finger outward (zoom in)
        el.dispatchEvent(new PointerEvent('pointermove', {
            clientX: 300, clientY: 100, pointerId: 2, bubbles: true,
        }));

        expect(callback).toHaveBeenCalled();
        const event = callback.mock.calls[0][0];
        expect(event.scale).toBeGreaterThan(1); // zoomed in
        expect(event.center).toBeDefined();
        dispose();
    });

    it('does not fire with single pointer', () => {
        const callback = vi.fn();
        const dispose = onPinch(el, callback);

        el.dispatchEvent(new PointerEvent('pointerdown', {
            clientX: 100, clientY: 100, pointerId: 1, bubbles: true,
        }));
        el.dispatchEvent(new PointerEvent('pointermove', {
            clientX: 200, clientY: 100, pointerId: 1, bubbles: true,
        }));

        expect(callback).not.toHaveBeenCalled();
        dispose();
    });
});
