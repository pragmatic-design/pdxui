import { describe, expect, it, vi, beforeEach } from 'vitest';
import { createDataSource } from '@pdxui/core';
import { cleanup, tick } from './helpers';
import { createGanttOutline, ganttWindow } from '../../src/gantt/gantt-model';
import { scheduleTasks } from '@pdxui/core';
import '../../src/gantt/pdx-gantt.pdx';

const ganttRows = createGanttOutline();
const workdays = ['2026-06-01', '2026-06-02', '2026-06-03', '2026-06-04', '2026-06-05'];
const tasks = [
    { id: 'b', title: 'Review', parent: 'a', duration: 1, after: ['a'], progress: 30 },
    { id: 'a', title: 'Build', duration: 2, baselineStart: workdays[0], baselineFinish: workdays[2] },
    { id: 'c', title: 'Launch', duration: 0, milestone: true, after: ['b'] },
];

beforeEach(cleanup);

describe('pdx-gantt', () => {
    it('matches exact duration limits with a fixed start, even with hidden tasks and signed finish links', () => {
        const days = [...workdays, '2026-06-08', '2026-06-09', '2026-06-10'];
        for (const incoming of ['FS', 'SS', 'FF', 'SF'] as const) {
            for (const outgoing of ['FS', 'SS', 'FF', 'SF'] as const) {
                for (const lag of [-1, 0, 1]) {
                    const items = [
                        { id: 'm', title: 'Release', duration: 0, milestone: true, parent: 'a', latestFinish: days[6],
                            links: [{ from: 'a', type: outgoing, lag }] },
                        { id: 'a', title: 'Build', duration: 2, earliest: days[2], latestFinish: '2026-06-07',
                            links: [{ from: 'b', type: incoming, lag }] },
                        { id: 'b', title: 'Review', duration: 2, parent: 'a' },
                    ];
                    const plan = scheduleTasks(items, days);
                    const outline = ganttRows(plan, days, ['a']);
                    const selected = outline.get('a')!;
                    const bounds = outline.durationLimits(selected);
                    const actual = days.map((_, i) => {
                        try {
                            const result = scheduleTasks(items.map(t => t.id === 'a'
                                ? { ...t, earliest: selected.start, duration: i + 1 } : t), days);
                            return result[1].offset === selected.offset;
                        } catch (error) {
                            if (!(error instanceof RangeError)) throw error;
                            return false;
                        }
                    });
                    expect(days.map((_, i) => i + 1 >= bounds.min && i + 1 <= bounds.max)).toEqual(actual);
                }
            }
        }
    });

    it('pins the start only if extending a finish dependency would pull it earlier', () => {
        const rows = [
            { id: 'a', title: 'Write', duration: 3 },
            { id: 'b', title: 'Edit', duration: 1, links: [{ from: 'a', type: 'FF' as const }] },
            { id: 'c', title: 'Send', duration: 1, after: ['b'] },
        ];
        const view = ganttRows(scheduleTasks(rows, workdays), workdays, []);
        expect(view.durationLimits(view.get('b')!)).toEqual({ min: 1, max: 2, pin: true });
        expect(view.durationLimits(view.get('a')!)).toEqual({ min: 1, max: 4, pin: false });
        expect(view.durationLimits(view.get('c')!)).toEqual({ min: 1, max: 2, pin: false });
    });

    it('orders by hierarchy, hides links into a collapsed branch and keeps schedule dates', () => {
        const plan = scheduleTasks(tasks, workdays);
        const flat = ganttRows(plan, workdays, []);
        expect(ganttWindow(flat, 0, 300, 56).rows.map(r => [r.id, r.depth, r.offset])).toEqual([['a', 0, 0], ['b', 1, 2], ['c', 0, 3]]);
        expect(flat.row(0).baseline).toEqual({ start: 0, length: 3 });
        expect(ganttWindow(flat, 0, 300, 56).edges).toHaveLength(2);
        const closed = ganttRows(plan, workdays, ['a']);
        expect(ganttWindow(closed, 0, 300, 56).rows.map(r => r.id)).toEqual(['a', 'c']);
        expect(ganttWindow(closed, 0, 300, 56).edges).toHaveLength(0);
        expect(closed.row(1).offset).toBe(3);
    });

    it('rejects broken hierarchies and impossible progress instead of hiding tasks', () => {
        const plan = scheduleTasks(tasks, workdays);
        expect(() => ganttRows(plan.slice(0, 1), workdays, [])).toThrow(/parent/i);
        expect(() => ganttRows(scheduleTasks([{ ...tasks[0], after: [], parent: null, progress: 120 }], workdays), workdays, [])).toThrow(/progress/i);
    });

    it('refreshes predecessor labels, timing and hierarchy across successive views', () => {
        const project = createGanttOutline();
        const original = project(scheduleTasks(tasks, workdays), workdays, []);
        const edited = tasks.map(t => t.id === 'a' ? { ...t, title: 'Revised', duration: 1 } : t);
        const changed = project(scheduleTasks(edited, workdays), workdays, []);
        expect(changed.get('b')?.predecessors[0].title).toBe('Revised');
        expect(changed.get('b')?.start).toBe(workdays[1]);
        expect(original.get('b')?.predecessors[0].title).toBe('Build');
        const moved = project(scheduleTasks([{ ...edited[0], parent: null }, ...edited.slice(1)], workdays), workdays, []);
        expect(moved.get('b')).toMatchObject({ depth: 0, index: 0 });
        const closed = project(scheduleTasks(tasks, workdays), workdays, ['a']);
        expect(closed.get('b')).toBeUndefined();
        expect(closed.get('c')?.predecessors[0]).toMatchObject({ title: 'Review', index: -1 });
    });

    it('rejects unreachable tasks even when the missing parent or cycle is folded', () => {
        for (const parent of ['missing', 'b']) {
            const plan = scheduleTasks([tasks[0], { ...tasks[1], parent }, tasks[2]], workdays);
            expect(() => ganttRows(plan, workdays, [parent, 'a'])).toThrow(parent === 'missing' ? /parent: missing/ : /Cycle/);
        }
    });

    it('preserves sibling order and hides a whole subtree without losing external links', () => {
        const deep = [
            { id: 'one', title: 'First', duration: 1, parent: 'root' },
            { id: 'sub', title: 'Nested', duration: 1, parent: 'one' },
            { id: 'two', title: 'Second', duration: 1, parent: 'root' },
            { id: 'root', title: 'Group', duration: 1 },
            { id: 'next', title: 'Next', duration: 1, after: ['sub'] },
        ];
        const plan = scheduleTasks(deep, workdays);
        const visible = (closed: string[]) => ganttWindow(ganttRows(plan, workdays, closed), 0, 400, 72).rows;
        expect(visible([]).map(row => row.id)).toEqual(['root', 'one', 'sub', 'two', 'next']);
        expect(visible(['one']).map(row => row.id)).toEqual(['root', 'one', 'two', 'next']);
        expect(visible(['root'])[1].predecessors[0]).toMatchObject({ title: 'Nested', index: -1 });
    });

    it('validates progress and baselines even under a folded parent', () => {
        for (const invalid of [{ progress: -1 }, { baselineFinish: workdays[1] }]) {
            const plan = scheduleTasks([{ ...tasks[0], ...invalid }, ...tasks.slice(1)], workdays);
            expect(() => ganttRows(plan, workdays, ['a'])).toThrow(RangeError);
        }
    });

    it('bounds the work per window even on 10,000 rows and reaches the last task', () => {
        const many = Array.from({ length: 10000 }, (_, i) => ({ id: String(i), title: String(i), duration: 1 }));
        const flat = ganttRows(scheduleTasks(many, workdays), workdays, []);
        const last = ganttWindow(flat, 999999, 300, 44);
        expect(last.rows.length).toBeLessThan(20);
        expect(last.rows.at(-1)?.id).toBe('9999');
    });

    it('discards unsaved drafts and selection when opening a different project', async () => {
        const el = Object.assign(document.createElement('pdx-gantt'), { tasks, workdays, editable: true, creatable: true });
        document.body.append(el);
        const add = () => el.querySelector<HTMLButtonElement>('[data-part="toolbar"] .pdx-gantt-primary');
        await vi.waitFor(() => expect(add()).toBeTruthy());
        add()!.click();
        const draft = () => el.querySelector('input[type="date"]');
        await vi.waitFor(() => expect(draft()).toBeTruthy());
        el.tasks = tasks.map(t => ({ ...t, title: 'Other ' + t.title }));
        await vi.waitFor(() => expect(draft()).toBeNull());
        const bar = () => el.querySelector<HTMLButtonElement>('[data-task="a"] [data-part="bar"]')!;
        bar().click();
        await vi.waitFor(() => expect(bar().getAttribute('aria-pressed')).toBe('true'));
        el.tasks = tasks;
        await vi.waitFor(() => expect(bar().getAttribute('aria-pressed')).toBe('false'));
    });

    it('names bars, row subtitles and day headers with localised dates, not ISO strings', async () => {
        const el = Object.assign(document.createElement('pdx-gantt'), { tasks, workdays, lang: 'de-DE' });
        document.body.append(el);
        const format = new Intl.DateTimeFormat('de-DE', { dateStyle: 'medium', timeZone: 'UTC' });
        const day = (iso: string) => format.format(new Date(iso));
        const bar = () => el.querySelector<HTMLElement>('[data-task="a"] [data-part="bar"]');
        await vi.waitFor(() => expect(bar()).toBeTruthy());
        const name = bar()!.getAttribute('aria-label')!;
        expect(name).toContain(day(workdays[0]) + ' – ' + day(workdays[1]));
        expect(name).not.toMatch(/\d{4}-\d{2}-\d{2}/);
        expect(bar()!.title).toBe(name);
        expect(el.querySelector('[data-task="a"] small')?.textContent).toBe(day(workdays[0]));
        const titles = Array.from(el.querySelectorAll<HTMLElement>('span[title]'), s => s.title)
            .filter(t => workdays.some(iso => t === day(iso) || t === iso));
        expect(titles.length).toBeGreaterThan(0);
        expect(titles).toEqual(titles.map(() => expect.not.stringMatching(/\d{4}-\d{2}-\d{2}/)));
    });

    it('places a newly created task after existing ranks and keeps the seed untouched', async () => {
        const seed = [{ id: 'ranked', title: 'Reviewed', duration: 1, order: 20 }];
        const el = Object.assign(document.createElement('pdx-gantt'), {
            tasks: seed, workdays, editable: true, creatable: true, reorderable: true, createId: () => 'new',
        });
        document.body.append(el);
        const add = () => el.querySelector<HTMLButtonElement>('[data-part="toolbar"] .pdx-gantt-primary');
        await vi.waitFor(() => expect(add()).toBeTruthy());
        add()!.click();
        await tick();
        const field = el.querySelector<HTMLInputElement>('.pdx-gantt-panel input[type="text"]')!;
        field.value = 'Append';
        field.dispatchEvent(new Event('input', { bubbles: true }));
        await tick();
        el.querySelector<HTMLButtonElement>('.pdx-gantt-panel .pdx-gantt-primary')!.click();
        await vi.waitFor(() => expect(Array.from(el.querySelectorAll('[data-task]'), n => n.getAttribute('data-task')))
            .toEqual(['ranked', 'new']));
        expect(seed).toEqual([{ id: 'ranked', title: 'Reviewed', duration: 1, order: 20 }]);
    });

    it('groups repairs of a tied sibling rank into one undo and refuses partial remote order', async () => {
        const data = ['a', 'b', 'c'].map((id, i) => ({ id, title: id, order: i === 2 ? 10 : 1, duration: 1 }));
        const source = createDataSource({ data, pageSize: 0, history: true });
        const el = Object.assign(document.createElement('pdx-gantt'), { source, workdays, editable: true, reorderable: true });
        document.body.append(el);
        const order = () => Array.from(el.querySelectorAll('[data-task]'), n => n.getAttribute('data-task'));
        const grip = () => el.querySelector<HTMLButtonElement>('[data-task="c"] [data-grip]');
        await vi.waitFor(() => expect(grip()).toBeTruthy());
        grip()!.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowUp', bubbles: true }));
        await vi.waitFor(() => expect(order()).toEqual(['a', 'c', 'b']));
        expect(source.history!.size()).toBe(1);
        source.history!.undo();
        await vi.waitFor(() => expect(order()).toEqual(['a', 'b', 'c']));
        expect(source.hasChanges()).toBe(false);
        const remote = createDataSource({ pageSize: 3, history: true, transport: {
            read: async () => ({ data, total: 10 }),
        } });
        await remote.refresh();
        el.source = remote;
        await vi.waitFor(() => expect(grip()).toBeNull());
        expect(order()).toEqual(['a', 'b', 'c']);
        source.dispose();
        remote.dispose();
    });

    it('edits through the source and can undo the cascade from a second view', async () => {
        const source = createDataSource({ data: tasks, pageSize: 0, history: true });
        const el = Object.assign(document.createElement('pdx-gantt'), { source, tasks: [], workdays, editable: true });
        document.body.append(el);
        const bar = () => el.querySelector<HTMLButtonElement>('[data-task="a"] [data-part="bar"]')!;
        await vi.waitFor(() => expect(bar()).toBeTruthy());
        bar().dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', altKey: true, bubbles: true }));
        await vi.waitFor(() => expect(source.history?.size()).toBe(1));
        expect(source.getById('a')).toMatchObject({ earliest: workdays[1] });
        source.history?.undo();
        await tick(30);
        expect(source.hasChanges()).toBe(false);
        el.remove();
        source.patch('a', { duration: 1 });
        expect(source.getById('a')?.duration).toBe(1);
        source.dispose();
    });
});

describe('project hierarchy', () => {
    const rows = [
        { id: 'p', title: 'Phase', duration: 1 },
        { id: 'a', title: 'Read', parent: 'p', duration: 1 },
        { id: 'b', title: 'Write', parent: 'p', duration: 1, after: ['a'] },
        { id: 'c', title: 'Review', parent: 'b', duration: 1 },
        { id: 'q', title: 'Publish', duration: 1 },
    ];
    const schedule = scheduleTasks(rows, workdays);
    const ids = (view: ReturnType<typeof ganttRows>) => Array.from({ length: view.length }, (_, i) => view.row(i).id);

    it('moves an entire branch using one rank without mutating tasks, dependencies or dates', () => {
        const view = ganttRows(schedule, workdays, []);
        const changes = view.arrange('b', 'a', 'before');
        expect(changes).toEqual([{ ...rows[2], order: 0 }]);
        const next = scheduleTasks(rows.map(t => t.id === 'b' ? changes[0] : t), workdays);
        const result = ganttRows(next, workdays, []);
        expect(ids(result)).toEqual(['p', 'b', 'c', 'a', 'q']);
        expect(result.get('b')?.predecessors[0].index).toBe(3);
        expect(next.map(t => t.start)).toEqual(schedule.map(t => t.start));
        expect(ids(ganttRows(schedule, workdays, []))).toEqual(['p', 'a', 'b', 'c', 'q']);
        expect(view.arrange('a', 'b', 'before')).toEqual([]);
        expect(view.arrange('a', 'a', 'after')).toEqual([]);
        expect(view.arrange('a', 'q', 'after')).toEqual([]);
    });

    it('separates hierarchy edits, rejecting missing parents, self and collapsed descendants', () => {
        const view = ganttRows(schedule, workdays, ['b']);
        expect(view.arrange('a', 'b', 'inside')).toEqual([{ ...rows[1], parent: 'b', order: 4 }]);
        expect(view.arrange('b', null, 'inside')).toEqual([{ ...rows[2], parent: null, order: 5 }]);
        expect(view.arrange('a', 'p', 'inside')).toEqual([]);
        for (const id of ['p', 'b', 'c', 'missing']) {
            expect(() => view.arrange('p', id, 'inside')).toThrow(RangeError);
        }
        expect(() => view.arrange('missing', 'q', 'inside')).toThrow(RangeError);
    });

    it('restores input order on ties and makes room even between adjacent floating point ranks', () => {
        for (const rank of [1, 1 + Number.EPSILON]) {
            const flat = rows.slice(0, 3).map((t, i) => ({ ...t, parent: null, order: [1, rank, 20][i] }));
            const view = ganttRows(scheduleTasks(flat, workdays), workdays, []);
            expect(ids(view)).toEqual(['p', 'a', 'b']);
            const changes = view.arrange('b', 'a', 'before');
            const result = flat.map(t => changes.find(c => c.id === t.id) ?? t);
            expect(ids(ganttRows(scheduleTasks(result, workdays), workdays, []))).toEqual(['p', 'b', 'a']);
        }
    });
});
