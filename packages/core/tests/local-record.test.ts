// @vitest-environment node
import { afterEach, expect, it, vi } from 'vitest';
import { createLocalRecord } from '../src/browser/local-record';

const valid = (v: unknown): v is { name: string } =>
    typeof v === 'object' && v !== null && 'name' in v && typeof v.name === 'string';
const handle = () => createLocalRecord('board', valid);

function browser() {
    const data = new Map<string, string>();
    const storage = {
        getItem: (k: string) => data.get(k) ?? null,
        setItem: (k: string, value: string) => data.set(k, value),
        removeItem: (k: string) => data.delete(k),
    };
    vi.stubGlobal('window', { localStorage: storage, navigator: { locks: {
        request: async (_key: string, run: () => void) => run(),
    } } });
    return { data, storage };
}

afterEach(() => vi.unstubAllGlobals());

it('does not access browser services during setup or claim success without storage', async () => {
    const record = handle();
    expect(record.load()).toEqual({ ok: false, reason: 'unavailable' });
    await expect(record.save({ name: 'one' })).resolves.toEqual({ ok: false, reason: 'unavailable' });
});

it('refuses to overwrite or delete a newer version, even if its contents returned to the old value', async () => {
    browser();
    const a = handle();
    const b = handle();
    expect(a.load()).toEqual({ ok: true, value: null });
    expect(await a.save({ name: 'one' })).toEqual({ ok: true });
    expect(b.load()).toEqual({ ok: true, value: { name: 'one' } });
    await a.save({ name: 'two' });
    await a.save({ name: 'one' });
    expect(await b.save({ name: 'mine' })).toEqual({ ok: false, reason: 'conflict' });
    expect(await b.remove()).toEqual({ ok: false, reason: 'conflict' });
    expect(b.load()).toEqual({ ok: true, value: { name: 'one' } });
    expect(await b.remove()).toEqual({ ok: true });
    expect(a.load()).toEqual({ ok: true, value: null });
});

it('preserves unread, damaged and incompatible records', async () => {
    const { data } = browser();
    for (const raw of ['{', 'null', '{"revision":"v1","value":{"name":false}}']) {
        const a = handle();
        data.set('board', raw);
        expect(a.load()).toEqual({ ok: false, reason: 'invalid' });
        expect((await a.save({ name: 'fallback' })).ok).toBe(false);
        expect(data.get('board')).toBe(raw);
    }
});

it('a quota error keeps the previous revision available for retry', async () => {
    const { storage } = browser();
    const record = handle();
    record.load();
    vi.spyOn(storage, 'setItem').mockImplementationOnce(() => { throw new Error('full'); });
    expect(await record.save({ name: 'one' })).toEqual({ ok: false, reason: 'unavailable' });
    expect(await record.save({ name: 'two' })).toEqual({ ok: true });
    expect(handle().load()).toEqual({ ok: true, value: { name: 'two' } });
});

it('a missing lock service never silently falls back to an unconditional write', async () => {
    const { data, storage } = browser();
    vi.stubGlobal('window', { localStorage: storage, navigator: {} });
    const record = handle();
    record.load();
    expect(await record.save({ name: 'lost' })).toEqual({ ok: false, reason: 'unavailable' });
    expect(data.size).toBe(0);
});

it('a malformed save cannot act as a request to delete the record', async () => {
    browser();
    const record = handle();
    record.load();
    await record.save({ name: 'one' });
    expect(await record.save(JSON.parse('null'))).toEqual({ ok: false, reason: 'invalid' });
    expect(handle().load()).toEqual({ ok: true, value: { name: 'one' } });
});
