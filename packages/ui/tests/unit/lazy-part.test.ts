// The library's lazy part (shared/lazy-part.ts): a chunk a component loads once, on a gesture or
// while the browser is idle, and says so on the page when it cannot.
import { describe, it, expect, vi } from 'vitest';
import { lazyPart, loadError, prefetchPart } from '../../src/shared/lazy-part';
import { settlePrefetches } from '../../src/shared/lazy-tags';

describe('lazyPart', () => {
    it('loads its module once, however many ask, and hands it out once it is in', async () => {
        const importer = vi.fn(async () => ({ open: 1 }));
        const part = lazyPart(importer);
        expect(part.loaded).toBeNull();
        const [a, b] = await Promise.all([part.load(), part.load()]);
        expect(a).toBe(b);
        expect(importer).toHaveBeenCalledTimes(1);
        expect(part.loaded).toBe(a);
    });

    it('forgets a load that failed, so the next gesture asks again', async () => {
        const importer = vi.fn<() => Promise<{ open: number }>>()
            .mockRejectedValueOnce(new Error('offline'))
            .mockResolvedValueOnce({ open: 1 });
        const part = lazyPart(importer);
        await expect(part.load()).rejects.toThrow('offline');
        expect(part.loaded).toBeNull();
        await expect(part.load()).resolves.toEqual({ open: 1 });
        expect(importer).toHaveBeenCalledTimes(2);
    });
});

describe('prefetchPart', () => {
    it('asks for the part at idle for a host in the page, and not for one that left it', async () => {
        const kept = vi.fn(async () => ({}));
        const left = vi.fn(async () => ({}));
        const inPage = document.body.appendChild(document.createElement('div'));
        const gone = document.createElement('div');
        prefetchPart(lazyPart(kept), inPage);
        prefetchPart(lazyPart(left), gone);
        await settlePrefetches();
        expect(kept).toHaveBeenCalledTimes(1);
        expect(left).not.toHaveBeenCalled();
        inPage.remove();
    });

    it('asks nothing for a part that is already in', async () => {
        const importer = vi.fn(async () => ({}));
        const part = lazyPart(importer);
        await part.load();
        prefetchPart(part, document.body);
        await settlePrefetches();
        expect(importer).toHaveBeenCalledTimes(1);
    });
});

describe('loadError', () => {
    it('is pdx-load-error, heard on the page with the error', () => {
        const anchor = document.body.appendChild(document.createElement('div'));
        const heard = vi.fn();
        document.addEventListener('pdx-load-error', heard);
        const error = new Error('offline');
        loadError(anchor, error);
        document.removeEventListener('pdx-load-error', heard);
        anchor.remove();
        expect(heard).toHaveBeenCalledTimes(1);
        expect((heard.mock.calls[0][0] as CustomEvent<{ error: unknown }>).detail.error).toBe(error);
    });
});
