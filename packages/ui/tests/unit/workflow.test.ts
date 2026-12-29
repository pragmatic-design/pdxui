import { describe, expect, it } from 'vitest';
import type { DiagramDocument } from '../../src/diagram/document';
import { readMermaidFlowchart } from '../../src/diagram/mermaid';
import { compileWorkflow, createWorkflowTimeline, replayWorkflow, type WorkflowEvent } from '../../src/diagram/workflow';

function request(): DiagramDocument {
    return {
        version: 1,
        nodes: ['start', 'review', 'fix', 'done', 'rejected'].map((id, i) => ({
            id, label: id, x: i * 120, y: 0, width: 100, height: 40,
        })),
        links: [
            { id: 'submit', from: 'start', to: 'review' },
            { id: 'approve', from: 'review', to: 'done', label: 'Approve' },
            { id: 'reject', from: 'review', to: 'rejected', label: 'Reject' },
            { id: 'ask', from: 'review', to: 'fix', label: 'Revise' },
            { id: 'resubmit', from: 'fix', to: 'review' },
        ],
    };
}

describe('workflow definition', () => {
    it('reuses imported diagram IDs, ports and branch labels without an editor', () => {
        const { document } = readMermaidFlowchart('flowchart LR\nA[Send] --> B{Review}\nB -->|Yes| C[Publish]\nB -->|No| D[Return]');
        const plan = compileWorkflow(document);
        expect(plan.document).toBe(document);
        expect(plan.issues).toEqual([]);
        expect(plan.entry).toBe('A');
        expect(plan.outgoing.get('B')?.map(edge => edge.label)).toEqual(['Yes', 'No']);
        expect(replayWorkflow(plan, document.links.slice(0, 2).map(edge => ({ id: edge.id, via: edge.id }))))
            .toMatchObject({ current: 'C', status: 'completed' });
    });

    it('allows a review cycle with an exit, identifies unreachable nodes and traps', () => {
        const doc = request();
        expect(compileWorkflow(doc).issues).toEqual([]);
        doc.links[4].to = 'fix';
        doc.nodes.push({ ...doc.nodes[0], id: 'orphan' });
        doc.links.push({ id: 'loop', from: 'orphan', to: 'orphan' });
        const plan = compileWorkflow(JSON.stringify(doc));
        expect(plan.issues).toContainEqual({ code: 'no-exit', id: 'fix' });
        expect(plan.issues).toContainEqual({ code: 'unreachable', id: 'orphan' });
        expect(() => replayWorkflow(plan, [])).toThrow(/invalid-definition/);
    });

    it('detects ambiguous starts, missing endpoints, ambiguous choices and hidden routes', () => {
        const doc = request();
        doc.links[2].label = ' Approve ';
        doc.links[3].label = ' ';
        doc.links[1].arrow = 'both';
        doc.layers = [{ id: 'private', label: 'Draft', hidden: true }];
        doc.nodes[2].layer = 'private';
        const { issues } = compileWorkflow(doc);
        expect(issues).toContainEqual({ code: 'choice-label', id: 'ask' });
        expect(issues).toContainEqual({ code: 'duplicate-choice', id: 'reject' });
        expect(issues).toContainEqual({ code: 'direction', id: 'approve' });
        expect(issues).toContainEqual({ code: 'hidden-step', id: 'fix' });
        doc.nodes.push({ ...doc.nodes[0], id: 'other-start' });
        expect(compileWorkflow(doc).issues).toContainEqual({ code: 'entry' });
        doc.links[1].to = 'unknown';
        expect(() => compileWorkflow(doc)).toThrow(/unknown node/);
        expect(compileWorkflow({ version: 1, nodes: [], links: [] }).issues).toContainEqual({ code: 'entry' });
    });

    it('shows the implied direction without modifying a source or accepting invisible choices', () => {
        const doc = request();
        const plan = compileWorkflow(doc);
        expect(plan.document.links.every(edge => edge.arrow === 'end')).toBe(true);
        expect(plan.transitions.get('submit')).toBe(plan.document.links[0]);
        expect(doc.links[0].arrow).toBeUndefined();
        doc.links[0].hidden = true;
        doc.nodes[1].label = '  ';
        expect(compileWorkflow(doc).issues).toEqual([
            { code: 'step-label', id: 'review' }, { code: 'hidden-transition', id: 'submit' },
        ]);
    });

    it('handles frame annotations without treating them as steps', () => {
        const doc = request();
        doc.nodes.push({ ...doc.nodes[0], id: 'frame', shape: 'frame' });
        doc.nodes[1].parent = 'frame';
        expect(compileWorkflow(doc).issues).toEqual([]);
        doc.links.push({ id: 'invalid', from: 'review', to: 'frame' });
        expect(compileWorkflow(doc).issues).toContainEqual({ code: 'frame-transition', id: 'invalid' });
    });

    it('handles a deep chain without recursion', () => {
        const nodes = Array.from({ length: 10000 }, (_, i) => ({
            id: String(i), label: String(i), x: i * 100, y: 0, width: 80, height: 40,
        }));
        const links = nodes.slice(1).map((node, i) => ({ id: 'edge' + i, from: String(i), to: node.id }));
        const plan = compileWorkflow({ version: 1, nodes, links });
        const trace = replayWorkflow(plan, links.map(edge => ({ id: edge.id, via: edge.id })));
        expect(trace.current).toBe('9999');
        expect(trace.visits.size).toBe(10000);
    });
});

describe('workflow execution trace', () => {
    const plan = compileWorkflow(request());
    const events: WorkflowEvent[] = [
        { id: 'a', via: 'submit' },
        { id: 'b', via: 'ask' },
        { id: 'c', type: 'fail', note: 'Offline' },
        { id: 'd', type: 'retry' },
        { id: 'e', via: 'resubmit' },
        { id: 'f', via: 'approve' },
    ];
    it('replays a selected point in the history and counts repeated visits', () => {
        const earlier = replayWorkflow(plan, events, 3);
        expect(earlier).toMatchObject({ status: 'failed', current: 'fix' });
        expect(earlier.visits.get('review')).toBe(1);
        expect(earlier.taken.has('approve')).toBe(false);
        const trace = replayWorkflow(plan, events);
        expect(trace).toMatchObject({ current: 'done', status: 'completed' });
        expect(trace.visits.get('review')).toBe(2);
        expect(trace.taken.get('ask')).toBe(1);
        expect(trace.visits.has('rejected')).toBe(false);
        expect(replayWorkflow(plan, [{ id: 'a', type: 'cancel' }]).status).toBe('cancelled');
    });
    it('refuses inconsistent history at the offending event', () => {
        expect(() => replayWorkflow(plan, [{ id: 'b', via: 'approve' }])).toThrow(/transition.*0/);
        expect(() => replayWorkflow(plan, [events[0], events[0]])).toThrow(/event-id.*1/);
        expect(() => replayWorkflow(plan, [events[3]])).toThrow(/retry.*0/);
        expect(() => replayWorkflow(plan, [...events.slice(0, 3), events[4]])).toThrow(/failed.*3/);
        expect(() => replayWorkflow(plan, [...events, { id: 'g', via: 'submit' }])).toThrow(/finished.*6/);
        expect(() => replayWorkflow(plan, events, -1)).toThrow(RangeError);
        expect(() => replayWorkflow(plan, events, 7)).toThrow(RangeError);
    });

    it('reuses the prefix and reverses only the requested steps, including failed attempts', () => {
        const timeline = createWorkflowTimeline(plan);
        const first = timeline.seek(events, 5);
        expect(first.current).toBe('review');
        expect(timeline.stepAt(3)).toBe('fix');
        const prev = timeline.seek(events, 3);
        expect(prev.visits).toBe(first.visits);
        expect(prev.status).toBe('failed');
        expect(prev.visits.get('review')).toBe(1);
        expect(prev.taken.has('resubmit')).toBe(false);
        expect(timeline.seek(events, 0).visits).toEqual(new Map([['start', 1]]));
        for (const i of [1, 4, 2, 6, 5, 3, 0, 6]) {
            expect(timeline.seek(events, i)).toMatchObject(replayWorkflow(plan, events, i));
        }
    });

    it('reconciles an earlier correction and recovers after an invalid event', () => {
        const timeline = createWorkflowTimeline(plan);
        timeline.seek(events);
        const shorter = [events[0], { id: 'b', via: 'reject' }];
        expect(timeline.seek(shorter)).toMatchObject({ current: 'rejected', status: 'completed' });
        expect(() => timeline.seek([...shorter, events[5]])).toThrow(/finished.*2/);
        expect(timeline.seek(events)).toMatchObject(replayWorkflow(plan, events));
        expect(() => timeline.seek([events[0], events[0]])).toThrow(/event-id.*1/);
        expect(timeline.seek([events[0], { id: 'b', type: 'cancel' }]).status).toBe('cancelled');
        expect(timeline.stepAt(3)).toBeUndefined();
        expect(() => timeline.seek([], 1)).toThrow(RangeError);
    });
});
