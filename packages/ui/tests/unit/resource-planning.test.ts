import { expect, it } from 'vitest';
import { createDataSource } from '@pdxui/core';
import { resourcePlan, type ResourceTask } from '../../src/scheduler/planning';

const at = (hour: number) => '2026-03-20T' + String(hour).padStart(2, '0') + ':00Z';
const segment = (start: number, end: number, resource: string | string[]) => ({ start: at(start), end: at(end), resource });
const tasks: ResourceTask[] = [
    { id: 'a', title: 'A', segments: [segment(9, 12, ['room', 'designer'])] },
    { id: 'b', title: 'B', segments: [segment(12, 14, 'room')], after: ['a'] },
    { id: 'c', title: 'C', segments: [segment(13, 14, 'designer')] },
];
const capacity = { room: 1, designer: 1 };
it('checks overlap in time order but preserves segment identity for edits', () => {
    const row = { ...tasks[0], segments: [segment(11, 12, 'room'), segment(9, 11, 'designer')] };
    const plan = resourcePlan([row], capacity);
    expect(plan.conflicts).toEqual([]);
    expect(plan.events.map(event => event.start)).toEqual([at(11), at(9)]);
    const edit = plan.change('a:1', segment(9, 12, 'designer'));
    expect(edit.item.segments[0]).toBe(row.segments[0]);
    expect(edit.conflicts).toEqual([{ kind: 'overlap', id: 'a', related: '0' }]);
});

it('checks resource capacity and both sides of finish-to-start without mutating input', () => {
    const plan = resourcePlan(tasks, capacity);
    expect(plan.conflicts).toEqual([]);
    expect(plan.change('b:0', segment(12, 14, 'designer')).conflicts[0].kind).toBe('capacity');
    expect(plan.change('a:0', segment(9, 13, 'room')).conflicts.map(c => c.kind)).toEqual(['dependency', 'capacity']);
    expect(plan.change('b:0', segment(10, 11, 'designer')).conflicts[0].kind).toBe('dependency');
    expect(tasks[0].segments).toEqual([segment(9, 12, ['room', 'designer'])]);
    expect(resourcePlan(tasks.slice(1), capacity).conflicts[0].kind).toBe('missing');
});
it('splits a shared task into independently resizable and movable segments', async () => {
    const source = createDataSource({ data: tasks, pageSize: 0 });
    await source.refresh();
    const split = resourcePlan(source, capacity).split('a:0', at(10));
    expect(split.conflicts).toEqual([]);
    source.update(split.item);
    const plan = resourcePlan(source, capacity);
    expect(plan.events).toHaveLength(4);
    expect(plan.change('a:1', segment(9, 12, 'room')).conflicts[0].kind).toBe('overlap');
    expect(plan.change('a:1', segment(11, 12, 'designer')).conflicts).toEqual([]);
    expect(() => plan.split('a:1', at(10))).toThrow('planning.segment');
    expect(() => plan.change('a:1', segment(11, 12, 'elsewhere'))).toThrow('planning.resource');
});
