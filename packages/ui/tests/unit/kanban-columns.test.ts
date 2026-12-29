import { expect, it, vi } from 'vitest';
import { changeKanbanColumns as change, type ColumnChange } from '../../src/kanban/columns';

const columns = [{ key: 'todo', label: 'New', limit: 3 }, { key: 'done', label: 'Done' }];
const allow = { allowed: true, count: () => 0 };
const close = { type: 'close', key: 'todo' } as const;

it('refuses to orphan cards, including off-page or unknown counts, and keeps one lane', () => {
    for (const n of [undefined, 1, -1, NaN]) {
        expect(change(columns, close, { allowed: true, count: () => n })).toEqual({ ok: false, reason: 'occupied' });
    }
    expect(change(columns.slice(0, 1), close, allow)).toEqual({ ok: false, reason: 'last' });
    expect(change(columns, close, allow)).toEqual({ ok: true, columns: [columns[1]] });
});

it('preserves the key, count limit and other column references when editing', () => {
    const result = change(columns, { type: 'rename', key: 'todo', label: ' Ready ' }, allow);
    expect(result).toEqual({ ok: true, columns: [{ key: 'todo', label: 'Ready', limit: 3 }, columns[1]] });
    if (result.ok) expect(result.columns[1]).toBe(columns[1]);
    expect(change(columns, { type: 'move', key: 'done', index: 0 }, allow))
        .toEqual({ ok: true, columns: [columns[1], columns[0]] });
    expect(columns[0]?.label).toBe('New');
});

it('checks grants before reading counts and validates commands without touching the model', () => {
    const count = vi.fn(() => 0);
    const changes: ColumnChange[] = [close, { type: 'add', column: { key: 'later', label: 'Later' } },
        { type: 'rename', key: 'todo', label: 'Next' }, { type: 'move', key: 'done', index: 0 }];
    for (const op of changes) expect(change(columns, op, { allowed: false, count })).toEqual({ ok: false, reason: 'denied' });
    expect(count).not.toHaveBeenCalled();
    for (const column of [{ key: 'todo', label: 'Copy' }, { key: 'a b', label: 'Bad' },
        { key: 'a', label: ' ' }, { key: 'b', label: 'Later', limit: -1 }]) {
        expect(change(columns, { type: 'add', column }, allow)).toEqual({ ok: false, reason: 'invalid' });
    }
    expect(change(columns, { type: 'add', column: { key: 'later', label: 'Later' } }, allow))
        .toEqual({ ok: true, columns: [...columns, { key: 'later', label: 'Later' }] });
});
