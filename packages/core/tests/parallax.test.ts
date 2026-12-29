import { afterEach, expect, it, vi } from 'vitest';
import { applyParallax, parallax } from '../src/renderer/parallax';
import { attach } from '../src/renderer/attach';
import { collectDisposers, signal } from '../src/reactivity/signal';

function scene() {
    const frame = document.createElement('section');
    const a = document.createElement('div'), b = document.createElement('div');
    frame.append(a, b);
    document.body.append(frame);
    const timelines: unknown[] = [];
    vi.stubGlobal('ViewTimeline', class {
        constructor(options: unknown) { timelines.push(options); }
    });
    const media = Object.assign(new EventTarget(), { matches: false });
    vi.spyOn(window, 'matchMedia').mockReturnValue(media as MediaQueryList);
    const players: { cancel: ReturnType<typeof vi.fn> }[] = [];
    const play = vi.fn((_frames: Keyframe[], _options: KeyframeAnimationOptions) => {
        const player = { cancel: vi.fn() };
        players.push(player);
        return player;
    });
    Object.assign(a, { animate: play });
    Object.assign(b, { animate: play });
    return { frame, a, b, media, timelines, players, play };
}

it('waits for delayed insertion and can be disposed while detached', async () => {
    const { frame, a, b, play, players } = scene();
    frame.remove();
    const release = applyParallax(a, 10);
    const cancel = applyParallax(b, 10);
    await Promise.resolve();
    cancel();
    document.body.append(frame);
    await vi.waitFor(() => expect(play).toHaveBeenCalledOnce());
    release();
    expect(players[0].cancel).toHaveBeenCalledOnce();
});

afterEach(() => {
    document.body.replaceChildren();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
});

it('shares the stable parent timeline and clamps signed travel to the requested interval', () => {
    const { frame, a, b, timelines, players, play } = scene();
    const first = applyParallax(a, 20);
    const second = applyParallax(b, { distance: -60, axis: 'x', start: .1, end: .75 });
    expect(timelines).toEqual([{ subject: frame, axis: 'y', inset: '0px' }]);
    expect(play.mock.calls[0][1].timeline).toBe(play.mock.calls[1][1].timeline);
    expect(play.mock.calls[1][1].fill).toBe('both');
    expect(play.mock.calls[0][0]).toEqual([{ translate: '0 -10px', offset: 0 }, { translate: '0 10px', offset: 1 }]);
    expect(play.mock.calls[1][0]).toEqual([
        { translate: '30px 0', offset: 0 }, { translate: '30px 0', offset: .1 },
        { translate: '-30px 0', offset: .75 }, { translate: '-30px 0', offset: 1 },
    ]);
    first();
    first();
    expect(players.map(p => p.cancel.mock.calls.length)).toEqual([1, 0]);
    second();
    expect(players[1].cancel).toHaveBeenCalledOnce();
});

it('starts static with reduced motion, restores on preference changes and releases its listener', () => {
    const { a, media, players } = scene();
    media.matches = true;
    const stop = applyParallax(a, 36);
    expect(players).toHaveLength(0);
    const reduce = (matches: boolean) => {
        media.matches = matches;
        media.dispatchEvent(new Event('change'));
    };
    reduce(false);
    expect(players).toHaveLength(1);
    reduce(true);
    expect(players[0].cancel).toHaveBeenCalledOnce();
    stop();
    reduce(false);
    expect(players).toHaveLength(1);
});

it('owns playback through reactive change, disabling and unmount', () => {
    const { a, players } = scene();
    const distance = signal(30);
    const [, stop] = collectDisposers(() => attach(a, parallax, distance));
    distance.set(0);
    expect(players[0].cancel).toHaveBeenCalledOnce();
    expect(players).toHaveLength(1);
    distance.set(-10);
    stop();
    expect(players[1].cancel).toHaveBeenCalledOnce();
});

it('rejects invalid numbers and ranges before starting any animation', () => {
    const { a, timelines } = scene();
    for (const bad of [NaN, Infinity, { distance: 4, start: -.1 }, { distance: 2, end: 1.1 }, { distance: 5, start: .7, end: .7 }]) {
        expect(() => applyParallax(a, bad)).toThrow(RangeError);
    }
    expect(timelines).toHaveLength(0);
});
