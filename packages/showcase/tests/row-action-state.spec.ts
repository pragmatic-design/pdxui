import { test, expect } from './fixture';
import { createRowAction } from '../src/data/row-action';

type Row = { id: number; subject: string };

function setup() {
    const rows = new Map<number, Row>([[1, { id: 1, subject: 'one' }], [2, { id: 2, subject: 'two' }]]);
    const calls: Row[] = [];
    const waits = new Map<number, { resolve: (value: string) => void; reject: (error: Error) => void }>();
    const opened: string[] = [];
    const errors: string[] = [];
    let refreshes = 0;
    const action = createRowAction<Row, string>({
        getById: id => rows.get(Number(id)),
        async refresh() { refreshes++; },
    }, row => {
        calls.push(row);
        // A synchronous listener can dispatch the same command before write returns.
        if (calls.length === 1) void action.onSelect(row);
        return new Promise<string>((resolve, reject) => waits.set(row.id, { resolve, reject }));
    }, result => opened.push(result), error => errors.push(error));
    return { action, rows, calls, opened, errors, waits, refreshes: () => refreshes };
}

test('a stale menu resolves the latest data, drops reentry and ignores a deleted target', async () => {
    const { action, rows, calls, waits } = setup();
    const stale = { id: 1, subject: 'old' };
    const first = action.onSelect(stale);
    rows.delete(2);
    await action.onSelect({ id: 2 });
    expect(calls).toEqual([{ id: 1, subject: 'one' }]);
    waits.get(1)!.resolve('copy');
    await first;
    expect(action.disabled(stale)).toBe(false);
});

test('a change to the record during the write does not leave its original key locked', async () => {
    const { action, rows, waits } = setup();
    const first = action.onSelect({ id: 1 });
    const record = rows.get(1)!;
    rows.delete(1);
    record.id = 3;
    rows.set(3, record);
    waits.get(1)!.resolve('copy');
    await first;
    rows.set(1, { id: 1, subject: 'replacement' });
    expect(action.disabled({ id: 1 })).toBe(false);
});

test('failure releases only its own row and the latest retry keeps the drawer', async () => {
    const { action, waits, opened, errors, refreshes } = setup();
    const a = { id: 1 }, b = { id: 2 };
    const first = action.onSelect(a);
    const second = action.onSelect(b);
    waits.get(2)!.reject(new Error('refused'));
    await second;
    expect(errors).toEqual(['refused']);
    expect(action.disabled(a)).toBe(true);
    expect(action.disabled(b)).toBe(false);
    const retry = action.onSelect(b);
    waits.get(2)!.resolve('second');
    await retry;
    waits.get(1)!.resolve('first');
    await first;
    expect(opened).toEqual(['second']);
    expect(refreshes()).toBe(2);
});

test('writes settling together share the read that includes both copies', async () => {
    const { action, waits, opened, refreshes } = setup();
    const first = action.onSelect({ id: 1 });
    const second = action.onSelect({ id: 2 });
    waits.get(2)!.resolve('second');
    waits.get(1)!.resolve('first');
    await Promise.all([first, second]);
    expect(refreshes()).toBe(1);
    expect(opened).toEqual(['second']);
});

test('a write after the first read started must load a newer snapshot', async () => {
    let started!: () => void, finish!: () => void;
    const reading = new Promise<void>(resolve => { started = resolve; });
    const response = new Promise<void>(resolve => { finish = resolve; });
    let reads = 0;
    const opened: number[] = [];
    const action = createRowAction({
        getById: id => ({ id: Number(id) }),
        async refresh() {
            if (++reads === 1) {
                started();
                await response;
            }
        },
    }, async row => row.id, id => opened.push(id), error => { throw new Error(error); });
    const first = action.onSelect({ id: 1 });
    await reading;
    const second = action.onSelect({ id: 2 });
    finish();
    await Promise.all([first, second]);
    expect(reads).toBe(2);
    expect(opened).toEqual([2]);
});

test('leaving the page retires both success and failure callbacks', async () => {
    const { action, waits, opened, errors, refreshes, calls } = setup();
    const first = action.onSelect({ id: 1 });
    const second = action.onSelect({ id: 2 });
    action.dispose();
    waits.get(1)!.resolve('first');
    waits.get(2)!.reject(new Error('late'));
    await Promise.all([first, second, action.onSelect({ id: 1 })]);
    expect(calls).toHaveLength(2);
    expect(refreshes()).toBe(0);
    expect(opened).toEqual([]);
    expect(errors).toEqual([]);
});

test('permission is checked against the current row even after the visible row was recycled', async () => {
    const row = { id: 1, subject: 'allowed' };
    let current = row;
    const writes: Row[] = [];
    const action = createRowAction<Row, number>({
        getById: () => current, async refresh() {},
    }, async r => writes.push(r), () => {}, message => { throw Error(message); }, r => r.subject === 'allowed');
    expect(action.disabled(row)).toBe(false);
    current = { ...row, subject: 'denied' };
    expect(action.disabled(current)).toBe(true);
    await action.onSelect(row);
    expect(writes).toEqual([]);
});

test('disposing the action aborts every pending write on its own signal', async () => {
    const signals: AbortSignal[] = [];
    const action = createRowAction({
        getById: id => ({ id: Number(id) }), async refresh() {},
    }, async (_row, signal) => {
        signals.push(signal);
        return new Promise<void>(resolve => signal?.addEventListener('abort', () => resolve()));
    }, () => {}, message => { throw Error(message); });
    const first = action.onSelect({ id: 1 });
    const second = action.onSelect({ id: 2 });
    action.dispose();
    expect(signals.map(signal => signal?.aborted)).toEqual([true, true]);
    expect(signals[0]).not.toBe(signals[1]);
    await Promise.all([first, second]);
});
