// @vitest-environment node
import { expect, it, vi } from 'vitest';
import { createRevisionFeed, offlineMiddleware, OfflineError } from '../src/index';

it('accepts only strictly newer snapshots in each request without a DOM', () => {
    const a = createRevisionFeed(0, 'draft');
    const b = createRevisionFeed(0, 'other');
    expect(a.accept(3, 'confirmed')).toBe(true);
    for (const n of [3, 1, NaN, Infinity, 4.5, Number.MAX_SAFE_INTEGER + 1]) {
        expect(a.accept(n, 'ignored')).toBe(false);
    }
    expect(a.current()).toEqual({ revision: 3, value: 'confirmed' });
    expect(b.current().revision).toBe(0);
    expect(() => createRevisionFeed(-1, null)).toThrow(RangeError);
});

it('detaches once, isolates transport failures and ignores even newer stale callbacks', () => {
    const feed = createRevisionFeed(1, 'one');
    const close = vi.fn();
    const other = vi.fn();
    let deliver!: (id: number, value: string) => boolean;
    const stop = feed.connect(accept => { deliver = accept; return close; });
    expect(deliver(2, 'two')).toBe(true);
    expect(() => feed.connect(() => { throw new Error('offline'); })).toThrow('offline');
    expect(close).toHaveBeenCalledOnce();
    feed.connect(accept => { accept(3, 'three'); return other; });
    stop();
    expect(deliver(10, 'late')).toBe(false);
    expect(other).not.toHaveBeenCalled();
    feed.dispose();
    feed.dispose();
    expect(feed.accept(4, 'four')).toBe(false);
    expect(other).toHaveBeenCalledOnce();
    expect(feed.current()).toEqual({ revision: 3, value: 'three' });
});

it('releases a connection disposed while it synchronously delivers its first update', () => {
    const feed = createRevisionFeed(0, null);
    const close = vi.fn();
    feed.connect(() => { feed.dispose(); return close; });
    expect(close).toHaveBeenCalledOnce();
    const start = vi.fn();
    feed.connect(start);
    expect(start).not.toHaveBeenCalled();
});

it('shows only detached public queue data and resumes in FIFO order without a browser', async () => {
    let reachable = false;
    const owner = new AbortController();
    const offline = offlineMiddleware({ isOnline: () => reachable, signal: owner.signal });
    const first = { method: 'PUT' as const, url: '/tickets/1', headers: { authorization: 'private' }, meta: { trace: () => 'private' }, body: { title: 'first' } };
    const sent: string[] = [];
    const next = vi.fn(async (request: { url: string }) => {
        sent.push(request.url);
        return { status: 200, ok: true, statusText: 'OK', data: null, headers: new Headers(), url: request.url };
    });
    await expect(offline({ ...first, body: { notCloneable: () => 1 } }, next)).rejects.toMatchObject({ name: 'DataCloneError' });
    expect(await offline.pending()).toEqual([]);
    await expect(offline(first, next)).rejects.toBeInstanceOf(OfflineError);
    const [item] = await offline.pending();
    expect(item).toEqual({ method: 'PUT', url: first.url, body: first.body, timestamp: expect.any(Number) });
    (item.body as { title: string }).title = 'mutated';
    expect((await offline.pending())[0].body).toEqual({ title: 'first' });
    await expect(offline({ ...first, url: '/tickets/2' }, next)).rejects.toBeInstanceOf(OfflineError);
    reachable = true;
    await offline({ ...first, method: 'GET' }, next);
    expect(next).toHaveBeenCalledTimes(3);
    expect(sent).toEqual([first.url, '/tickets/2', first.url]);
    expect(await offline.pending()).toEqual([]);
    owner.abort();
    await expect(offline.pending()).rejects.toMatchObject({ name: 'AbortError' });
});
