import { afterEach, expect, it, vi } from 'vitest';
import { createDataSource, createForm, type DataResponse } from '@pdxui/core';
import { cleanup } from './helpers';
import '../../src/auto-form/full';
import '../../src/data-grid/pdx-data-grid.pdx';

type Row = { id: number; name: string };
function remote() {
    let finish: (r: DataResponse<Row>) => void;
    let fail: (e: Error) => void;
    const source = createDataSource<Row>({
        transport: { read: () => new Promise<DataResponse<Row>>((resolve, reject) => {
            finish = resolve;
            fail = reject;
        }) },
        pageSize: 2,
    });
    return { source, answer: (name: string) => finish({ data: [{ id: 0, name }], total: 1 }),
        reject: () => fail(new Error('Unavailable')) };
}

afterEach(cleanup);

function mountForm(tag: string, source: ReturnType<typeof remote>['source'], skeleton = true) {
    const el = document.createElement(tag) as HTMLElement & {
        source: typeof source; form: ReturnType<typeof createForm<{ name: string }>>;
    };
    if (tag === 'pdx-form') el.form = createForm({ initialValues: { name: '' } });
    else Object.assign(el, { fields: [{ field: 'name', type: 'text', label: 'Name' }] });
    el.source = source;
    el.setAttribute('record-id', '0');
    if (skeleton) el.setAttribute('loading-mode', 'skeleton');
    document.body.append(el);
    return el;
}

it('Auto Form picks up the first response even when it arrives after mount, without opting into skeletons', async () => {
    const { source, answer } = remote();
    const el = mountForm('pdx-auto-form', source, false);
    await vi.waitFor(() => expect(el.form).toBeTruthy());
    answer('Ada');
    await vi.waitFor(() => expect(el.form.getValues().name).toBe('Ada'));
});

it.each(['pdx-form', 'pdx-auto-form'])('%s keeps its actual fields and the draft on refresh', async tag => {
    const { source, answer } = remote();
    const el = mountForm(tag, source);
    const root = () => el.querySelector<HTMLElement>('[data-part="root"]')!;
    await vi.waitFor(() => expect(root()?.getAttribute('data-loading')).toBe('skeleton'));
    expect(root().hasAttribute('inert')).toBe(true);
    expect(root().getAttribute('aria-busy')).toBe('true');
    const original = el.form;
    answer('Ada');
    await vi.waitFor(() => expect(el.form.getValues().name).toBe('Ada'));
    expect(root().hasAttribute('aria-busy')).toBe(false);
    expect(root().hasAttribute('inert')).toBe(false);
    el.form.name.onChange('My draft');
    const refresh = source.refresh();
    await vi.waitFor(() => expect(root().getAttribute('data-loading')).toBe('refresh'));
    expect(root().hasAttribute('inert')).toBe(false);
    answer('Server');
    await refresh;
    await vi.waitFor(() => expect(root().hasAttribute('data-loading')).toBe(false));
    expect(el.form).toBe(original);
    expect(el.form.getValues().name).toBe('My draft');
});

it.each(['pdx-form', 'pdx-auto-form'])('%s releases stale sources and can retry a failed read', async tag => {
    const a = remote(), b = remote();
    const el = mountForm(tag, a.source);
    const pending = () => el.querySelector('[data-loading="skeleton"]');
    await vi.waitFor(() => expect(pending()).toBeTruthy());
    el.source = b.source;
    a.answer('Stale');
    await vi.waitFor(() => expect(a.source.data()).toHaveLength(1));
    expect(pending()).toBeTruthy();
    expect(el.form.getValues().name).not.toBe('Stale');
    b.reject();
    await vi.waitFor(() => expect(pending()).toBeNull());
    expect(el.querySelector('[inert]')).toBeNull();
    const retry = b.source.refresh();
    await vi.waitFor(() => expect(pending()).toBeTruthy());
    b.answer('Fresh');
    await retry;
    await vi.waitFor(() => expect(el.form.getValues().name).toBe('Fresh'));
    el.remove();
    expect(b.source.getById(0)?.name).toBe('Fresh');
});

it('limits grid placeholders to the page and visible tracks, then retains real rows during a refresh', async () => {
    const { source, answer } = remote();
    const compute = vi.fn((row: Row) => row.name);
    const el = Object.assign(document.createElement('pdx-data-grid'), { source, columns: [
        { field: 'id', width: 96, frozen: 'left' }, { field: 'email', hidden: true }, { field: 'name', compute },
    ] });
    el.setAttribute('loading-mode', 'skeleton');
    document.body.append(el);
    const loading = () => el.querySelector<HTMLElement>('[data-part="loading"]')!;
    await vi.waitFor(() => expect(loading()?.dataset.loading).toBe('skeleton'));
    expect(loading().querySelectorAll('.pdx-dg-row')).toHaveLength(2);
    expect(loading().querySelectorAll('.pdx-dg-frozen-left')).toHaveLength(2);
    expect(loading().querySelectorAll('[data-field]')).toHaveLength(4);
    expect(loading().querySelector('[role], [tabindex], pdx-spinner')).toBeNull();
    expect(loading().getAttribute('aria-hidden')).toBe('true');
    expect(compute).not.toHaveBeenCalled();
    answer('Ada');
    const row = () => el.querySelector('[data-row-index="0"]');
    await vi.waitFor(() => expect(row()?.textContent).toContain('Ada'));
    const first = row();
    const refresh = source.refresh();
    await vi.waitFor(() => expect(loading().dataset.loading).toBe('refresh'));
    expect(loading().querySelector('.pdx-dg-row')).toBeNull();
    expect(row()).toBe(first);
    answer('Grace');
    await refresh;
    await vi.waitFor(() => expect(row()?.textContent).toContain('Grace'));
    expect(loading().dataset.loading).toBeUndefined();
});

it('a bound form updates the loaded row even when the key is not a form field', async () => {
    const source = createDataSource({ data: [{ id: 0, name: 'Ada', city: 'Rome' }], pageSize: 0 });
    const el = mountForm('pdx-form', source);
    await vi.waitFor(() => expect(el.form.getValues().name).toBe('Ada'));
    el.form.name.onChange('Grace');
    const sent = vi.fn();
    el.addEventListener('pdx-submit', sent);
    el.querySelector('form')!.dispatchEvent(new Event('submit', { cancelable: true }));
    await vi.waitFor(() => expect(sent).toHaveBeenCalledOnce());
    expect(source.getById(0)).toEqual({ id: 0, name: 'Grace', city: 'Rome' });
});

it.each(['pdx-form','pdx-auto-form'])('%s can switch loading feedback without replacing the form', async tag => {
    const { source, answer } = remote();
    const el = mountForm(tag, source, false);
    await vi.waitFor(() => expect(el.form).toBeTruthy());
    const original = el.form;
    el.setAttribute('loading-mode', 'skeleton');
    await vi.waitFor(() => expect(el.querySelector('[data-loading="skeleton"]')).toBeTruthy());
    expect(el.form).toBe(original);
    el.removeAttribute('loading-mode');
    await vi.waitFor(() => expect(el.querySelector('[inert]')).toBeNull());
    answer('Ada');
    await vi.waitFor(() => expect(el.form.getValues().name).toBe('Ada'));
});

it('cached data shows immediately in all three views without exposing a loading placeholder', async () => {
    const source = createDataSource({ data: [{ id: 0, name: 'Cached' }], pageSize: 0 });
    await vi.waitFor(() => expect(source.getById(0)).toBeTruthy());
    const changes: string[] = [];
    const observer = new MutationObserver(list => {
        for (const change of list) {
            if (change.attributeName === 'data-loading') changes.push('loading');
            for (const node of change.addedNodes) {
                if (node instanceof Element && (node.hasAttribute('data-loading') || node.querySelector('[data-loading]'))) {
                    changes.push('placeholder');
                }
            }
        }
    });
    observer.observe(document.body, { childList: true, subtree: true, attributes: true });
    try {
        const grid = Object.assign(document.createElement('pdx-data-grid'), { source, loadingMode: 'skeleton' });
        document.body.append(grid);
        const form = mountForm('pdx-form', source);
        const auto = mountForm('pdx-auto-form', source);
        await vi.waitFor(() => {
            expect(grid.querySelector('[role="gridcell"][data-field="name"]')?.textContent).toBe('Cached');
            expect(form.form.getValues().name).toBe('Cached');
            expect(auto.form.getValues().name).toBe('Cached');
        });
        expect(changes).toEqual([]);
    } finally { observer.disconnect(); }
});

it('a virtual grid keeps recycling its own rows after a source swap during loading', async () => {
    const a = remote(), b = remote();
    const grid = Object.assign(document.createElement('pdx-data-grid'), {
        source: a.source, columns: [{ field: 'name' }], loadingMode: 'skeleton', virtualScroll: true, rowHeight: 55,
    });
    document.body.append(grid);
    const placeholders = () => grid.querySelectorAll<HTMLElement>('[data-loading="skeleton"] .pdx-dg-row');
    await vi.waitFor(() => expect(placeholders()[0]?.style.height).toBe('55px'));
    grid.source = b.source;
    a.answer('Stale');
    await vi.waitFor(() => expect(a.source.isLoading()).toBe(false));
    b.answer('Live');
    const text = () => grid.querySelector('[role="gridcell"]')?.textContent;
    await vi.waitFor(() => expect(text()).toBe('Live'));
    expect(placeholders()).toHaveLength(0);
    const refresh = a.source.refresh();
    a.answer('Old update');
    await refresh;
    expect(text()).toBe('Live');
});

it('a failed source sync reaches the hand-written editor, with no successful submit', async () => {
    const error = new Error('Rejected');
    const source = createDataSource<Row>({ transport: {
        read: async () => ({ data: [{ id: 0, name: 'Ada' }], total: 1 }),
        update: async () => { throw error; },
    } });
    const el = mountForm('pdx-form', source);
    await vi.waitFor(() => expect(el.form.getValues().name).toBe('Ada'));
    el.form.name.onChange('My draft');
    const success = vi.fn(), failure = vi.fn();
    el.addEventListener('pdx-submit', success);
    el.addEventListener('pdx-submit-error', failure);
    el.querySelector('form')!.dispatchEvent(new Event('submit', { cancelable: true }));
    await vi.waitFor(() => expect(failure).toHaveBeenCalledOnce());
    expect(success).not.toHaveBeenCalled();
    expect(el.form.getValues().name).toBe('My draft');
});
