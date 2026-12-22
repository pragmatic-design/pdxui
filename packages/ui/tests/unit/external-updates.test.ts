import { afterEach, expect, it, vi } from 'vitest';
import { arrayTransport, context, createDataSource, inject, provide } from '@pdxui/core';
import { cleanup } from './helpers';
import '../../src/provide/pdx-provide.pdx';
import '../../src/data-source/pdx-data-source.pdx';
import '../../src/masked-input/pdx-masked-input.pdx';
import '../../src/json-editor/pdx-json-editor.pdx';
import '../../src/relation-picker/pdx-relation-picker.pdx';
import '../../src/calendar/pdx-calendar.pdx';
import '../../src/date-picker/pdx-date-picker.pdx';

afterEach(cleanup);
const frame = () => new Promise<void>(resolve => requestAnimationFrame(() => resolve()));

function attach(name: string, props: Record<string, unknown>) {
    const host = Object.assign(document.createElement('pdx-' + name), props);
    document.body.append(host);
    return host;
}

it('restores the outer context on token removal and map replacement', async () => {
    const key = context<string>('name');
    provide(key, 'outer', document.body);
    const host = attach('provide', { token: key, value: 'inner' });
    const child = document.createElement('span');
    host.append(child);
    await frame();
    expect(inject(key, child)).toBe('inner');
    host.token = null;
    expect.soft(inject(key, child)).toBe('outer');
    host.values = new Map([[key, 'map']]);
    expect(inject(key, child)).toBe('map');
    host.values = new Map();
    expect(inject(key, child)).toBe('outer');
});

it('withdraws and disposes a removed source', async () => {
    const key = context<ReturnType<typeof createDataSource>>('rows');
    const host = attach('data-source', { token: key, data: [{ id: 1 }] });
    const child = document.createElement('span');
    host.append(child);
    await frame();
    const source = inject(key, child);
    const dispose = vi.spyOn(source, 'dispose');
    host.data = null;
    expect.soft(inject(key, child, null)).toBeNull();
    expect(dispose).toHaveBeenCalledOnce();
});

it('clears a mask from outside and accepts the next number', async () => {
    const host = attach('masked-input', { mask: 'phone', value: '5551234567' });
    await frame();
    const input = host.querySelector('input')!;
    expect(input.value).toContain('4567');
    host.value = '';
    expect(input.value).toBe('');
    input.value = '123';
    input.dispatchEvent(new Event('input'));
    expect(host.value).toBe('123');
});

it('can remove and restore the same JSON schema', async () => {
    const schema = { label: 'Config', fields: [{ k: 'name', label: 'Name', type: 'text' }] };
    const host = attach('json-editor', { schema, value: { name: 'Alice' } });
    await vi.waitFor(() => expect(host.querySelector('input')).toBeTruthy());
    host.schema = null;
    await frame();
    expect(host.querySelector('input')).toBeNull();
    host.schema = schema;
    await vi.waitFor(() => expect(host.querySelectorAll('input')).toHaveLength(1));
});

it('drops the old relation grid even if its replacement is withdrawn before the frame', async () => {
    const source = createDataSource({ transport: arrayTransport({ data: [{ id: 1 }] }) });
    const host = attach('relation-picker', { source });
    await frame();
    expect(host.querySelector('pdx-data-grid')).toBeTruthy();
    host.source = null;
    host.source = source;
    host.source = null;
    await frame();
    expect(host.querySelector('pdx-data-grid')).toBeNull();
    source.dispose();
});

it.each(['not-a-date', '2025-02-29'])('an invalid date %s leaves a usable empty picker', async value => {
    const host = attach('date-picker', { value });
    await frame();
    expect(host.value).toBe('');
    host.value = '2024-02-29';
    await frame();
    expect(host.querySelector('input, button')).toBeTruthy();
    expect(host.value).toBe('2024-02-29');
});

it('an invalid calendar selection is ignored before the first frame and can be corrected', async () => {
    const host = attach('calendar', { value: 'X' });
    expect(host.value).toBe('');
    host.value = '2026-02-11';
    await frame();
    expect(host.value).toBe('2026-02-11');
    expect(host.querySelector('.pdx-calendar')).toBeTruthy();
});

it('the picker only removes the grid and footer it mounted itself', async () => {
    const source = createDataSource({ data: [{ id: 1 }] });
    const host = attach('relation-picker', { source: null as typeof source | null });
    const marker = document.createComment('existing content');
    host.append(marker);
    host.source = source;
    expect.soft(marker.parentNode === host).toBe(true);
    await frame();
    expect.soft(marker.parentNode === host).toBe(true);
    expect(host.querySelectorAll('pdx-data-grid')).toHaveLength(1);
    host.source = null;
    expect.soft(marker.parentNode === host).toBe(true);
    expect(host.querySelector('[data-part="foot"]')).toBeNull();
    expect(host.querySelector('pdx-data-grid')).toBeNull();
    source.dispose();
});
