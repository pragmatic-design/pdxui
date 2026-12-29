import { describe, expect, it, vi } from 'vitest';
import { createDataSource } from '../src/data/data-source';
import { computed } from '../src/reactivity/signal';
import { createTaskPlan } from '../src/data/task-plan';
import type { ScheduleTask } from '../src/data/task-schedule';

const days = ['2026-06-04', '2026-06-05', '2026-06-08', '2026-06-09', '2026-06-10'];
type Job = ScheduleTask & { title: string };
const jobs: Job[] = [
    { id: 'a', title: 'Design', duration: 2 },
    { id: 'b', title: 'Test', after: ['a'], duration: 1 },
];

describe('createTaskPlan', () => {
    it.each(['add', 'edit', 'move'])('does not track records through %s', operation => {
        const plan = createTaskPlan<Job>({ tasks: jobs, workdays: days });
        let calls = 0;
        const caller = computed(() => {
            if (++calls === 1) {
                if (operation === 'add') plan.add({ id: 'c', duration: 1, title: 'Test' });
                else if (operation === 'edit') plan.edit('a', { title: 'New' });
                else plan.move('a', days[1]);
            }
            return calls;
        });
        expect(caller()).toBe(1);
        plan.edit('b', { title: 'Changed' });
        expect(caller()).toBe(1);
    });

    it('keeps unrelated schedule rows for a presentation edit but rechecks every timing input', async () => {
        const link = { from: 'a', lag: 0 };
        const items = [jobs[0], { ...jobs[1], after: [], links: [link] }];
        const workdays = days.slice();
        const source = createDataSource<Job>({ data: items, pageSize: 0, history: true });
        await source.refresh();
        const project = createTaskPlan({ source, workdays });
        const before = project.rows();
        source.patch('a', { title: 'Edited' });
        const renamed = project.rows();
        expect(renamed[0].task.title).toBe('Edited');
        expect(before[0].task.title).toBe('Design');
        expect(renamed[1]).toBe(before[1]);
        source.history?.undo();
        expect(project.rows()[0].task.title).toBe('Design');
        const prior = project.rows()[1];
        project.edit('a', { title: 'Reviewed' });
        expect(project.rows()[1]).toBe(prior);
        expect(project.preview('a', { duration: 1 })[1].start).toBe(days[1]);
        expect(project.rows()[1].start).toBe(days[2]);
        // A data adapter may reuse a nested object while publishing a new snapshot.
        link.lag = 1;
        source.patch('a', { title: 'New' });
        expect(project.rows()[1].start).toBe(workdays[3]);
        workdays[3] = '2026-06-08';
        source.patch('a', { title: 'Calendar changed' });
        expect(() => project.rows()).toThrow(/increasing/);
        workdays[3] = days[3];
        source.patch('a', { duration: 1 });
        expect(project.rows()[1].start).toBe(days[2]);
        source.patch('b', { after: ['b'] });
        expect(() => project.rows()).toThrow(/cycle/i);
        source.dispose();
    });

    it('validates creation before recording it and preserves edits when undoing an insertion', () => {
        const plan = createTaskPlan({ tasks: jobs, workdays: days });
        plan.edit('a', { duration: 3 });
        expect(() => plan.add(jobs[0])).toThrow(/duplicate/i);
        expect(() => plan.add({ id: 'z', title: 'Bad', duration: 9 })).toThrow(/calendar/i);
        expect(plan.history?.size()).toBe(1);
        plan.add({ id: 'c', title: 'Ship', after: ['b'], duration: 1 });
        expect(plan.rows().at(-1)?.start).toBe(days[4]);
        plan.history?.undo();
        expect(plan.rows()).toHaveLength(2);
        expect(plan.rows()[0].task.duration).toBe(3);
        plan.history?.redo();
        expect(plan.rows()[2].id).toBe('c');
    });

    it('adds through the shared source and reverts without a transport request', async () => {
        const source = createDataSource({ data: jobs, pageSize: 0, history: true });
        await source.refresh();
        const plan = createTaskPlan({ source, workdays: days });
        plan.add({ id: 'c', title: 'Ship', duration: 1 });
        expect(source.changes().added.map(r => r.id)).toEqual(['c']);
        source.history?.undo();
        expect(source.hasChanges()).toBe(false);
        source.dispose();
    });

    it('never publishes a stale preview after several edits or an undo before the first read', () => {
        const plan = createTaskPlan({ tasks: jobs, workdays: days });
        plan.edit('a', { duration: 3 });
        plan.edit('b', { duration: 2 });
        plan.history?.undo();
        expect(plan.rows().map(r => r.finish)).toEqual([days[2], days[3]]);
        plan.history?.undo();
        expect(plan.rows().map(r => r.finish)).toEqual([days[1], days[2]]);
        plan.history?.redo();
        plan.history?.redo();
        expect(plan.rows().map(r => r.finish)).toEqual([days[2], days[4]]);
    });

    it('previews without writing, applies one undo step and preserves application fields', () => {
        const plan = createTaskPlan({ tasks: jobs, workdays: days });
        expect(plan.preview('a', { earliest: days[1] })[1].start).toBe(days[3]);
        expect(plan.rows()[1].start).toBe(days[2]);
        expect(plan.history?.size()).toBe(0);
        plan.move('a', days[1]);
        expect(plan.rows()[1].start).toBe(days[3]);
        expect(plan.rows()[0].task.title).toBe('Design');
        expect(plan.history?.size()).toBe(1);
        plan.history?.undo();
        expect(plan.rows()[1].start).toBe(days[2]);
        plan.history?.redo();
        expect(plan.rows()[1].start).toBe(days[3]);
        expect(jobs[0]).not.toHaveProperty('earliest');
    });

    it('rejects invalid drops and cycles without losing the previous undo step', () => {
        const plan = createTaskPlan({ tasks: jobs, workdays: days });
        plan.edit('b', { duration: 2 });
        expect(() => plan.move('b', days[0])).toThrow(RangeError);
        expect(() => plan.move('a', '2026-06-06')).toThrow(RangeError);
        expect(() => plan.edit('a', { after: ['b'] })).toThrow(/cycle/i);
        expect(() => plan.edit('absent', { duration: 1 })).toThrow(/absent/);
        expect(plan.rows()[1].finish).toBe(days[3]);
        expect(plan.history?.size()).toBe(1);
    });

    it('uses the complete local project under filters and shares history with the source', async () => {
        const source = createDataSource({ data: jobs, history: true, pageSize: 0 });
        const plan = createTaskPlan({ source, workdays: days });
        source.setFilter([{ field: 'title', operator: 'eq', value: 'Test' }]);
        await vi.waitFor(() => expect(source.data()).toHaveLength(1));
        expect(plan.rows()).toHaveLength(2);
        expect(plan.history).toBe(source.history);
        plan.edit('a', { duration: 3 });
        expect(plan.rows()[1].start).toBe(days[3]);
        source.history?.undo();
        expect(plan.rows()[1].start).toBe(days[2]);
        expect(source.hasChanges()).toBe(false);
        source.dispose();
    });

    it('keeps rejected remote edits available for undo and retry without an implicit full read', async () => {
        let rows = jobs;
        const read = vi.fn(async () => ({ data: rows, total: rows.length }));
        const update = vi.fn(async (item: Job) => {
            rows = rows.map(r => r.id === item.id ? item : r);
            return item;
        }).mockRejectedValueOnce(new Error('Locked'));
        const source = createDataSource<Job>({ transport: { read, update }, history: true, pageSize: 2 });
        await vi.waitFor(() => expect(source.data()).toHaveLength(2));
        const plan = createTaskPlan({ source, workdays: days });
        plan.move('a', days[1]);
        await source.sync();
        expect(source.error()?.message).toBe('Locked');
        expect(source.hasChanges()).toBe(true);
        expect(read).toHaveBeenCalledTimes(1);
        plan.history?.undo();
        expect(plan.rows()[1].start).toBe(days[2]);
        plan.history?.redo();
        await source.sync();
        expect(update).toHaveBeenCalledTimes(2);
        expect(source.hasChanges()).toBe(false);
        expect(plan.rows()[1].start).toBe(days[3]);
        source.dispose();
    });
});
