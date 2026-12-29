import { afterEach, expect, it, vi } from 'vitest';
import { collectDisposers, createSpotlight, overlayStack } from '../src/index';

afterEach(() => {
    vi.useRealTimers();
    document.body.replaceChildren();
    while (overlayStack.top()) overlayStack.pop(overlayStack.top()!);
});

it('releases the overlay if a target resolver throws and lets the application handle the error', () => {
    const light = createSpotlight();
    try {
        expect(() => light.show(() => { throw new Error('row lookup failed'); })).toThrow('row lookup failed');
        expect(light.active()).toBe(false);
        expect(overlayStack.count()).toBe(0);
        expect(document.querySelector('[data-pdx-spotlight]')).toBeNull();
    } finally {
        light.hide();
    }
});

it('cancels the first wait on replacement and only reports a missing target once', () => {
    vi.useFakeTimers();
    const onDismiss = vi.fn();
    const light = createSpotlight({ waitMs: 300, onDismiss });
    light.show(() => null);
    expect(light.active()).toBe(true);
    vi.advanceTimersByTime(200);
    light.show(() => null);
    vi.advanceTimersByTime(200);
    expect(onDismiss).not.toHaveBeenCalled();
    expect(overlayStack.count()).toBe(1);
    vi.advanceTimersByTime(100);
    expect(onDismiss).toHaveBeenCalledExactlyOnceWith('missing');
    expect(light.active()).toBe(false);
    expect(overlayStack.count()).toBe(0);
    light.hide();
    expect(onDismiss).toHaveBeenCalledTimes(1);
});

it('only the top guide handles Escape and owner disposal cancels a pending resolution', () => {
    vi.useFakeTimers();
    const onDismiss = vi.fn();
    const [light, dispose] = collectDisposers(() => createSpotlight({ onDismiss }));
    const second = createSpotlight();
    light.show(() => null);
    second.show(() => null);
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    expect(second.active()).toBe(false);
    expect(light.active()).toBe(true);
    expect(overlayStack.count()).toBe(1);
    dispose();
    vi.advanceTimersByTime(2000);
    expect(onDismiss).not.toHaveBeenCalled();
    expect(overlayStack.count()).toBe(0);
    expect(document.querySelector('[data-pdx-spotlight]')).toBeNull();
});
