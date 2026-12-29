import { expect, it, vi } from 'vitest';
import { createOptionsSource, type SelectOption } from '../src/data/options-source';

const data = [{ label: 'New', value: 1 }];

it('retries a synchronous loader failure', async () => {
    const loader = vi.fn(async () => data).mockImplementationOnce(() => { throw new Error('offline'); });
    const source = createOptionsSource(loader);
    await expect(source.load()).rejects.toThrow('offline');
    expect(source.loading()).toBe(false);
    await expect(source.load()).resolves.toBe(data);
});

it.each([true, false])('only the latest request publishes to the cache (old settles first: %s)', async first => {
    const replies: ((value: SelectOption[]) => void)[] = [];
    const source = createOptionsSource(() => new Promise(resolve => replies.push(resolve)));
    const old = source.load();
    expect(source.load()).toBe(old);
    const fresh = source.reload();
    if (first) {
        replies[0]([]);
        await old;
        expect(source.loading()).toBe(true);
        expect(source.load()).toBe(fresh);
    }
    replies[1](data);
    await fresh;
    expect(source.loading()).toBe(false);
    if (!first) {
        replies[0]([]);
        await old;
    }
    expect(source.peek()).toBe(data);
    expect(await source.load()).toBe(data);
});
