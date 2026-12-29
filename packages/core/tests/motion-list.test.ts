import { expect, it, vi } from 'vitest';
import { screen } from '../src/component/viewport';
import { enterRow, exit } from '../src/renderer/transitions';
import { flipAnimate, recordPositions } from '../src/renderer/list-animation';

it('does no layout reads, staging or stagger when motion is reduced', async () => {
    const spy = vi.spyOn(screen.prefersReducedMotion, 'peek').mockReturnValue(true);
    const el = document.body.appendChild(document.createElement('li'));
    const rect = vi.spyOn(el, 'getBoundingClientRect');
    try {
        recordPositions([el]);
        flipAnimate(new Map([[el, { left: 30, top: 0, width: 10, height: 10 }]]), [el]);
        expect.soft(rect).not.toHaveBeenCalled();
        const entered = enterRow(el, 'fade-in', 100);
        expect.soft(el.className).toBe('');
        expect.soft(el.style.cssText).toBe('');
        el.dispatchEvent(new Event('transitionend'));
        await entered;
        const removed = exit(el, 'fade-out');
        expect.soft(el.isConnected).toBe(false);
        el.dispatchEvent(new Event('transitionend'));
        await removed;
    } finally {
        spy.mockRestore();
        el.remove();
    }
});

it('a second reorder cancels the first move and leaves author styles untouched', () => {
    const el = document.createElement('li');
    el.style.cssText = 'transform: scale(0.9); transition: opacity 2s';
    const original = el.style.cssText;
    const cancel = vi.fn();
    const animate = vi.fn(() => ({ cancel }));
    Object.assign(el, { animate });
    const old = new Map([[el, { left: 50, top: 0, width: 10, height: 10 }]]);
    flipAnimate(old, [el]);
    flipAnimate(old, [el]);
    expect.soft(el.style.cssText).toBe(original);
    expect.soft(animate).toHaveBeenCalledTimes(2);
    expect(cancel).toHaveBeenCalledTimes(1);
});
