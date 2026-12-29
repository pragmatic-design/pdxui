import type { WorkflowPlan } from './workflow-plan';

export { compileWorkflow, type WorkflowIssue, type WorkflowPlan } from './workflow-plan';

/** Ordered observations supplied by the application. No expressions are evaluated. */
export type WorkflowEvent = { id: string; note?: string; at?: string } & (
    { type?: 'transition'; via: string } | { type: 'fail' | 'retry' | 'cancel'; via?: never }
);

export interface WorkflowTrace {
    current: string;
    status: 'running' | 'failed' | 'cancelled' | 'completed';
    visits: ReadonlyMap<string, number>;
    taken: ReadonlyMap<string, number>;
}

export class WorkflowTraceError extends RangeError {
    constructor(
        readonly code: 'invalid-definition' | 'event-id' | 'finished' | 'failed' | 'retry' | 'transition' | 'event',
        readonly index: number,
    ) {
        super(code + '[' + index + ']');
    }
}

type State = { current: string; status: WorkflowTrace['status'] };

function initial(plan: WorkflowPlan): State {
    if (plan.entry === null || plan.issues.length) throw new WorkflowTraceError('invalid-definition', -1);
    return { current: plan.entry, status: plan.outgoing.get(plan.entry)!.length ? 'running' : 'completed' };
}

function checkCount(events: readonly WorkflowEvent[], count: number) {
    if (!Number.isInteger(count) || count < 0 || count > events.length) throw new RangeError('PDX_WORKFLOW_EVENT_COUNT');
}

// Validate before publishing a step. An invalid suffix cannot consume an ID or a visit.
function advance(plan: WorkflowPlan, state: State, seen: Set<string>, event: WorkflowEvent, i: number) {
    if (typeof event?.id !== 'string' || !event.id.trim() || seen.has(event.id)) {
        throw new WorkflowTraceError('event-id', i);
    }
    const { status, current } = state;
    if (status === 'completed' || status === 'cancelled') throw new WorkflowTraceError('finished', i);
    const type = event.type;
    if (type !== undefined && type !== 'transition' && event.via !== undefined) throw new WorkflowTraceError('event', i);
    if (type === 'cancel') state.status = 'cancelled';
    else if (type === 'retry') {
        if (status !== 'failed') throw new WorkflowTraceError('retry', i);
        state.status = 'running';
    } else if (status === 'failed') throw new WorkflowTraceError('failed', i);
    else if (type === 'fail') state.status = 'failed';
    else {
        if (type !== undefined && type !== 'transition') throw new WorkflowTraceError('event', i);
        const edge = plan.transitions.get(event.via);
        if (!edge || edge.from !== current) throw new WorkflowTraceError('transition', i);
        state.current = edge.to;
        if (!plan.outgoing.get(edge.to)!.length) state.status = 'completed';
    }
    seen.add(event.id);
}

function adjust(counts: Map<string, number>, key: string, delta: number) {
    const n = (counts.get(key) ?? 0) + delta;
    if (n) counts.set(key, n);
    else counts.delete(key);
}

/** Reconstruct a prefix of the event log. Reaching a terminal ends the run.
 * A failed attempt can only be retried on that step or cancelled. */
export function replayWorkflow(plan: WorkflowPlan, events: readonly WorkflowEvent[], count = events.length): WorkflowTrace {
    checkCount(events, count);
    const state = initial(plan);
    const visits = new Map([[state.current, 1]]);
    const taken = new Map<string, number>();
    const seen = new Set<string>();
    for (let i = 0; i < count; i++) {
        const event = events[i];
        advance(plan, state, seen, event, i);
        if (event.via !== undefined) {
            adjust(visits, state.current, 1);
            adjust(taken, event.via, 1);
        }
    }
    return { ...state, visits, taken };
}

/** A reusable cursor for one run. Replace the event array when editing it.
 * The count maps are live. Use replayWorkflow for an independent snapshot. */
export function createWorkflowTimeline(plan: WorkflowPlan, invalidate?: (step: string, via: string) => void) {
    const start = initial(plan);
    const visits = new Map([[start.current, 1]]);
    const taken = new Map<string, number>();
    const seen = new Set<string>();
    const history: (State & Pick<WorkflowEvent, 'id' | 'type' | 'via'>)[] = [];
    let previous: readonly WorkflowEvent[] | undefined;
    function stepAt(index: number) {
        return index === 0 ? start.current : history[index - 1]?.current;
    }
    function seek(events: readonly WorkflowEvent[], count = events.length): WorkflowTrace {
        checkCount(events, count);
        let prefix = Math.min(history.length, count);
        if (events !== previous) {
            for (let i = 0; i < prefix; i++) {
                const old = history[i], next = events[i];
                if (!next || old.id !== next.id || old.type !== next.type || old.via !== next.via) {
                    prefix = i;
                    break;
                }
            }
        }
        previous = events;
        while (history.length > prefix) {
            const last = history.pop()!;
            seen.delete(last.id);
            if (last.via !== undefined) {
                adjust(visits, last.current, -1);
                adjust(taken, last.via, -1);
                invalidate?.(last.current, last.via);
            }
        }
        const { current, status } = history.at(-1) ?? start;
        const state = { current, status };
        for (let i = prefix; i < count; i++) {
            const event = events[i];
            advance(plan, state, seen, event, i);
            const { id, type, via } = event;
            if (via !== undefined) {
                adjust(visits, state.current, 1);
                adjust(taken, via, 1);
                invalidate?.(state.current, via);
            }
            history.push({ id, type, via, ...state });
        }
        return { ...state, visits, taken };
    }
    return { seek, stepAt };
}
