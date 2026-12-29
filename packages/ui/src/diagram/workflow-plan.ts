import type { DiagramDocument, DiagramLink, DiagramNode } from './document';
import { inspect } from './schema';

/** Use stable diagram IDs for diagnostics so a designer can reveal the offending item. */
export type WorkflowIssue =
    | { code: 'entry' }
    | { code: 'hidden-step' | 'step-label' | 'unreachable' | 'no-exit' | 'direction' |
        'hidden-transition' | 'choice-label' | 'duplicate-choice' | 'frame-transition'; id: string };

export interface WorkflowPlan {
    /** Treat this document and its records as immutable until the next compilation. */
    document: DiagramDocument;
    entry: string | null;
    steps: ReadonlyMap<string, DiagramNode>;
    transitions: ReadonlyMap<string, DiagramLink>;
    outgoing: ReadonlyMap<string, readonly DiagramLink[]>;
    issues: readonly WorkflowIssue[];
}

// Use iterative traversals even for deeply nested review paths.
function reachable(seeds: string[], edges: Map<string, DiagramLink[]>, end: 'from' | 'to') {
    const seen = new Set(seeds);
    for (const id of seen) {
        for (const edge of edges.get(id)!) seen.add(edge[end]);
    }
    return seen;
}

/** Validate a single active path. A revision loop may return to a previous
 * step, but every step must still be able to reach a terminal. Layout frames
 * are decoration. A hidden step or link cannot silently change the rules. */
export function compileWorkflow(input: DiagramDocument | string): WorkflowPlan {
    const graph = inspect(typeof input === 'string' ? JSON.parse(input) : input);
    return workflowPlan(graph.doc, graph);
}

// An editor already maintains this index across commits and history navigation.
export function workflowPlan(doc: DiagramDocument, { members, layers }: ReturnType<typeof inspect>): WorkflowPlan {
    // Generic diagrams omit arrowheads by default. In a workflow an omitted
    // direction follows from -> to. Keep an editor's original document intact.
    const document: DiagramDocument = doc.links.some(link => link.arrow === undefined)
        ? { ...doc, links: doc.links.map(link => link.arrow === undefined ? { ...link, arrow: 'end' } : link) }
        : doc;
    const steps = new Map<string, DiagramNode>();
    const transitions = new Map<string, DiagramLink>();
    const outgoing = new Map<string, DiagramLink[]>();
    const incoming = new Map<string, DiagramLink[]>();
    const issues: WorkflowIssue[] = [];
    for (const node of doc.nodes) {
        if (node.shape === 'frame') continue;
        const { id } = node;
        if (members.get(id)!.state.hidden) issues.push({ code: 'hidden-step', id });
        if (!node.label.trim()) issues.push({ code: 'step-label', id });
        steps.set(id, node);
        incoming.set(id, []);
        outgoing.set(id, []);
    }
    for (const edge of document.links) {
        const { id, from, to } = edge;
        if (!steps.has(from) || !steps.has(to)) {
            issues.push({ code: 'frame-transition', id });
            continue;
        }
        if (edge.arrow !== 'end') issues.push({ code: 'direction', id });
        if (edge.hidden || (edge.layer && layers.get(edge.layer)!.hidden)) issues.push({ code: 'hidden-transition', id });
        transitions.set(id, edge);
        outgoing.get(from)!.push(edge);
        incoming.get(to)!.push(edge);
    }
    const starts: string[] = [];
    const ends: string[] = [];
    for (const [id, choices] of outgoing) {
        if (!incoming.get(id)!.length) starts.push(id);
        if (!choices.length) ends.push(id);
        if (choices.length < 2) continue;
        const labels = new Set<string>();
        for (const choice of choices) {
            const label = choice.label?.trim();
            if (!label) issues.push({ code: 'choice-label', id: choice.id });
            else if (labels.has(label)) issues.push({ code: 'duplicate-choice', id: choice.id });
            else labels.add(label);
        }
    }
    const entry = starts.length === 1 ? starts[0] : null;
    if (entry === null) issues.push({ code: 'entry' });
    const accessible = reachable(starts, outgoing, 'to');
    const terminating = reachable(ends, incoming, 'from');
    for (const id of steps.keys()) {
        if (!accessible.has(id)) issues.push({ code: 'unreachable', id });
        else if (!terminating.has(id)) issues.push({ code: 'no-exit', id });
    }
    return { document, entry, steps, transitions, outgoing, issues };
}
