import { afterEach, expect, it, vi } from 'vitest';
import { collectDisposers, createAudioCue } from '../src/index';

function browser() {
    const play = vi.fn(() => Promise.resolve());
    const pause = vi.fn();
    const load = vi.fn();
    const removeAttribute = vi.fn();
    const players: object[] = [];
    vi.stubGlobal('Audio', class {
        play = play;
        pause = pause;
        load = load;
        removeAttribute = removeAttribute;
        currentTime = 0;
        constructor(public src: string) { players.push(this); }
    });
    return { players, play, pause, load, removeAttribute };
}

afterEach(() => vi.unstubAllGlobals());

it('does no work before opt-in and reuses the same player across gestures', async () => {
    const { players, play } = browser();
    const cue = createAudioCue('/done.wav');
    expect(await cue.play()).toBe(false);
    expect(players).toEqual([]);
    cue.setEnabled(true);
    expect(players).toEqual([]);
    const first = cue.play();
    expect(play).toHaveBeenCalledOnce();
    expect(await first).toBe(true);
    expect(await cue.play()).toBe(true);
    expect(players).toHaveLength(1);
    expect(players[0]).toMatchObject({ src: '/done.wav' });
    cue.stop();
    expect(await cue.play()).toBe(true);
    cue.dispose();
    cue.setEnabled(true);
    expect(await cue.play()).toBe(false);
});

it('stops a pending cue on revocation and isolates scopes and retries', async () => {
    const { play, pause } = browser();
    let finish!: () => void;
    play.mockImplementationOnce(() => new Promise<void>(resolve => { finish = resolve; }));
    const a = createAudioCue('/one.wav');
    const b = createAudioCue('/two.wav');
    a.setEnabled(true);
    const late = a.play();
    a.setEnabled(false);
    expect(pause).toHaveBeenCalledOnce();
    finish();
    expect(await late).toBe(false);
    expect(await b.play()).toBe(false);
    b.setEnabled(true);
    play.mockRejectedValueOnce(new Error('blocked'));
    expect(await b.play()).toBe(false);
    expect(await b.play()).toBe(true);
    a.dispose();
    b.dispose();
});

it('releases the local file and resets the element once on teardown', async () => {
    const { load, removeAttribute } = browser();
    const createObjectURL = vi.fn(() => 'blob:cue');
    const revokeObjectURL = vi.fn();
    vi.stubGlobal('URL', { createObjectURL, revokeObjectURL });
    const [cue, release] = collectDisposers(() => createAudioCue(new Blob(['test'])));
    cue.setEnabled(true);
    expect(await cue.play()).toBe(true);
    release();
    cue.dispose();
    expect(removeAttribute).toHaveBeenCalledWith('src');
    expect(load).toHaveBeenCalledOnce();
    expect(revokeObjectURL).toHaveBeenCalledExactlyOnceWith('blob:cue');
    expect(await cue.play()).toBe(false);
});

it('handles missing browser media, invalid sources and interrupted playback', async () => {
    vi.stubGlobal('Audio', undefined);
    const cue = createAudioCue('/a');
    cue.setEnabled(true);
    expect(await cue.play()).toBe(false);
    const { play } = browser();
    play.mockImplementationOnce(() => { throw new Error('unsupported'); });
    expect(await cue.play()).toBe(false);
    const later = cue.play();
    cue.stop();
    expect(await later).toBe(false);
    cue.dispose();
});
