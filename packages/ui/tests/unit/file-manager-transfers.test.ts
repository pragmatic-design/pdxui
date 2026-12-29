import { expect, it, vi } from 'vitest';
import { modifiedLabel } from '../../src/file-manager/file-manager-entries';
import { createFolderStore } from '../../src/file-manager/file-manager-store';
import { uploadAll } from '../../src/file-manager/file-manager-batch';
import { createMemoryFileProvider } from '../../src/shared/memory-file-provider';

it('bounds concurrent sends and drops waiting files when the session ends', async () => {
    const base = createMemoryFileProvider();
    const session = new AbortController();
    const started: string[] = [];
    const files = ['a', 'b', 'c'].map(name => new File(['x'], name));
    const batch = uploadAll({
        ...base,
        async upload(path, file) {
            started.push(file.name);
            await Promise.resolve();
            session.abort();
            return base.upload(path, file);
        },
    }, '/', files, vi.fn(), session.signal, 1);
    await expect(batch).rejects.toMatchObject({ name: 'AbortError' });
    expect(started).toEqual(['a']);
});

it('reports byte-weighted progress once per percentage, including empty files', async () => {
    const base = createMemoryFileProvider();
    const seen: number[] = [];
    await uploadAll({
        ...base,
        async upload(path, file, options) {
            for (const loaded of [1, 1, 0, file.size, file.size + 1]) {
                options?.onProgress?.({ loaded, total: file.size });
            }
            return base.upload(path, file);
        },
    }, '/', [new File(['a'], 'a.txt'), new File(['abc'], 'b.txt')], p => seen.push(p));
    expect(seen).toEqual([25, 50, 100]);
    seen.length = 0;
    await uploadAll(base, '/', [new File([], 'empty.txt')], p => seen.push(p));
    expect(seen).toEqual([100]);
});

it('a disconnected store drops late listings and mutation failures even if the same provider reconnects', async () => {
    const changed = vi.fn();
    const store = createFolderStore(changed);
    const provider = createMemoryFileProvider({ entries: [{ path: '/old.txt', content: 'old' }] });
    store.connect(provider);
    const listing = store.open('/');
    const pending = store.run(async () => { throw new Error('old refusal'); });
    store.connect(null);
    store.connect(provider);
    await Promise.all([listing, pending]);
    expect(changed).not.toHaveBeenCalled();
    expect(store.entries()).toEqual([]);
    expect(store.loading()).toBe(false);
    expect(store.error()).toBe('');
});

it('shares a date formatter across entries of a folder while respecting locale changes', () => {
    const file = { name: 'one.txt', path: '/one.txt', kind: 'file' as const, modified: '2025-03-16T12:00:00Z' };
    const formatter = Intl.DateTimeFormat;
    let count = 0;
    Intl.DateTimeFormat = new Proxy(formatter, {
        construct(target, args) {
            count++;
            return Reflect.construct(target, args);
        },
    });
    try {
        const first = modifiedLabel(file, 'it-IT');
        expect(modifiedLabel({ ...file, path: '/two.txt' }, 'it-IT')).toBe(first);
        expect(count).toBe(1);
        expect(modifiedLabel(file, 'en-US')).not.toBe(first);
        expect(count).toBe(2);
    } finally {
        Intl.DateTimeFormat = formatter;
    }
});
