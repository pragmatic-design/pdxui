// @vitest-environment node
import { expect, it, vi } from 'vitest';
import { createAudioCue } from '../src/browser/audio-cue';
import { useStorage } from '../src/browser/storage';
import { useIdle } from '../src/browser/idle';
import { useOnline } from '../src/browser/online';
import { useClipboard, writeClipboard } from '../src/component/clipboard';

it('server requests own their preferences and have no browser clipboard', async () => {
    const cue = createAudioCue('/done.wav');
    cue.setEnabled(true);
    expect(await cue.play()).toBe(false);
    cue.dispose();
    const first = useStorage('language', 'en');
    first.set('it');
    expect(useStorage('language', 'en')()).toBe('en');
    expect(useOnline()()).toBe(true);
    const idle = useIdle({ after: 5000 });
    expect(idle.msRemaining()).toBe(5000);
    expect(idle.isIdle()).toBe(false);
    idle.dispose();
    const clear = vi.fn();
    await expect(writeClipboard('note')).rejects.toThrow('Clipboard unavailable');
    const clipboard = useClipboard();
    expect(clipboard.isSupported).toBe(false);
    await clipboard.cut('stay', clear);
    expect(clear).not.toHaveBeenCalled();
});
