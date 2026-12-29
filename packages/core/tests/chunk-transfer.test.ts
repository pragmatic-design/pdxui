// @vitest-environment node
import { expect, it, vi } from 'vitest';
import { createChunkTransfer, readByteRange } from '../src/http/chunk-transfer';

it('keeps only acknowledged upload bytes and refuses concurrent runs', async () => {
    const job = createChunkTransfer(7, { chunkSize: 3 });
    const owner = new AbortController();
    const starts: number[] = [];
    const first = job.run(async ({ start, end }) => {
        starts.push(start);
        if (start === 3) owner.abort();
        return end;
    }, owner.signal);
    await expect(job.run(vi.fn())).rejects.toThrow('already running');
    await expect(first).rejects.toMatchObject({ name: 'AbortError' });
    expect(job.loaded.peek()).toBe(3);
    await expect(job.run(async () => 7)).rejects.toThrow('acknowledgement');
    await job.run(async ({ start, end }) => { starts.push(start); return end; });
    expect(starts).toEqual([0, 3, 3, 6]);
    expect(job.loaded.peek()).toBe(7);
});

it('isolates owners, handles an empty file and validates persisted offsets', async () => {
    const send = vi.fn();
    await createChunkTransfer(0).run(send);
    const job = createChunkTransfer(9, { offset: 4 });
    await expect(job.run(send, AbortSignal.abort())).rejects.toMatchObject({ name: 'AbortError' });
    expect(send).not.toHaveBeenCalled();
    await job.run(async ({ start, end }) => { expect(start).toBe(4); return end; });
    expect(() => createChunkTransfer(2, { offset: 3 })).toThrow(RangeError);
    expect(() => createChunkTransfer(2, { chunkSize: 0 })).toThrow(RangeError);
    expect(() => createChunkTransfer(NaN)).toThrow(RangeError);
});

it('resumes an HTTP download after refusal and never appends another representation', async () => {
    const ranges: string[] = [];
    vi.stubGlobal('fetch', async (_url: string, init: RequestInit) => {
        const headers = new Headers(init.headers);
        const span = headers.get('Range')!;
        ranges.push(span);
        expect(headers.get('If-Range')).toBe('"v1"');
        if (ranges.length === 2) return new Response(null, { status: 503 });
        const first = span === 'bytes=0-2';
        return new Response(first ? 'abc' : 'de', { status: 206, headers: {
            'Content-Range': first ? 'bytes 0-2/5' : 'bytes 3-4/5',
            ETag: ranges.length === 3 ? '"v2"' : '"v1"',
        } });
    });
    try {
        const url = '/file';
        const job = createChunkTransfer(5, { chunkSize: 3 });
        const parts: Blob[] = [];
        const download = () => job.run(async range => {
            parts.push(await readByteRange(url, range, '"v1"'));
            return range.end;
        });
        await expect(download()).rejects.toThrow('range');
        await expect(download()).rejects.toThrow('range');
        await download();
        expect(ranges).toEqual(['bytes=0-2', 'bytes=3-4', 'bytes=3-4', 'bytes=3-4']);
        expect(await new Blob(parts).text()).toBe('abcde');
    } finally {
        vi.unstubAllGlobals();
    }
});

it('rejects weak validators, wrong boundaries, encodings and truncated responses', async () => {
    const range = { start: 0, end: 2, total: 3, signal: new AbortController().signal };
    const get = () => readByteRange('/file', range, '"v1"');
    const fetch = vi.fn();
    vi.stubGlobal('fetch', fetch);
    try {
        await expect(readByteRange('/file', range, 'W/"v1"')).rejects.toThrow('ETag');
        expect(fetch).not.toHaveBeenCalled();
        for (const [status, span, encoding, data] of [
            [200, '0-1', 'identity', 'ab'], [206, '1-2', 'identity', 'bc'],
            [206, '0-1', 'gzip', 'ab'], [206, '0-1', 'identity', 'a'],
        ] as const) {
            fetch.mockResolvedValueOnce(new Response(data, { status, headers: {
                ETag: '"v1"', 'Content-Range': 'bytes ' + span + '/3', 'Content-Encoding': encoding,
            } }));
            await expect(get()).rejects.toThrow('range');
        }
    } finally {
        vi.unstubAllGlobals();
    }
});
