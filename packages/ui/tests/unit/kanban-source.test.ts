import { afterEach, expect, it, vi } from 'vitest';
import { createDataSource } from '@pdxui/core';
import { cleanup, tick } from './helpers';
import '../../src/kanban/pdx-kanban.pdx';

afterEach(cleanup);

const columns = [{ key: 'todo', label: 'New' }, { key: 'done', label: 'Done' }];
const tasks = () => [
    { id: 1, title: 'Review', status: 'todo', rank: 20 },
    { id: 2, title: 'Write', status: 'todo', rank: 10 },
    { id: 3, title: 'Ship', status: 'done', rank: 10 },
];

async function mount(props: Record<string, unknown>) {
    const board = Object.assign(document.createElement('pdx-kanban'), { columns, ...props });
    document.body.append(board);
    await tick();
    return board;
}
function order(board: Element, lane: string) {
    return Array.from(board.querySelectorAll<HTMLElement>('[data-column="' + lane + '"] [data-key]'), card => card.dataset.key);
}
async function keys(board: Element, id: number, ...sequence: string[]) {
    for (const key of sequence) {
        const card = board.querySelector('[data-part="card"][data-key="' + id + '"]');
        expect(card).toBeTruthy();
        card!.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }));
        await tick();
    }
}

it('mounts a list in linear field reads without constructing a menu per card', async () => {
    let reads = 0;
    const items = Array.from({ length: 120 }, (_, id) => ({
        id, title: String(id), get status() { reads++; return 'todo'; },
    }));
    const board = await mount({ items });
    expect(order(board, 'todo')).toHaveLength(120);
    expect(reads).toBeLessThan(120 * 8);
    expect(board.querySelectorAll('pdx-dropdown-menu')).toHaveLength(0);
});

it('orders the shared source without mutating its array, one undo per drop, with persistence', async () => {
    const rows = tasks();
    const source = createDataSource({ data: rows, pageSize: 0, history: true });
    await source.refresh();
    const board = await mount({ source, orderField: 'rank', items: [{ id: 77, status: 'done' }] });
    const moved = vi.fn();
    const changed = vi.fn();
    board.addEventListener('move', moved);
    board.addEventListener('items-change', changed);
    expect(order(board, 'todo')).toEqual(['2', '1']);
    expect(order(board, 'done')).toEqual(['3']);
    await keys(board, 1, ' ', 'ArrowUp');
    expect(order(board, 'todo')).toEqual(['1', '2']);
    expect(source.hasChanges()).toBe(false);
    await keys(board, 1, 'Enter');
    expect(moved).toHaveBeenCalledOnce();
    expect(changed).not.toHaveBeenCalled();
    expect(source.history!.size()).toBe(1);
    expect(source.changes().updated.map(row => row.id)).toEqual([1]);
    expect(rows).toEqual(tasks());
    source.history!.undo();
    await tick();
    expect(order(board, 'todo')).toEqual(['2', '1']);
    source.history!.redo();
    await tick();
    expect(order(board, 'todo')).toEqual(['1', '2']);
    await keys(board, 1, ' ', 'ArrowRight', 'Enter');
    expect(order(board, 'done')).toEqual(['1', '3']);
    expect(source.getById(1)?.status).toBe('done');
    expect(source.history!.size()).toBe(2);
    await source.sync();
    await source.refresh();
    await tick();
    expect(order(board, 'done')).toEqual(['1', '3']);
    board.remove();
    await tick();
    source.update({ ...source.getById(1)!, title: 'Still live' });
    expect(source.getById(1)?.title).toBe('Still live');
});

it('keeps array mode independent and drops stale source previews after a replacement or veto', async () => {
    const first = createDataSource(tasks()), second = createDataSource(tasks());
    await Promise.all([first.refresh(), second.refresh()]);
    const board = await mount({ source: first, items: [{ id: 9, status: 'todo' }] });
    expect(order(board, 'todo')).toEqual(['1','2']);
    await keys(board, 1, ' ', 'ArrowRight');
    Object.assign(board, { source: second });
    await tick();
    expect(order(board, 'todo')).toEqual(['1','2']);
    expect(board.querySelector('[data-lifted]')).toBeNull();
    board.addEventListener('before-move', event => event.preventDefault(), { once: true });
    await keys(board, 1, ' ', 'ArrowRight', ' ');
    expect(second.hasChanges()).toBe(false);
    board.addEventListener('before-move', () => Object.assign(board, { source: first }), { once: true });
    await keys(board, 1, ' ', 'ArrowRight', ' ');
    expect(first.hasChanges()).toBe(false);
    expect(second.hasChanges()).toBe(false);
    Object.assign(board, { source: null });
    await tick();
    expect(order(board, 'todo')).toEqual(['9']);
});

it('persists a drop between equal ranks as one undoable edit, including unranked input', async () => {
    const rows = tasks().map(({ id, title }) => ({ id, title, status: 'todo' }));
    const source = createDataSource({ data: rows, pageSize: 0, history: true });
    await source.refresh();
    const board = await mount({ source });
    await keys(board, 3, ' ', 'ArrowUp', ' ');
    expect(order(board, 'todo')).toEqual(['1', '3', '2']);
    expect(source.history!.size()).toBe(1);
    source.history!.undo();
    await tick();
    expect(order(board, 'todo')).toEqual(['1', '2', '3']);
    expect(source.hasChanges()).toBe(false);
    source.history!.redo();
    await source.sync();
    await tick();
    expect(order(board, 'todo')).toEqual(['1', '3', '2']);
});

it('disables moves on a partial page and retries a failed read without a second transport', async () => {
    const read = vi.fn().mockRejectedValueOnce(new Error('Unavailable')).mockResolvedValue({ data: tasks().slice(0, 1), total: 3 });
    const source = createDataSource({ transport: { read }, pageSize: 1, autoLoad: false });
    await source.refresh();
    const board = await mount({ source });
    await vi.waitFor(() => expect(board.querySelector('[data-part="error"] button')).toBeTruthy());
    board.querySelector<HTMLButtonElement>('[data-part="error"] button')!.click();
    await vi.waitFor(() => expect(order(board, 'todo')).toEqual(['1']));
    await keys(board, 1, ' ', 'ArrowRight', ' ');
    expect(read).toHaveBeenCalledTimes(2);
    expect(source.hasChanges()).toBe(false);
    expect(board.querySelector<HTMLButtonElement>('[data-part="moveButton"]')!.disabled).toBe(true);
});

it('preserves hidden ranks in a filtered local lane, including ties on either side', async () => {
    const source = createDataSource({
        data: [1, 2, 3, 4].map(id => ({ id, title: String(id), status: 'todo', rank: id * 10, visible: id !== 2 })),
        pageSize: 0, history: true,
    });
    source.setFilter([{ field: 'visible', operator: 'eq', value: true }]);
    await source.refresh();
    const board = await mount({ source, orderField: 'rank' });
    expect(order(board, 'todo')).toEqual(['1', '3', '4']);
    await keys(board, 4, ' ', 'ArrowUp', ' ');
    expect(order(board, 'todo')).toEqual(['1', '4', '3']);
    expect(source.changes().updated).toMatchObject([{ id: 4, rank: 25 }]);
    await source.sync();
    source.setFilter([]);
    await source.refresh();
    await tick();
    expect(order(board, 'todo')).toEqual(['1', '2', '4', '3']);
});

it('makes room between adjacent floating point ranks and does not change unrelated columns', async () => {
    const data = tasks();
    data[0].rank = 1;
    data[1].rank = 1 + Number.EPSILON;
    const source = createDataSource({ data, pageSize: 0, history: true });
    await source.refresh();
    const board = await mount({ source, orderField: 'rank' });
    await keys(board, 3, ' ', 'ArrowLeft', 'ArrowDown', ' ');
    expect(order(board, 'todo')).toEqual(['1', '3', '2']);
    expect(source.history!.size()).toBe(1);
    source.history!.undo();
    await tick();
    expect(order(board, 'done')).toEqual(['3']);
    expect(source.hasChanges()).toBe(false);
});
