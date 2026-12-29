import { expect, it, vi } from 'vitest';
import { animateSequence } from '../src/renderer/motion';

function fixture() {
    const media = Object.assign(new EventTarget(), { matches: false });
    const target = document.createElement('span');
    const animate = vi.fn(() => {
        const handle = new EventTarget();
        return Object.assign(handle, {
            currentTime: 0, playbackRate: 1, play: vi.fn(), pause: vi.fn(), reverse: vi.fn(),
            cancel: vi.fn(() => handle.dispatchEvent(new Event('cancel'))),
        });
    });
    Object.assign(target, { animate });
    Object.defineProperty(target, 'ownerDocument', { value: { defaultView: { matchMedia: () => media } } });
    return { target, animate, media };
}

it('aligns parallel and overlapping clips to one reversible time range', async () => {
    const { target, animate } = fixture();
    const frames = [{ opacity: 0 }, { opacity: 1 }];
    const player = animateSequence([
        { target, frames, duration: 300 },
        { target, frames, duration: 240, at: 0 },
        { target, frames, duration: 200, delay: -40 },
    ])!;
    expect(player.duration).toBe(400);
    expect(animate).toHaveBeenNthCalledWith(1, frames, expect.objectContaining({ delay: 0, endDelay: 100 }));
    expect(animate).toHaveBeenNthCalledWith(3, frames, expect.objectContaining({ delay: 200, endDelay: 0 }));
    const players = animate.mock.results.map(row => row.value);
    player.pause();
    player.seek(200);
    player.reverse();
    player.play();
    for (const native of players) {
        expect(native.currentTime).toBe(200);
        expect(native.reverse).toHaveBeenCalledOnce();
        expect(native.pause).toHaveBeenCalledOnce();
        expect(native.play).toHaveBeenCalledOnce();
        native.dispatchEvent(new Event('finish'));
    }
    await expect(player.finished).resolves.toBe('finished');
    player.cancel();
    for (const native of players) expect(native.cancel).toHaveBeenCalledOnce();
});

it('skips unsupported motion and releases the whole group on preference changes', async () => {
    const { target, animate, media } = fixture();
    const steps = [{ target, frames: [], duration: 100 }];
    expect(animateSequence([])).toBeNull();
    media.matches = true;
    expect(animateSequence(steps)).toBeNull();
    media.matches = false;
    const player = animateSequence(steps, { reverse: true })!;
    const native = animate.mock.results[0].value;
    expect(native.currentTime).toBe(100);
    expect(native.playbackRate).toBe(-1);
    player.pause();
    media.matches = true;
    media.dispatchEvent(new Event('change'));
    await expect(player.finished).resolves.toBe('reduced');
    expect(native.cancel).toHaveBeenCalledOnce();
});

it('validates the timeline upfront and rolls back a partially started group', async () => {
    expect(animateSequence([{ target: document.createElement('i'), frames: [], duration: 0 }])).toBeNull();
    const { target, animate } = fixture();
    const step = { target, frames: [], duration: 100 };
    expect(() => animateSequence([step, { ...step, delay: -120 }])).toThrow(RangeError);
    expect(animate).not.toHaveBeenCalled();
    const bad = document.createElement('div');
    Object.assign(bad, { animate() { throw new Error('Invalid frames'); } });
    expect(() => animateSequence([step, { ...step, target: bad }])).toThrow('Invalid frames');
    expect(animate.mock.results[0].value.cancel).toHaveBeenCalledOnce();
    const player = animateSequence([step, step])!;
    animate.mock.results[1].value.cancel();
    await expect(player.finished).resolves.toBe('cancelled');
    expect(animate.mock.results[2].value.cancel).toHaveBeenCalledOnce();
});

it('counts iterations before positioning the next clip and aligns shorter tracks', () => {
    const { target, animate } = fixture();
    const step = { target, frames: [], duration: 300 };
    for (const iterations of [-1, Infinity, NaN]) {
        expect(() => animateSequence([step, { ...step, iterations }])).toThrow(RangeError);
    }
    expect(animate).not.toHaveBeenCalled();
    const player = animateSequence([
        { ...step, iterations: 2, direction: 'alternate', delay: 50 },
        { ...step, iterations: 1.5 },
        { ...step, at: 0 },
    ])!;
    expect(player.duration).toBe(1100);
    expect(animate).toHaveBeenNthCalledWith(1, [], expect.objectContaining({ iterations: 2, direction: 'alternate', endDelay: 450 }));
    expect(animate).toHaveBeenNthCalledWith(2, [], expect.objectContaining({ delay: 650, endDelay: 0 }));
    expect(animate).toHaveBeenNthCalledWith(3, [], expect.objectContaining({ endDelay: 800 }));
    player.pause();
    player.seek(750);
    expect(player.currentTime).toBe(750);
    player.cancel();
    expect(player.currentTime).toBeNull();
});
