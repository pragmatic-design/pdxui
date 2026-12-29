// @vitest-environment node
import { expect, it, vi } from 'vitest';
import { collectDisposers, createSpotlight } from '../src/index';

it('does not resolve a target, schedule work or dismiss a guide during SSR', () => {
    const resolve = vi.fn(() => null);
    const onDismiss = vi.fn();
    const [light, dispose] = collectDisposers(() => createSpotlight({ onDismiss }));
    light.show(resolve);
    expect(light.active()).toBe(false);
    light.hide();
    dispose();
    expect(resolve).not.toHaveBeenCalled();
    expect(onDismiss).not.toHaveBeenCalled();
});
