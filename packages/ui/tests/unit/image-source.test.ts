import { afterEach, expect, it, vi } from 'vitest';
import { cleanup } from './helpers';
import '../../src/image/pdx-image.pdx';

const frame = () => new Promise<void>(resolve => requestAnimationFrame(() => resolve()));

async function mount(props: Record<string, unknown> = {}) {
    const host = Object.assign(document.createElement('pdx-image'), { src: '/first.png', authSrc: '', lazy: false }, props);
    document.body.appendChild(host);
    await frame();
    return host;
}

afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
});

it('a new source recovers after failure and removes the fallback image', async () => {
    const host = await mount({ fallback: '/backup.png' });
    host.querySelector('img')!.dispatchEvent(new Event('error'));
    expect(host.querySelectorAll('img')).toHaveLength(2);
    host.src = '/second.png';
    await frame();
    expect(host.querySelectorAll('img')).toHaveLength(1);
    expect(host.querySelector('img')!.getAttribute('src')).toBe('/second.png');
    expect(host.querySelector('img')!.style.display).not.toBe('none');
    host.src = '';
    await frame();
    expect(host.querySelector('img')!.hasAttribute('src')).toBe(false);
});

it('does not start a lazy request on an unrelated update, even after changing src', async () => {
    let intersect!: () => void;
    vi.stubGlobal('IntersectionObserver', class {
        constructor(cb: (entries: { isIntersecting: boolean }[]) => void) {
            intersect = () => cb([{ isIntersecting: true }]);
        }
        observe() {}
        disconnect() {}
    });
    const load = vi.fn(() => new Promise<Blob>(() => {}));
    const host = await mount({ lazy: true, fetchFn: load });
    Object.assign(host, { alt: 'Photo', src: '/second.png' });
    await frame();
    expect(load).not.toHaveBeenCalled();
    intersect();
    expect(load).toHaveBeenCalledExactlyOnceWith('/second.png');
    Object.assign(host, { alt: 'New caption' });
    await frame();
    expect(load).toHaveBeenCalledTimes(1);
});

it('only the current authenticated source may publish an object URL or a failure', async () => {
    const pending = new Map<string, { resolve: (value: Blob) => void; reject: () => void }>();
    const fetchFn = (url: string) => new Promise<Blob>((resolve, reject) => pending.set(url, { resolve, reject }));
    const create = vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:current');
    const revoke = vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => undefined);
    const host = await mount({ authSrc: '/a', fetchFn });
    const errors = vi.fn();
    host.addEventListener('pdx-error', errors);
    host.authSrc = '/b';
    await frame();
    host.authSrc = '/c';
    await frame();
    expect([...pending.keys()]).toEqual(['/a', '/b', '/c']);
    pending.get('/c')!.resolve(new Blob(['current']));
    await frame();
    pending.get('/b')!.reject();
    pending.get('/a')!.resolve(new Blob(['stale']));
    await frame();
    expect(errors).not.toHaveBeenCalled();
    expect(create).toHaveBeenCalledTimes(1);
    expect(host.querySelector('img')!.src).toBe('blob:current');
    host.authSrc = '/d';
    await frame();
    expect(revoke).toHaveBeenCalledExactlyOnceWith('blob:current');
    expect(pending.has('/d')).toBe(true);
    host.remove();
    pending.get('/d')!.resolve(new Blob(['late']));
    await frame();
    expect(create).toHaveBeenCalledTimes(1);
});

it('aborts the native authenticated request on replacement and removal', async () => {
    const signals: AbortSignal[] = [];
    vi.stubGlobal('fetch', vi.fn((_url: string, init: RequestInit) => {
        signals.push(init.signal!);
        return new Promise<Response>((_, reject) => {
            init.signal!.addEventListener('abort', () => reject(new Error('aborted')), { once: true });
        });
    }));
    const host = await mount({ authSrc: '/a' });
    const error = vi.fn();
    host.addEventListener('pdx-error', error);
    host.authSrc = '/b';
    await frame();
    expect(signals.map(signal => signal.aborted)).toEqual([true, false]);
    host.remove();
    await frame();
    expect(signals[1].aborted).toBe(true);
    expect(error).not.toHaveBeenCalled();
});
