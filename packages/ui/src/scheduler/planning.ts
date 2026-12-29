import type { DataSource } from '@pdxui/core';

export interface Allocation {
    start: string;
    end: string;
    resource: string | string[];
    units?: number;
}
export type ResourceTask = {
    id: string;
    title: string;
    segments: Allocation[];
    /** Finish-to-start constraints between tasks, independent of rendering. */
    after?: string[];
};
export type PlanningConflict = { kind: 'capacity' | 'dependency' | 'missing' | 'overlap'; id: string; related: string };
type Lane = { time: number; delta: number; task: string }[];

/** Project the loaded planning window onto Scheduler. Times are instants, intervals are half-open. */
export function resourcePlan<T extends ResourceTask>(source: readonly T[] | Pick<DataSource<T>, 'data'>, capacity: Record<string, number>) {
    const rows = 'data' in source ? source.data() : source;
    const windows = new Map<string, { first: number; last: number }>();
    const lanes = new Map<string, Lane>();
    const conflicts: PlanningConflict[] = [];
    const index = new Map<string, { task: T; i: number }>();
    const events = rows.flatMap(task => {
        if (!task.id || windows.has(task.id) || !task.segments.length) throw new RangeError('planning.task');
        let first = Infinity, last = -Infinity;
        const intervals: { start: number; end: number; i: number }[] = [];
        const result = task.segments.map((s, i) => {
            const start = Date.parse(s.start), end = Date.parse(s.end), units = s.units ?? 1;
            const resources = Array.isArray(s.resource) ? s.resource : [s.resource];
            if (!(start < end) || !Number.isFinite(units) || units <= 0 ||
                !resources.length || new Set(resources).size !== resources.length) throw new RangeError('planning.segment');
            if (task.segments.length > 1) intervals.push({ start, end, i });
            first = Math.min(first, start);
            last = Math.max(last, end);
            for (const resource of resources) {
                if (!Object.hasOwn(capacity, resource) || !Number.isFinite(capacity[resource]) || capacity[resource] <= 0) {
                    throw new RangeError('planning.resource');
                }
                let lane = lanes.get(resource);
                if (!lane) lanes.set(resource, lane = []);
                lane.push({ time: start, delta: units, task: task.id }, { time: end, delta: -units, task: task.id });
            }
            const id = task.id + ':' + i;
            index.set(id, { task, i });
            return { id, title: task.title, start: s.start, end: s.end, resource: s.resource };
        });
        // Keep event IDs and source indices stable when edits move a segment across its neighbours.
        let until = -Infinity;
        for (const { start, end, i } of intervals.sort((a, b) => a.start - b.start)) {
            if (start < until) conflicts.push({ kind: 'overlap', id: task.id, related: String(i) });
            until = Math.max(until, end);
        }
        windows.set(task.id, { first, last });
        return result;
    });
    for (const task of rows) for (const dependency of task.after ?? []) {
        const previous = windows.get(dependency);
        if (!previous || previous.last > windows.get(task.id)!.first) {
            conflicts.push({ kind: previous ? 'dependency' : 'missing', id: task.id, related: dependency });
        }
    }
    for (const [resource, lane] of lanes) {
        let used = 0;
        lane.sort((a, b) => a.time - b.time || a.delta - b.delta);
        for (const point of lane) {
            used += point.delta;
            if (point.delta > 0 && used > capacity[resource] + 1e-9) {
                conflicts.push({ kind: 'capacity', id: point.task, related: resource });
            }
        }
    }
    function propose(id: string, change: (segment: Allocation) => Allocation[]) {
        const entry = index.get(id);
        if (!entry) throw new RangeError('planning.unknown');
        const { task, i } = entry;
        const segments = task.segments.slice();
        segments.splice(i, 1, ...change(segments[i]));
        const item = { ...task, segments };
        const proposed = rows.map(row => row === task ? item : row);
        const issues: PlanningConflict[] = resourcePlan(proposed, capacity).conflicts;
        return { item, conflicts: issues };
    }
    function split(id: string, at: string) {
        return propose(id, s => [{ ...s, end: at }, { ...s, start: at }]);
    }
    function change(id: string, to: Pick<Allocation, 'start' | 'end'> & { resource?: string | string[] }) {
        return propose(id, s => [{ ...s, start: to.start, end: to.end, resource: to.resource ?? s.resource }]);
    }
    return { events, conflicts, change, split };
}
