import { signal, type HistoryOptions } from '@pdxui/core';
import type { Point } from '../drawing/geometry';
import type { DiagramDocument, DiagramLink, DiagramNode } from './document';
import { createDiagramEditor, type DiagramEditor } from './editor';
import { sessions } from './layout';
import { workflowPlan } from './workflow-plan';
import { createWorkflowTimeline, type WorkflowEvent, type WorkflowPlan, type WorkflowTrace } from './workflow';

export { renameDiagramLink } from './editor';

export interface WorkflowStepOptions {
    /** Include an incoming transition from this step in the same history entry. */
    from?: string;
    /** A human-readable outcome. Never interpreted as code. */
    choice?: string;
    /** Explicit document coordinates. By default, find room to the right of the parent. */
    at?: Point;
    shape?: Exclude<DiagramNode['shape'], 'frame'>;
}

export type SimulationAction = { via: string; type?: 'transition' } | { type: 'fail' | 'retry' | 'cancel'; via?: never };

export interface WorkflowSimulation {
    /** Frozen revision by convention, independent of subsequent editor commands. */
    readonly plan: WorkflowPlan;
    events(): WorkflowEvent[];
    /** The count maps follow the simulation cursor. Treat events and counts as read-only. */
    trace(): WorkflowTrace;
    send(action: SimulationAction): void;
    back(): boolean;
    reset(): void;
}

export interface WorkflowEditor {
    /** Shared commands, selection and undo history. */
    diagram: DiagramEditor;
    /** Reactive, cached until the next diagram change. */
    plan(): WorkflowPlan;
    append(label: string, options?: WorkflowStepOptions): string;
    /** Save incomplete drafts, including any unresolved workflow issues. */
    save(): string;
    /** Return the validated definition for the application to publish, or null if incomplete. */
    publish(): string | null;
    /** Try a path in the current revision, without executing application actions. */
    simulate(): WorkflowSimulation;
}

// The cursor sees the same private prefix throughout a run. Copy only when a consumer
// reads the public event array, so previously published logs remain independent.
function simulation(plan: WorkflowPlan): WorkflowSimulation {
    const cursor = createWorkflowTimeline(plan);
    const log: WorkflowEvent[] = [];
    const trace = signal(cursor.seek(log));
    let snapshot: WorkflowEvent[] | undefined;
    let sequence = 0;
    function apply(length: number) {
        let next: WorkflowTrace;
        try { next = cursor.seek(log, length); }
        catch (error) {
            // Only a new event can fail validation. Leave the published prefix intact.
            log.pop();
            throw error;
        }
        log.length = length;
        snapshot = undefined;
        trace.set(next);
    }
    return {
        plan,
        events() {
            trace();
            return snapshot ??= log.slice();
        },
        trace: () => trace(),
        send(action) {
            log.push({ ...action, id: String(++sequence) });
            apply(log.length);
        },
        back() {
            if (!log.length) return false;
            apply(log.length - 1);
            return true;
        },
        reset() { apply(0); },
    };
}

function space(nodes: DiagramNode[], parent: DiagramNode | undefined, width: number, height: number) {
    const x = parent ? parent.x + parent.width + 112 : 0;
    let y = parent ? parent.y + (parent.height - height) / 2 : 0;
    const column = nodes.filter(n => n.shape !== 'frame' && n.x < x + width + 24 && n.x + n.width + 24 > x);
    for (const n of column.sort((a, b) => a.y - b.y)) {
        if (n.y >= y + height + 40) break;
        y = Math.max(y, n.y + n.height + 40);
    }
    return { x, y };
}

/** Author a versioned workflow, using the same model for drawing, validation and rehearsal. */
export function createWorkflowEditor(
    input: DiagramDocument | string = { version: 1, nodes: [], links: [] }, options?: HistoryOptions,
): WorkflowEditor {
    const source = createDiagramEditor(input, options);
    const initial = source.document.peek();
    let cached = workflowPlan(initial, sessions.get(source.document)!.graph());
    // Only a generic diagram with implicit arrows needs converting on import.
    let revision = cached.document;
    const diagram = initial === revision ? source : createDiagramEditor(revision, options);
    const session = sessions.get(diagram.document)!;
    function plan() {
        const doc = diagram.document();
        if (doc !== revision) {
            cached = workflowPlan(doc, session.graph());
            revision = doc;
        }
        return cached;
    }
    function append(label: string, { from, choice, at, shape = 'rectangle' }: WorkflowStepOptions = {}) {
        const graph = session.graph();
        const doc = diagram.document();
        const member = from === undefined ? undefined : graph.members.get(from);
        const parent = member?.index === undefined ? undefined : doc.nodes[member.index];
        if (from !== undefined && (!parent || parent.shape === 'frame' || member?.state.hidden)) {
            throw new RangeError('workflow.source: ' + from);
        }
        const id = session.fresh();
        const width = 156, height = shape === 'diamond' ? 100 : 64;
        const { x, y } = at ?? space(doc.nodes, parent, width, height);
        const node: DiagramNode = { id, label, shape, width, height, x, y };
        const links: DiagramLink[] = [];
        if (parent) {
            const link: DiagramLink = { id: session.fresh(), from: parent.id, to: id, arrow: 'end' };
            if (choice !== undefined) link.label = choice;
            links.push(link);
        }
        session.insert({ nodes: [node], groups: [], links }, [id]);
        return id;
    }
    function save() { return JSON.stringify(plan().document); }
    return { diagram, plan, append, save, publish: () => plan().issues.length ? null : save(), simulate: () => simulation(plan()) };
}
