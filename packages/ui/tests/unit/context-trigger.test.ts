import { describe, expect, it, vi } from 'vitest';
import { contextTrigger } from '../../src/shared/context-trigger';

describe('context menu touch release', () => {
    it('prevents a synthetic click only on the release that opened the menu', () => {
        vi.useFakeTimers();
        const area = document.createElement('div');
        const open = vi.fn();
        const dispose = contextTrigger(area, () => true, open);
        const touch = (type: string) => area.dispatchEvent(new Event(type, { bubbles: true, cancelable: true }));
        const pointer = (type: string) => area.dispatchEvent(new PointerEvent(type, { pointerType: 'touch', pointerId: 1 }));
        try {
            pointer('pointerdown');
            pointer('pointerup');
            expect(touch('touchend')).toBe(true);
            expect(open).not.toHaveBeenCalled();
            pointer('pointerdown');
            vi.runAllTimers();
            expect(open).toHaveBeenCalledOnce();
            pointer('pointerup');
            expect(touch('touchend')).toBe(false);
            expect(touch('touchend')).toBe(true);
            pointer('pointerdown');
            vi.runAllTimers();
            touch('touchcancel');
            expect(touch('touchend')).toBe(true);
        } finally {
            dispose();
            vi.useRealTimers();
        }
    });
});
