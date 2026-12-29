import { it, expect, vi } from 'vitest';
import { createZoom } from '../../src/chart/core/zoom';
import { categoryScale } from '../../src/chart/core/scales';

it('maps repeated categories to the first occurrence without rescanning the array per point', () => {
    const categories = Array.from({ length: 10_000 }, (_, i) => String(i % 9999));
    const lookup = vi.spyOn(categories, 'indexOf');
    const scale = categoryScale(categories, [0, categories.length]);
    expect(scale.map('0')).toBe(.5);
    expect(scale.map('9998')).toBe(9998.5);
    expect(scale.map('missing')).toBe(.5);
    expect(lookup).not.toHaveBeenCalled();
    const ticks = scale.ticks(8);
    expect(ticks.length).toBeLessThanOrEqual(64);
    expect(ticks[0]).toBe('0');
    expect(ticks.at(-1)).toBe('0');
    expect(scale.ticks()).toHaveLength(10_000);
});

it('ignores a hidden plot, other pointers and moves after a cancelled pan', () => {
    const canvas = document.createElement('canvas');
    const rect = vi.spyOn(canvas, 'getBoundingClientRect').mockReturnValue(new DOMRect());
    canvas.setPointerCapture = vi.fn();
    const zoom = createZoom();
    const changed = vi.fn();
    const cleanup = zoom.attach(canvas, changed);
    canvas.dispatchEvent(new WheelEvent('wheel', { deltaY: -10 }));
    expect(zoom.state).toEqual({ start: 0, end: 1 });
    rect.mockReturnValue(new DOMRect(0, 0, 100, 100));
    canvas.dispatchEvent(new WheelEvent('wheel', { clientX: 50, deltaY: -10 }));
    const pointer = (type: string, pointerId: number) => canvas.dispatchEvent(new PointerEvent(type, { pointerId, clientX: type === 'pointerdown' ? 50 : 60 }));
    pointer('pointerdown', 1);
    pointer('pointermove', 2);
    pointer('pointercancel', 1);
    pointer('pointermove', 1);
    cleanup();
    expect(changed).toHaveBeenCalledTimes(1);
});
