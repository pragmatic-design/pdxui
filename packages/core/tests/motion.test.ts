import { expect, it, vi } from 'vitest';
import { animateContent, motion } from '../src/renderer/motion';
import { attach } from '../src/renderer/attach';
import { collectDisposers, signal } from '../src/reactivity/signal';
import { keyframes } from '../src/renderer/keyframes';

it('plays only on capable elements and cleans up interrupted feedback', () => {
    const target = document.createElement('div');
    const cancel = vi.fn();
    const animation = Object.assign(new EventTarget(), { cancel });
    const play = vi.fn(() => animation);
    Object.assign(target, { animate: play });
    expect(motion(target, () => false)).toBeUndefined();
    expect(play).not.toHaveBeenCalled();
    const cleanup = motion(target, () => 'pulse');
    expect(play).toHaveBeenCalledWith(expect.any(Array), expect.objectContaining({ fill: 'none' }));
    if (cleanup) cleanup();
    expect(cancel).toHaveBeenCalledOnce();
    const custom = keyframes('attention', [{ opacity: .8 }, { opacity: 1 }], { duration: 200 });
    expect(animateContent(target, custom)).toBe(animation);
    expect(play).toHaveBeenLastCalledWith(custom.keyframes, expect.objectContaining({ duration: 200, fill: 'none' }));
    animation.dispatchEvent(new Event('finish'));
    Object.assign(target, { animate: undefined });
    expect(animateContent(target, 'rise')).toBeNull();
});

it('two consumers own independent players through replacement, disposal and failures', () => {
    const plays: ReturnType<typeof vi.fn>[] = [];
    function mount() {
        const el = document.createElement('span');
        const trigger = signal<'pulse' | 'rise'>('pulse');
        Object.assign(el, { animate() {
            const player = new EventTarget();
            const cancel = vi.fn(() => player.dispatchEvent(new Event('cancel')));
            plays.push(cancel);
            return Object.assign(player, { cancel });
        } });
        const [, dispose] = collectDisposers(() => attach(el, motion, trigger));
        return { trigger, dispose };
    }
    const a = mount();
    const b = mount();
    a.trigger.set('rise');
    expect(plays.map(p => p.mock.calls.length)).toEqual([1, 0, 0]);
    b.dispose();
    expect(plays.map(p => p.mock.calls.length)).toEqual([1, 1, 0]);
    const bad = document.createElement('div');
    Object.assign(bad, { animate() { throw new TypeError('bad timing'); } });
    expect(() => animateContent(bad, 'rise')).toThrow('bad timing');
    a.dispose();
    expect(plays.map(p => p.mock.calls.length)).toEqual([1, 1, 1]);
});
