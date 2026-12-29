import { signal } from '../reactivity/signal';
import type { ReadonlySignal } from '../utils/types';

/** Half-open interval [start, end), matching Blob.slice. */
export interface TransferRange {
    readonly start: number;
    readonly end: number;
    readonly total: number;
    readonly signal: AbortSignal;
}

export interface ChunkTransfer {
    /** First byte still missing at the destination. */
    readonly loaded: ReadonlySignal<number>;
    /** Return the next confirmed offset after each write. Abort, await settlement, then run again to resume. */
    run(write: (range: TransferRange) => Promise<number>, signal?: AbortSignal): Promise<void>;
}

/**
 * Transfer one version of a file in order. Only restore an offset confirmed by
 * the destination. A failed or interrupted chunk may be repeated, so writes
 * must be idempotent by file version and offset. The caller owns cancellation.
 */
export function createChunkTransfer(total: number, options: { offset?: number; chunkSize?: number } = {}): ChunkTransfer {
    const { offset = 0, chunkSize = 1024 * 1024 } = options;
    if (!Number.isSafeInteger(total) || !Number.isSafeInteger(offset) || offset < 0 || offset > total ||
        !Number.isSafeInteger(chunkSize) || chunkSize < 1) throw new RangeError('Invalid transfer bounds');
    const loaded = signal(offset);
    let running = false;
    return {
        loaded,
        async run(write, owner = new AbortController().signal) {
            if (running) throw new Error('Transfer already running');
            running = true;
            try {
                owner.throwIfAborted();
                while (loaded.peek() < total) {
                    const start = loaded.peek();
                    const end = Math.min(start + chunkSize, total);
                    owner.throwIfAborted();
                    const confirmed = await write({ start, end, total, signal: owner });
                    owner.throwIfAborted();
                    if (confirmed !== end) throw new Error('Unexpected transfer acknowledgement');
                    loaded.set(end);
                }
            } finally {
                running = false;
            }
        },
    };
}

/**
 * Read one HTTP range of a known file. The endpoint must expose a strong
 * ETag, Content-Range and identity bytes. Restart with fresh metadata on
 * version change. Never append a full 200 response to a partial file.
 */
export async function readByteRange(url: string, range: TransferRange, etag: string): Promise<Blob> {
    if (!/^"[^"\s]*"$/.test(etag)) throw new TypeError('Expected a strong ETag');
    const { start, end, total, signal } = range;
    const span = start + '-' + (end - 1);
    const response = await fetch(url, { signal, headers: { Range: 'bytes=' + span, 'If-Range': etag } });
    const encoding = response.headers.get('Content-Encoding');
    if (response.status !== 206 || response.headers.get('ETag') !== etag ||
        response.headers.get('Content-Range') !== 'bytes ' + span + '/' + total ||
        (encoding && encoding.toLowerCase() !== 'identity')) {
        await response.body?.cancel();
        throw new Error('Unexpected byte range response');
    }
    const chunk = await response.blob();
    if (chunk.size !== end - start) throw new Error('Unexpected byte range length');
    return chunk;
}
