import { afterEach, expect, it, vi } from 'vitest';
import { createDataSource } from '@pdxui/core';
import type { MapContext, MapLayer, MapLocation, MapProvider } from '../../src/map/places';
import { cleanup, tick } from './helpers';
import '../../src/map/pdx-map.pdx';

const items = [
    { id: 'fr', label: 'Paris', lat: 48.8566, lng: 2.3522 },
    { id: 'it', label: 'Milan', lat: 45.464, lng: 9.19 },
    { id: 'no', label: 'Online appointments' },
];

function adapter() {
    const view = { update: vi.fn(), reveal: vi.fn(), fit: vi.fn(), zoom: vi.fn(), dispose: vi.fn() };
    const connect = vi.fn((_host: HTMLElement, _ctx: MapContext): MapLayer | Promise<MapLayer> => view);
    return { provider: { name: 'Local atlas', attribution: 'Survey team', connect }, view, connect };
}
async function mount(provider: MapProvider | null, data: MapLocation[] = items) {
    const el = Object.assign(document.createElement('pdx-map'), {
        provider: typeof provider === 'string' ? provider : null,
        adapter: typeof provider === 'object' ? provider : null, items: data, selected: '', pageSize: 2,
    });
    document.body.append(el);
    await tick(8);
    const select = vi.fn();
    el.addEventListener('pdx-select', e => select((e as CustomEvent).detail));
    const list = (id: string) => el.querySelector<HTMLButtonElement>('[data-place="' + id + '"]')!;
    const toggle = () => el.querySelector<HTMLButtonElement>('[data-part=toggle]')!.click();
    return { el, select, toggle, list };
}

afterEach(cleanup);

it('keeps the directory independent of the provider until the user chooses the named map', async () => {
    const { provider, view, connect } = adapter();
    const { el, list, toggle, select } = await mount(provider);
    expect(el.querySelector('[data-part=toggle]')!.textContent).toContain(provider.name);
    expect(el.querySelector('img,iframe')).toBeNull();
    list('it').click();
    await tick(6);
    expect(el.selected).toBe('it');
    expect(connect).not.toHaveBeenCalled();
    expect(select).toHaveBeenCalledWith({ item: items[1] });
    toggle();
    await tick(10);
    expect(connect).toHaveBeenCalledOnce();
    expect(view.update.mock.calls.at(-1)![0].map((p: MapLocation) => p.id)).toEqual(['fr', 'it']);
    expect(view.update.mock.calls.at(-1)![1]).toBe('it');
    const ctx = connect.mock.calls[0][1];
    ctx.select('fr');
    await tick(6);
    expect(list('fr').getAttribute('aria-pressed')).toBe('true');
    expect(select).toHaveBeenLastCalledWith({ item: items[0] });
    list('it').click();
    await tick(6);
    expect(view.reveal).toHaveBeenCalledWith('it');
    expect(view.update).toHaveBeenLastCalledWith(expect.any(Array), 'it');
    expect(connect).toHaveBeenCalledOnce();
    toggle();
    await tick(6);
    expect(ctx.signal.aborted).toBe(true);
    expect(view.dispose).toHaveBeenCalledOnce();
    ctx.select('fr');
    expect(el.selected).toBe('it');
    expect(el.querySelector('[data-part=surface]')).toBeNull();
});

it('keeps invalid coordinates in the list, pages to external selection and never invents a point', async () => {
    const { el, list, select } = await mount(null);
    expect(el.querySelector('[data-part=toggle]')).toBeNull();
    expect(el.querySelectorAll('[data-place]')).toHaveLength(2);
    el.selected = 'no';
    await tick(5);
    expect(list('no').getAttribute('aria-pressed')).toBe('true');
    expect(select).not.toHaveBeenCalled();
    el.items = [{ ...items[1], lat: NaN }];
    el.provider = 'openstreetmap';
    await tick(6);
    expect(el.querySelector('[data-part=toggle]')).toBeNull();
    expect(list('it')).toBeTruthy();
    expect(el.querySelector('[aria-pressed=true]')).toBeNull();
});

it('uses the latest data after a slow connection and ignores unknown ids', async () => {
    const { provider, view, connect } = adapter();
    let finish!: (view: MapLayer) => void;
    connect.mockReturnValueOnce(new Promise(resolve => { finish = resolve; }));
    const { el, toggle, select } = await mount(provider);
    toggle();
    await tick(5);
    el.items = [items[1]];
    el.selected = 'it';
    await tick(5);
    finish(view);
    await tick(8);
    expect(view.update).toHaveBeenCalledTimes(1);
    expect(view.update).toHaveBeenCalledWith([expect.objectContaining({ id: 'it' })], 'it');
    connect.mock.calls[0][1].select('fr');
    expect(select).not.toHaveBeenCalled();
    expect(el.selected).toBe('it');
});

it.each(['hide', 'provider', 'empty', 'destroy'])('releases pending adapters on %s and never transfers approval', async mode => {
    const { provider, view, connect } = adapter();
    let finish!: (view: MapLayer) => void;
    connect.mockReturnValueOnce(new Promise(resolve => { finish = resolve; }));
    const { el, toggle, select } = await mount(provider);
    const next = adapter();
    toggle();
    await tick(5);
    const ctx = connect.mock.calls[0][1];
    if (mode === 'hide') toggle();
    if (mode === 'provider') el.adapter = next.provider;
    if (mode === 'empty') el.items = [];
    if (mode === 'destroy') el.remove();
    await tick(8);
    expect(ctx.signal.aborted).toBe(true);
    ctx.select('it');
    ctx.fail(new Error('late'));
    finish(view);
    await tick(8);
    expect(view.dispose).toHaveBeenCalledOnce();
    expect(view.update).not.toHaveBeenCalled();
    expect(select).not.toHaveBeenCalled();
    expect(next.connect).not.toHaveBeenCalled();
    if (mode !== 'destroy') expect(el.querySelector('[role=alert]')).toBeNull();
});

it('keeps the list and selection on provider rejection and retries only on request', async () => {
    const { provider, connect, view } = adapter();
    const err = Error('private');
    connect.mockRejectedValueOnce(err);
    const { el, toggle, list } = await mount({ ...provider, href: 'javascript:alert(1)' });
    const error = vi.fn();
    el.addEventListener('pdx-error', error);
    toggle();
    await tick(10);
    expect(error).toHaveBeenCalledOnce();
    expect(el.querySelector('[role=alert]')!.textContent).not.toContain('private');
    list('fr').click();
    expect(connect).toHaveBeenCalledOnce();
    toggle();
    await tick(8);
    expect(connect).toHaveBeenCalledTimes(2);
    expect(view.update).toHaveBeenCalledWith(expect.any(Array), 'fr');
    expect(el.querySelector('a')).toBeNull();
    expect(el.textContent).toContain('Survey team');
    el.remove();
    await tick(5);
    expect(view.dispose).toHaveBeenCalledOnce();
});

it('tracks the active DataSource page and releases the subscription on removal', async () => {
    const { provider, view, connect } = adapter();
    const source = createDataSource<MapLocation>({ data: items, pageSize: 1 });
    const { el, list, toggle } = await mount(provider);
    Object.assign(el, { source });
    await tick(8);
    expect(list('fr')).toBeTruthy();
    expect(list('it')).toBeNull();
    toggle();
    await tick(8);
    source.setPage(2);
    await tick(8);
    expect(view.update.mock.calls.at(-1)![0]).toEqual([expect.objectContaining({ id: 'it' })]);
    expect(list('it')).toBeTruthy();
    expect(connect).toHaveBeenCalledOnce();
    el.remove();
    await tick(6);
    const calls = view.update.mock.calls.length;
    source.setPage(1);
    await tick(6);
    expect(view.update).toHaveBeenCalledTimes(calls);
    source.dispose();
});

it('offers the built-in provider only when explicitly named and never on an unconfigured element', async () => {
    const el = Object.assign(document.createElement('pdx-map'), { items });
    document.body.append(el);
    await tick(6);
    expect(el.querySelector('[data-part=toggle]')).toBeNull();
    el.setAttribute('provider', 'openstreetmap');
    await tick(6);
    expect(el.querySelector('[data-part=toggle]')?.textContent).toContain('OpenStreetMap');
    expect(el.querySelector('img')).toBeNull();
    el.removeAttribute('provider');
    await tick(6);
    expect(el.querySelector('[data-part=toggle]')).toBeNull();
});

it('never leaves the directory stranded beyond the last page after filtering', async () => {
    const { el, list } = await mount(null);
    el.querySelectorAll<HTMLButtonElement>('[data-part=pages] button')[1].click();
    await tick(6);
    expect(list('no')).toBeTruthy();
    el.items = [items[0]];
    await tick(6);
    expect(list('fr')).toBeTruthy();
    expect(el.querySelector('[data-part=pages]')).toBeNull();
});

it('does not send private record fields to a map provider', async () => {
    const { provider, view } = adapter();
    const records = [{ ...items[1], description: 'Private street address', accessCode: 'test' }];
    const { toggle } = await mount(provider, records);
    toggle();
    await tick(8);
    expect(view.update.mock.calls[0][0]).toEqual([{ id: 'it', label: 'Milan', lat: 45.464, lng: 9.19, number: 1 }]);
});

it('recovers the directory after a provider control throws', async () => {
    const { provider, view } = adapter();
    view.fit.mockImplementation(() => { throw Error('failed SDK'); });
    const { el, toggle, list } = await mount(provider);
    toggle();
    await tick(8);
    const fit = Array.from(el.querySelectorAll('button')).find(b => b.textContent!.includes('Fit all'))!;
    fit.click();
    await tick(6);
    expect(el.querySelector('[role=alert]')).toBeTruthy();
    expect(view.dispose).toHaveBeenCalledOnce();
    list('fr').click();
    expect(el.selected).toBe('fr');
});
