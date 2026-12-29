import { afterEach, expect, it, vi } from 'vitest';
import { collectDisposers, createDictation } from '../src/index';
import type { DictationRequest } from '../src/index';

function browser(prefixed = false) {
    class Engine {
        lang = '';
        continuous = false;
        interimResults = false;
        start = vi.fn();
        stop = vi.fn();
        abort = vi.fn();
        onresult: ((event: { results: unknown[] }) => void) | null = null;
        onerror: ((event: { error: string }) => void) | null = null;
        onend: (() => void) | null = null;
        constructor() { engines.push(this); }
    }
    const engines: Engine[] = [];
    vi.stubGlobal('SpeechRecognition', prefixed ? undefined : Engine);
    vi.stubGlobal('webkitSpeechRecognition', prefixed ? Engine : undefined);
    return engines;
}

const segment = (transcript: string, isFinal = false) => ({ 0: { transcript }, isFinal });
afterEach(() => vi.unstubAllGlobals());

it.each([false, true])('defers recognition and replaces or removes interim segments, prefixed=%s', async prefixed => {
    const engines = browser(prefixed);
    const voice = createDictation();
    expect(engines).toHaveLength(0);
    const turn = voice.start({ language: 'it-IT', continuous: true });
    expect(voice.state()).toBe('listening');
    expect(await voice.start()).toBeNull();
    expect(engines).toHaveLength(1);
    const engine = engines[0];
    expect(engine).toMatchObject({ lang: 'it-IT', continuous: true, interimResults: true });
    expect(engine.start).toHaveBeenCalledOnce();
    const prefix = segment('Ciao ', true);
    engine.onresult!({ results: [prefix, segment('casa')] });
    expect(voice.text()).toBe('Ciao ');
    expect(voice.interim()).toBe('casa');
    engine.onresult!({ results: [prefix, segment('cara')] });
    expect(voice.interim()).toBe('cara');
    engine.onresult!({ results: [prefix] });
    expect(voice.interim()).toBe('');
    voice.stop();
    voice.stop();
    expect(voice.state()).toBe('stopping');
    expect(engine.stop).toHaveBeenCalledOnce();
    engine.onresult!({ results: [prefix, segment('Sara', true), segment('?')] });
    engine.onend!();
    expect(await turn).toBe('Ciao Sara');
    expect(voice.state()).toBe('complete');
    expect(voice.interim()).toBe('');
    expect(engine.abort).not.toHaveBeenCalled();
    expect(engine.onresult).toBeNull();
});

it('cancels while stopping, ignores late callbacks and releases only the owned session', async () => {
    const engines = browser();
    const [voice, release] = collectDisposers(() => createDictation());
    const first = voice.start();
    const stale = engines[0].onresult!;
    const end = engines[0].onend!;
    voice.stop();
    voice.cancel();
    expect(await first).toBeNull();
    expect(voice.state()).toBe('idle');
    expect(engines[0].abort).toHaveBeenCalledOnce();
    const second = voice.start();
    stale({ results: [segment('wrong', true)] });
    end();
    expect(voice.text()).toBe('');
    expect(voice.state()).toBe('listening');
    release();
    expect(await second).toBeNull();
    expect(engines[1].abort).toHaveBeenCalledOnce();
    expect(await voice.start()).toBeNull();
    expect(engines).toHaveLength(2);
});

it('works without speech APIs and reports unavailable recognition without requesting access', async () => {
    vi.stubGlobal('SpeechRecognition', undefined);
    vi.stubGlobal('webkitSpeechRecognition', undefined);
    const voice = createDictation();
    expect(await voice.start()).toBeNull();
    expect(voice.error()).toBe('unsupported');
    expect(voice.state()).toBe('failed');
});

it('does not publish interim speech on failure, silence or denial and permits explicit retries', async () => {
    const engines = browser();
    const voice = createDictation();
    const first = voice.start();
    engines[0].onresult!({ results: [segment('private')] });
    engines[0].onerror!({ error: 'not-allowed' });
    expect(await first).toBeNull();
    expect(voice.error()).toBe('not-allowed');
    expect(voice.interim()).toBe('');
    const second = voice.start();
    expect(voice.error()).toBeNull();
    engines[1].onresult!({ results: [segment('not final')] });
    engines[1].onend!();
    expect(await second).toBeNull();
    expect(voice.error()).toBe('no-speech');
    const third = voice.start();
    engines[2].onresult!({ results: [segment('retry', true)] });
    engines[2].onend!();
    expect(await third).toBe('retry');
});

it('accepts a custom provider and distinguishes finishing from aborting', async () => {
    const requests: DictationRequest[] = [];
    const voice = createDictation(request => {
        requests.push(request);
        request.result('', 'partial');
        return () => {
            request.result('finished');
            request.end();
        };
    });
    const first = voice.start({ language: 'de-DE' });
    expect(requests[0].language).toBe('de-DE');
    voice.cancel();
    expect(requests[0].signal.aborted).toBe(true);
    expect(await first).toBeNull();
    const second = voice.start();
    requests[0].fail('network');
    voice.stop();
    expect(await second).toBe('finished');
    expect(voice.error()).toBeNull();
});

it('handles synchronous provider completion, start failure and stop failure', async () => {
    const voice = createDictation(request => {
        request.result('ok');
        request.end();
        return vi.fn();
    });
    expect(await voice.start()).toBe('ok');
    const refused = createDictation(() => { throw new DOMException('Denied', 'NotAllowedError'); });
    expect(await refused.start()).toBeNull();
    expect(refused.error()).toBe('not-allowed');
    const cancel = vi.fn();
    const broken = createDictation(request => {
        request.signal.addEventListener('abort', cancel);
        return () => { throw Error('Disconnected'); };
    });
    const failed = broken.start();
    broken.stop();
    expect(await failed).toBeNull();
    expect(cancel).toHaveBeenCalledOnce();
    expect(broken.error()).toBe('failed');
});
