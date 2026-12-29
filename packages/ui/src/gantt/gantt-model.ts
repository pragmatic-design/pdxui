import type { ScheduleTask, ScheduledTask, TaskLink, Signal } from '@pdxui/core';
import { rankBetween } from '../shared/rank';
import { fixedWindow } from '../shared/fixed-window';
import { uiString } from '../shared/i18n';
import './gantt-strings';

export type GanttTask = ScheduleTask & {
    title: string;
    parent?: string | null;
    /** Numeric rank among siblings. Defaults to the record's index. */
    order?: number;
    resource?: string;
    progress?: number;
    baselineStart?: string;
    baselineFinish?: string;
};

// Only subscribers to the active task read delta. Other bars and paths keep
// their original geometry as the pointer crosses working days.
export interface GanttGesture {
    id: string;
    start: number;
    pointer: number;
    direction: number;
    delta: Signal<number>;
    from?: number;
    adjust?: 'duration' | 'progress';
}

export const rowHeight = 56;
export const linkTypes = ['FS', 'SS', 'FF', 'SF'] as const;

export type GanttRow = ScheduledTask<GanttTask> & {
    index: number;
    depth: number;
    branch: boolean;
    open: boolean;
    baseline?: { start: number; length: number };
    predecessors: (TaskLink & { index: number; title: string })[];
};

type Plan = ScheduledTask<GanttTask>[];

function layout(plan: Plan, collapsed: string[]) {
    // scheduleTasks already enforces unique IDs. Index each task once, even
    // when it is hidden but needed as a predecessor of a visible task.
    const closed = new Set(collapsed);
    const order = plan.map(({ id, task }, source) => ({
        id, parent: task.parent ?? null, rank: task.order ?? source, source, index: -1, depth: 0, branch: false, open: !closed.has(id),
    }));
    const byId = new Map<string, typeof order[number]>();
    const groups = new Map<string | null, typeof order>();
    for (const row of order) {
        if (!Number.isFinite(row.rank)) throw new RangeError(uiString('gantt', 'invalidOrder'));
        byId.set(row.id, row);
        const siblings = groups.get(row.parent);
        if (siblings) siblings.push(row);
        else groups.set(row.parent, [row]);
    }
    if (plan.some(row => row.task.order != null)) {
        for (const siblings of groups.values()) if (siblings.length > 1) siblings.sort((a, b) => a.rank - b.rank);
    }
    const stack = groups.get(null)?.slice() ?? [];
    const rows = [];
    let visited = 0;
    stack.reverse();
    while (stack.length) {
        const row = stack.pop()!;
        visited++;
        if (row.depth >= 0) {
            row.index = rows.length;
            rows.push(row);
        }
        const group = groups.get(row.id);
        if (!group) continue;
        row.branch = true;
        const depth = row.index >= 0 && row.open ? row.depth + 1 : -1;
        for (let i = group.length - 1; i >= 0; i--) {
            group[i].depth = depth;
            stack.push(group[i]);
        }
    }
    // A missing parent or a cycle leaves rows unreachable from every root.
    if (visited !== order.length) {
        const orphan = order.find(row => row.parent != null && !byId.has(row.parent));
        throw new RangeError(orphan ? uiString('gantt', 'missingParent').replaceAll('{id}', () => orphan.parent!) : uiString('gantt', 'cycle'));
    }
    return { order, rows, groups, byId, collapsed: collapsed.slice() };
}

/** Keep only the hierarchy between edits. Dates and predecessor labels always
 * come from the current plan, including changes to collapsed predecessors. */
export function createGanttOutline() {
    let last: ReturnType<typeof layout> | undefined;
    return (plan: Plan, days: string[], collapsed: string[]) => {
        if (!last || last.order.length !== plan.length || last.collapsed.length !== collapsed.length
            || last.collapsed.some((id, i) => collapsed[i] !== id)
            || last.order.some((r, i) => r.id !== plan[i].id || r.parent !== (plan[i].task.parent ?? null)
                || r.rank !== (plan[i].task.order ?? i))) {
            last = layout(plan, collapsed);
        }
        const { rows, byId, groups } = last;
        const dates = new Map(days.map((day, i) => [day, i]));
        const baselines = new Map<string, { start: number; length: number }>();
        for (const { task } of plan) {
            const progress = task.progress ?? 0;
            if (!Number.isFinite(progress) || progress < 0 || progress > 100) throw new RangeError(uiString('gantt', 'progress'));
            if (task.baselineStart || task.baselineFinish) {
                const start = dates.get(task.baselineStart ?? '');
                const end = dates.get(task.baselineFinish ?? '');
                if (start === undefined || end === undefined || end < start) throw new RangeError(uiString('gantt', 'baseline'));
                baselines.set(task.id, { start, length: end - start + 1 });
            }
        }
        // Materialise only the visible rows and the inspected task.
        function row(index: number): GanttRow {
            const { source, depth, branch, open } = rows[index];
            const entry = plan[source];
            const { after = [], links = [] } = entry.task;
            const predecessors = [...after.map(from => ({ from })), ...links].map(link => {
                const from = byId.get(link.from)!;
                return { ...link, index: from.index, title: plan[from.source].task.title };
            });
            return { ...entry, index, depth, branch, open, baseline: baselines.get(entry.id), predecessors };
        }
        function get(id: string) {
            const index = byId.get(id)?.index ?? -1;
            return index < 0 ? undefined : row(index);
        }
        // Only a selected task needs resizing bounds. Reuse scheduled latest starts,
        // including hidden successors, without rescheduling for each pointer sample.
        function durationLimits(selected: GanttRow) {
            const { id, offset, task } = selected;
            let min = 1;
            let max = days.length - offset;
            const deadline = task.latestFinish;
            if (deadline) {
                let lo = task.duration, hi = max;
                while (lo < hi) {
                    const mid = Math.ceil((lo + hi) / 2);
                    if (days[offset + mid - 1] <= deadline) lo = mid;
                    else hi = mid - 1;
                }
                max = lo;
            }
            // If only a finish constraint holds the task at its current start,
            // lengthening it would otherwise move its start backwards.
            let pin = offset > 0 && (!task.earliest || task.earliest <= days[offset - 1]);
            for (const { from, type = 'FS', lag = 0 } of selected.predecessors) {
                const before = plan[byId.get(from)!.source];
                const bound = before.offset + (type[0] === 'F' ? before.task.duration : 0) + lag - offset;
                if (type[1] === 'F') min = Math.max(min, bound);
                else if (bound === 0) pin = false;
            }
            for (const next of plan) {
                const room = next.maxStartOffset - offset;
                if (next.task.after?.includes(id)) max = Math.min(max, room);
                if (next.task.links) for (const link of next.task.links) {
                    if (link.from !== id || link.type?.[0] === 'S') continue;
                    max = Math.min(max, room + (link.type === 'FF' ? next.task.duration : 0) - (link.lag ?? 0));
                }
            }
            return { min, max, pin };
        }
        const taskAt = (id: string) => plan[byId.get(id)!.source].task;
        function siblings(id: string) {
            const item = byId.get(id)!;
            return groups.get(item.parent)!;
        }
        // A visible branch occupies a single interval, even when the last
        // descendant is outside the virtual window.
        function past(index: number) {
            const depth = rows[index].depth;
            while (++index < rows.length && rows[index].depth > depth) { /* include the whole subtree */ }
            return index;
        }
        function arrange(id: string, target: string | null, place: 'before' | 'after' | 'inside'): GanttTask[] {
            const item = byId.get(id);
            const anchor = target === null ? undefined : byId.get(target);
            if (!item || (target !== null && !anchor)) throw new RangeError(uiString('gantt', 'missingTask'));
            const changeParent = place === 'inside';
            const parent = changeParent ? target : item.parent;
            if (changeParent) {
                if (parent === item.parent) return [];
                for (let node = anchor; node; node = node.parent === null ? undefined : byId.get(node.parent)) {
                    if (node === item) throw new RangeError(uiString('gantt', 'cycle'));
                }
            } else if (!anchor || anchor === item || anchor.parent !== parent) return [];
            const group = groups.get(parent) ?? [];
            const rest = group.filter(r => r !== item);
            const at = changeParent ? rest.length : rest.indexOf(anchor!) + Number(place === 'after');
            if (item === group[at]) return [];
            const value = rankBetween(rest[at - 1]?.rank, rest[at]?.rank);
            const task = changeParent ? { ...taskAt(id), parent } : taskAt(id);
            if (value !== undefined) return [{ ...task, order: value }];
            // Adjacent floats or equal ranks. Repair just this group, in one undo step.
            const changed = [{ ...task, order: at }];
            rest.forEach((other, i) => {
                const order = i < at ? i : i + 1;
                if (other.rank !== order) changed.push({ ...taskAt(other.id), order });
            });
            return changed;
        }
        function lastRank(parent?: string) {
            return groups.get(parent ?? null)?.at(-1)?.rank;
        }
        return {
            length: rows.length, arrange, past, siblings, lastRank, durationLimits, hasBaseline: baselines.size > 0,
            row, get, sourceAt: (i: number) => plan[rows[i].source],
        };
    };
}

export type Outline = ReturnType<ReturnType<typeof createGanttOutline>>;

// Include both 2px gutters. The zero-day milestone still has a 32px minimum hit area.
export function taskSpan(task: GanttTask, unit: number) {
    return task.milestone ? Math.max(36, unit * 0.4) : task.duration * unit;
}

export function anchor(row: ScheduledTask<GanttTask>, finish: boolean, unit: number) {
    const start = row.offset * unit;
    if (!row.task.milestone) return finish ? start + taskSpan(row.task, unit) - 2 : start + 2;
    // The marker is a 16px square rotated 45 degrees inside the transparent button.
    return start + taskSpan(row.task, unit) / 2 + (finish ? 8 : -8) * Math.SQRT2;
}

export function linkRoute(y1: number, y2: number, finish: boolean, right: boolean) {
    const turn = y2 + (y1 < y2 ? -1 : 1) * rowHeight / 2;
    const entry = right ? 1 : -1;
    const stem = ' ' + y1 + 'h' + (finish ? 9 : -9) + 'V' + turn + 'H';
    const head = 'l' + entry * 4 + ' -4m0 8l' + (-entry * 4) + ' -4';
    return (x: number, end: number) => 'M' + x + stem + (end + entry * 10) + 'V' + y2 + 'H' + end + head;
}

/** Work only on incoming links of visible successors. The SVG clips distant predecessors. */
export function ganttWindow(all: Outline, top: number, height: number, unit: number) {
    const [first, end] = fixedWindow(all.length, rowHeight, top, height, 3);
    const rows: GanttRow[] = [];
    for (let i = first; i < end; i++) rows.push(all.row(i));
    const edges = [];
    for (const to of rows) {
        for (const [i, link] of to.predecessors.entries()) {
            if (link.index < 0) continue;
            const from = all.sourceAt(link.index);
            const kind = link.type ?? 'FS';
            const finish = kind[0] === 'F', right = kind[1] === 'F';
            const x1 = anchor(from, finish, unit);
            const x2 = anchor(to, right, unit);
            const y1 = (link.index - first + 0.5) * rowHeight;
            const y2 = (to.index - first + 0.5) * rowHeight;
            const source = from.id, target = to.id;
            const route = linkRoute(y1, y2, finish, right);
            const path = route(x1, x2);
            // Only incident links need a new path until the drop schedules the project.
            edges.push({ key: JSON.stringify([target, i]), target, path,
                preview(move: GanttGesture | null) {
                    if (!move || move.from != null || (move.id !== source && move.id !== target)) return path;
                    if (move.adjust === 'progress' || (move.adjust === 'duration' &&
                        !(move.id === source ? finish : right))) return path;
                    const dx = move.delta() * unit;
                    if (!dx) return path;
                    return move.id === source ? route(x1 + dx, x2) : route(x1, x2 + dx);
                },
            });
        }
    }
    return { rows, edges, top: first * rowHeight, height: rows.length * rowHeight };
}
