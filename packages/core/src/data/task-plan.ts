import { computed, signal, untracked } from '../reactivity/signal';
import type { ReadonlySignal } from '../utils/types';
import type { DataSource } from './data-source';
import { createHistory, type History } from './history';
import { scheduleTasks, type ScheduleTask, type ScheduledTask } from './task-schedule';

/** An array seeds an independent editor. A supplied source owns its edits, history and lifetime. */
export type TaskPlanOptions<T extends ScheduleTask> = {
    workdays: readonly string[];
} & ({ tasks: readonly T[]; source?: never } | { source: DataSource<T>; tasks?: never });

type TaskEdit<T> = Partial<Omit<T, 'id'>>;

export interface TaskPlan<T extends ScheduleTask> {
    rows: ReadonlySignal<ScheduledTask<T>[]>;
    history: History | null;
    /** Validate and append a task with its own stable ID as one undoable step. */
    add(task: T): void;
    /** Validate a tentative edit and inspect its effects without changing any record. */
    preview(id: string, patch: TaskEdit<T>): ScheduledTask<T>[];
    /** Commit one edit, including any number of changes to links or constraints. */
    edit(id: string, patch: TaskEdit<T>): void;
    /** Drop on an exact working day. Reject a closed or infeasible date instead of snapping. */
    move(id: string, day: string): void;
}

function projectRecords<T extends ScheduleTask>(options: TaskPlanOptions<T>) {
    const { source } = options;
    if (source) {
        return {
            read: () => source.localRows?.() ?? source.data(),
            history: source.history,
            write: (next: T[], index: number, insert: boolean) => {
                if (insert) source.add(next[index]);
                else source.update(next[index]);
            },
        };
    }
    const local = signal(options.tasks);
    const history = createHistory();
    function replace(index: number, task: T | undefined) {
        const next = local.peek().slice();
        if (task === undefined) next.splice(index, 1);
        else next[index] = task;
        local.set(next);
    }
    // Keep only the changed task pair per step, even for a long project.
    function record(index: number, before: T | undefined, after: T) {
        history.push({ undo: () => replace(index, before), redo: () => replace(index, after) });
    }
    return {
        read: local, history,
        write(next: T[], index: number) {
            const before = local.peek()[index];
            local.set(next);
            record(index, before, next[index]);
        },
    };
}

/** A source can replace a task for a title, progress or resource change.
 * Keep the last validated timing inputs as primitives, including nested
 * links, so a reused record cannot hide a changed deadline or dependency. */
function sourceSchedule<T extends ScheduleTask>(days: readonly string[]) {
    const inputs: unknown[] = [];
    let previous: ScheduledTask<T>[] | undefined;
    return (tasks: readonly T[]) => {
        let i = 0;
        const last = previous;
        previous = undefined;
        let same = last?.length === tasks.length;
        function visit(value: unknown) {
            if (inputs[i] !== value) same = false;
            inputs[i++] = value;
        }
        visit(days.length);
        for (const day of days) visit(day);
        for (const t of tasks) {
            visit(t.id);
            visit(t.duration);
            visit(t.milestone);
            visit(t.earliest);
            visit(t.latestFinish);
            visit(t.after?.length);
            if (t.after) for (const id of t.after) visit(id);
            visit(t.links?.length);
            if (t.links) for (const link of t.links) {
                visit(link.from);
                visit(link.type);
                visit(link.lag);
            }
        }
        inputs.length = i;
        if (same && last) {
            previous = last.map((row, index) => row.task === tasks[index] ? row : { ...row, task: tasks[index] });
        } else {
            previous = scheduleTasks(tasks, days);
        }
        return previous;
    };
}

/**
 * Edit a project shared between a task list and a timeline. Each edit is validated
 * against the complete dependency graph before writing the changed task. Successors
 * derive their dates from that task, so a cascade requires only one write.
 * A remote source must return the prerequisites of the loaded tasks. Call its
 * sync() to save and inspect its error() before leaving the editor.
 */
export function createTaskPlan<T extends ScheduleTask>(options: TaskPlanOptions<T>): TaskPlan<T> {
    const { read, write, history } = projectRecords(options);
    // The local editor publishes the exact array just validated. A shared source
    // may transform the edit, so its projection always follows its own snapshot.
    let prepared: { next: T[]; schedule: ScheduledTask<T>[] } | undefined;
    const shared = options.source && sourceSchedule<T>(options.workdays);
    const rows = computed(() => {
        const current = read();
        if (shared) return shared(current);
        const ready = prepared;
        prepared = undefined;
        return ready?.next === current ? ready.schedule : scheduleTasks(current, options.workdays);
    });

    // Reuse preflight work when the source accepts the proposed timing unchanged.
    const validate = shared ?? ((tasks: T[]) => scheduleTasks(tasks, options.workdays));
    function propose(id: string, patch: Partial<ScheduleTask> | TaskEdit<T>, exact?: string, preview = false) {
        const before = preview ? read() : untracked(read);
        const index = before.findIndex(t => t.id === id);
        if (index < 0) throw new RangeError(`Unknown task: ${id}`);
        const next = before.slice();
        next[index] = { ...before[index], ...patch, id };
        const schedule = preview ? scheduleTasks(next, options.workdays) : validate(next);
        if (exact !== undefined && schedule[index].start !== exact) {
            throw new RangeError(`Cannot start ${id} on ${exact}`);
        }
        return { next, index, schedule };
    }

    function commit(change: ReturnType<typeof propose>, insert = false) {
        if (!options.source) prepared = change;
        untracked(() => write(change.next, change.index, insert));
    }

    return {
        rows, history,
        add(task) {
            const next = [...untracked(read), task];
            commit({ next, index: next.length - 1, schedule: validate(next) }, true);
        },
        preview: (id, patch) => propose(id, patch, undefined, true).schedule,
        edit: (id, patch) => commit(propose(id, patch)),
        move: (id, day) => commit(propose(id, { earliest: day }, day)),
    };
}
