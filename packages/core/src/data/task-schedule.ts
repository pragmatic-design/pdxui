import { addDays } from '../calendar/calendar-engine';

/** A constraint between start (S) or finish (F) boundaries of two tasks. */
export interface TaskLink {
    from: string;
    /** Predecessor boundary first. Defaults to finish-to-start. */
    type?: 'FS' | 'SS' | 'FF' | 'SF';
    /** Whole working days. Negative values allow overlap. */
    lag?: number;
}

/** A whole-day task, or a zero-duration milestone at the start of a workday. */
export type ScheduleTask = {
    id: string;
    duration: number;
    milestone?: boolean;
    /** A YYYY-MM-DD lower bound. Closed days roll forward. */
    earliest?: string;
    /** Inclusive deadline. A closed day accepts work finished on the preceding open day. */
    latestFinish?: string;
    /** Finish-to-start prerequisites with no lag. */
    after?: readonly string[];
    links?: readonly TaskLink[];
};

export interface ScheduledTask<T extends ScheduleTask> {
    task: T;
    id: string;
    /** Zero-based index into the supplied workdays. */
    offset: number;
    /** First start index permitted by prerequisites when move() replaces earliest. */
    minStartOffset: number;
    /** Last start index permitted by the calendar and all downstream deadlines. */
    maxStartOffset: number;
    start: string;
    /** Last working day, inclusive. */
    finish: string;
    /** Workdays this task may slip without delaying the project or missing a deadline. */
    float: number;
    critical: boolean;
}

function checkDate(day: string): void {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(day) || addDays(day, 0) !== day) {
        throw new RangeError(`Invalid calendar date: ${day}`);
    }
}

/**
 * Schedule whole workdays in dependency order, returning rows in input order.
 * Supply a strictly increasing calendar of available ISO dates, omitting holidays.
 * The entire edit fails on an invalid graph or if any task exceeds the calendar.
 * The input is left untouched, so the caller can keep the previous valid plan.
 */
export function scheduleTasks<T extends ScheduleTask>(
    tasks: readonly T[], workdays: readonly string[],
): ScheduledTask<T>[] {
    const calendar = new Map<string, number>();
    for (let i = 0; i < workdays.length; i++) {
        checkDate(workdays[i]);
        calendar.set(workdays[i], i);
        if (i && workdays[i] <= workdays[i - 1]) throw new RangeError('Workdays must be strictly increasing');
    }
    const ids = new Map<string, number>();
    const next: { to: number; distance: number }[][] = [];
    const pending: number[] = [];
    const ready: number[] = [];
    const offsets = new Array<number>(tasks.length).fill(0);
    const latest = new Array<number>(tasks.length).fill(Infinity);
    function boundary(day: string, inclusiveEnd = false) {
        const open = calendar.get(day);
        if (open !== undefined) return open + Number(inclusiveEnd);
        checkDate(day);
        let low = 0, high = workdays.length;
        while (low < high) {
            const mid = Math.floor((low + high) / 2);
            if (workdays[mid] < day || (inclusiveEnd && workdays[mid] === day)) low = mid + 1;
            else high = mid;
        }
        return low;
    }
    for (const [i, task] of tasks.entries()) {
        if (ids.has(task.id)) throw new RangeError(`Duplicate task: ${task.id}`);
        if (!Number.isSafeInteger(task.duration) || (task.milestone ? task.duration !== 0 : task.duration < 1)) {
            throw new RangeError(`Invalid duration for ${task.id}`);
        }
        ids.set(task.id, i);
        next.push([]);
        pending.push((task.after?.length ?? 0) + (task.links?.length ?? 0));
        if (!pending[i]) ready.push(i);
        if (task.latestFinish !== undefined) {
            latest[i] = boundary(task.latestFinish, true) - Math.max(1, task.duration);
        }
    }
    // Every edge reduces to start[to] >= start[from] + distance. Finish is exclusive.
    function connect(to: number, id: string, type: TaskLink['type'] = 'FS', lag = 0) {
        const from = ids.get(id);
        if (from === undefined) throw new RangeError(`Unknown prerequisite: ${id}`);
        if (!Number.isSafeInteger(lag)) throw new RangeError(`Invalid lag for ${id}`);
        if (!/^[FS]{2}$/.test(type)) throw new RangeError(`Invalid link type for ${id}`);
        const distance = (type[0] === 'F' ? tasks[from].duration : 0)
            - (type[1] === 'F' ? tasks[to].duration : 0) + lag;
        next[from].push({ to, distance });
    }
    for (const [i, task] of tasks.entries()) {
        for (const id of task.after ?? []) connect(i, id);
        for (const link of task.links ?? []) connect(i, link.from, link.type, link.lag);
    }
    // Kahn's algorithm. A long chain needs neither recursion nor queue shifts.
    const result = new Array<ScheduledTask<T>>(tasks.length);
    let projectEnd = 0;
    for (let i = 0; i < ready.length; i++) {
        const index = ready[i];
        const task = tasks[index];
        const minStartOffset = offsets[index];
        const offset = task.earliest === undefined ? minStartOffset : Math.max(minStartOffset, boundary(task.earliest));
        const end = offset + task.duration;
        if (end > workdays.length || offset >= workdays.length) throw new RangeError(`Calendar too short for ${task.id}`);
        if (offset > latest[index]) throw new RangeError(`Missed deadline for ${task.id}`);
        // Moving replaces this task's own earliest date. Its predecessors remain fixed.
        const last = Math.max(1, task.duration);
        result[index] = {
            task, id: task.id, offset, start: workdays[offset], finish: workdays[offset + last - 1],
            minStartOffset, maxStartOffset: Math.min(latest[index], workdays.length - last),
            float: 0, critical: false,
        };
        projectEnd = Math.max(projectEnd, end);
        for (const { to, distance } of next[index]) {
            offsets[to] = Math.max(offsets[to], offset + distance);
            if (--pending[to] === 0) ready.push(to);
        }
    }
    if (ready.length !== tasks.length) throw new RangeError('Cycle in task dependencies');
    // Float preserves the current project end. A move can delay that end, but must
    // still leave every successor (even a zero-day milestone) on the calendar.
    for (let i = ready.length - 1; i >= 0; i--) {
        const index = ready[i];
        const row = result[index];
        let limit = Math.min(latest[index], projectEnd - row.task.duration);
        for (const { to, distance } of next[index]) {
            limit = Math.min(limit, latest[to] - distance);
            row.maxStartOffset = Math.min(row.maxStartOffset, result[to].maxStartOffset - distance);
        }
        latest[index] = limit;
        row.float = limit - row.offset;
        row.critical = row.float === 0;
    }
    return result;
}
