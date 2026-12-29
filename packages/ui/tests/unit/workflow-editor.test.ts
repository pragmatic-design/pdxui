import { describe, expect, it, vi } from 'vitest';
import { effect } from '@pdxui/core';
import { createDiagramEditor, renameDiagramLink } from '../../src/diagram/editor';
import { createWorkflowEditor } from '../../src/diagram/authoring';
import { type DiagramDocument } from '../../src/diagram/document';
import { compileWorkflow, replayWorkflow } from '../../src/diagram/workflow';

function request(): DiagramDocument {
    const box = { width: 140, height: 64, y: 80 };
    return {
        version: 1,
        nodes: [
            { ...box, x: 0, id: 'd1', label: 'Review', ports: [{ id: 'send', x: 1, y: 0.5 }] },
            { ...box, x: 300, id: 'paid', label: 'Paid' },
        ],
        links: [{ id: 'pay', from: 'd1', fromPort: 'send', to: 'paid', label: 'Approved' }],
    };
}

describe('authoring workflow diagrams', () => {
    it('can open a local editor inside an effect without subscribing the owner to every subsequent edit', async () => {
        let session: ReturnType<typeof createWorkflowEditor> | undefined;
        const stop = effect(() => { session = createWorkflowEditor(); });
        try {
            await vi.waitFor(() => expect(session).toBeDefined());
            const original = session!;
            original.append('Draft');
            await Promise.resolve();
            expect(session === original).toBe(true);
        } finally { stop(); }
    });

    it('renames one transition without changing its ID, selection or neighbours and can undo the edit', () => {
        const input = request();
        input.links.push({ id: 'again', from: 'paid', to: 'd1' });
        const editor = createDiagramEditor(input);
        editor.select(['paid']);
        expect(renameDiagramLink(editor, 'pay', 'Authorize')).toBe(true);
        const renamed = editor.document();
        expect(renamed.nodes).toBe(input.nodes);
        expect(renamed.links[1]).toBe(input.links[1]);
        expect(renamed.links[0]).toEqual({ ...input.links[0], label: 'Authorize' });
        expect(editor.selection()).toEqual(['paid']);
        expect(renameDiagramLink(editor, 'pay', 'Authorize')).toBe(false);
        expect(renameDiagramLink(editor, 'absent', 'No')).toBe(false);
        expect(editor.history.size()).toBe(1);
        editor.history.undo();
        expect(editor.document()).toEqual(input);
        editor.history.redo();
        expect(editor.document()).toEqual(renamed);
        editor.disconnect('pay');
        editor.history.undo();
        editor.history.undo();
        expect(editor.document()).toEqual(input);
    });

    it('leaves protected and invisible transitions out of the label editor', () => {
        const input = request();
        input.layers = [{ id: 'policy', label: 'Policy', locked: true }];
        input.links[0].layer = 'policy';
        input.links.push({ id: 'secret', from: 'paid', to: 'd1', hidden: true });
        const editor = createDiagramEditor(input);
        expect(renameDiagramLink(editor, 'pay', 'No')).toBe(false);
        expect(renameDiagramLink(editor, 'secret', 'No')).toBe(false);
        expect(editor.history.size()).toBe(0);
        expect(editor.document()).toBe(input);
    });

    it('adds a branch beside existing content in one command, including after undo and redo', () => {
        const w = createWorkflowEditor(request());
        const e = w.diagram;
        e.select(['d1']);
        const previous = e.document();
        const id = w.append('Hold', { from: 'd1', choice: 'Check' });
        const next = e.document();
        expect(e.history.size()).toBe(1);
        const node = next.nodes[2];
        expect(node.id).toBe(id);
        expect(node.x).toBeGreaterThanOrEqual(140);
        expect(node.x >= 440 || node.x + node.width <= 300 || node.y >= 144 || node.y + node.height <= 80).toBe(true);
        expect(next.links[1]).toMatchObject({ from: 'd1', to: id, label: 'Check', arrow: 'end' });
        expect(e.selection()).toEqual([id]);
        expect(w.plan().issues).toEqual([]);
        expect(w.plan()).toBe(w.plan());
        e.history.undo();
        expect(e.document()).toEqual(previous);
        expect(e.selection()).toEqual(['d1']);
        e.history.redo();
        expect(e.document()).toEqual(next);
        expect(e.selection()).toEqual([id]);
        e.rename(id, 'Wait');
        expect(w.plan().steps.get(id)?.label).toBe('Wait');
        expect(w.plan().outgoing.get('d1')).toHaveLength(2);
    });

    it('saves an invalid draft and refuses publication until the decision is unambiguous', () => {
        const w = createWorkflowEditor();
        expect(w.publish()).toBeNull();
        const root = w.append('Decide', { shape: 'diamond', at: { x: 91, y: 40 } });
        const yes = w.append('Publish', { from: root, choice: 'Yes' });
        w.append('Archive', { from: root, choice: ' Yes ' });
        expect(w.plan().steps.get(root)).toMatchObject({ x: 91, y: 40, shape: 'diamond' });
        expect(w.publish()).toBeNull();
        expect(() => w.simulate()).toThrow(/invalid-definition/);
        const saved = w.save();
        const reopened = createWorkflowEditor(saved);
        expect(reopened.plan().issues).toEqual([{ code: 'duplicate-choice', id: w.diagram.document().links[1].id }]);
        const [first, second] = reopened.diagram.document().links;
        renameDiagramLink(reopened.diagram, second.id, 'No');
        expect(reopened.publish()).toBe(reopened.save());
        const run = replayWorkflow(compileWorkflow(reopened.publish()!), [{ id: '1', via: first.id }]);
        expect(run.current).toBe(yes);
        expect(w.save()).toBe(saved);
    });

    it('preserves the published definition and earlier logs while trying failure, retry and an alternate path', () => {
        const input = request();
        const w = createWorkflowEditor(input);
        expect(input.links[0].arrow).toBeUndefined();
        expect(w.diagram.document().links[0].arrow).toBe('end');
        const other = w.append('More information', { from: 'd1', choice: 'Hold' });
        const via = w.diagram.document().links[1].id;
        const run = w.simulate();
        const start = run.events();
        run.send({ type: 'fail' });
        expect(() => run.send({ via: 'pay' })).toThrow(/failed/);
        expect(start).toHaveLength(0);
        expect(run.events()).toHaveLength(1);
        run.send({ type: 'retry' });
        run.send({ via: 'pay' });
        const log = run.events();
        expect(run.trace().status).toBe('completed');
        expect(run.back()).toBe(true);
        w.diagram.disconnect(via);
        expect(w.publish()).toBeNull();
        expect(w.plan().issues).toContainEqual({ code: 'entry' });
        w.diagram.select([other]);
        w.diagram.remove();
        run.send({ via });
        expect(run.trace().current).toBe(other);
        expect(replayWorkflow(run.plan, log).current).toBe('paid');
        expect(replayWorkflow(w.plan(), log).current).toBe('paid');
        run.reset();
        expect(run.back()).toBe(false);
        run.send({ type: 'cancel' });
        expect(run.trace().status).toBe('cancelled');
    });

    it('reuses validated records for flow checks, including undo, hidden layers and newly inserted links', () => {
        const input = request();
        input.links[0].arrow = 'end';
        const read = vi.fn(Reflect.ownKeys);
        input.nodes[0] = new Proxy(input.nodes[0], { ownKeys: node => read(node) });
        const w = createWorkflowEditor(input);
        expect(w.plan().issues).toEqual([]);
        expect(read).toHaveBeenCalledTimes(1);
        const id = w.append('Wait', { from: 'd1' });
        expect(w.plan().issues.map(issue => issue.code)).toEqual(['choice-label']);
        w.diagram.rename(id, 'Check');
        expect(w.plan().steps.get(id)?.label).toBe('Check');
        w.diagram.history.undo();
        w.diagram.history.undo();
        expect(w.plan().steps.has(id)).toBe(false);
        expect(read).toHaveBeenCalledTimes(1);
        const initial = request();
        initial.layers = [{ id: 'hidden', label: 'Hidden', hidden: true }];
        initial.nodes[1].layer = 'hidden';
        const concealed = createWorkflowEditor(initial);
        expect(concealed.plan().issues).toEqual(compileWorkflow(initial).issues);
        expect(() => concealed.append('No', { from: 'paid' })).toThrow();
        expect(concealed.publish()).toBeNull();
    });

    it('applies each new transition once and rolls back a rejected attempt without rescanning the log', () => {
        const w = createWorkflowEditor(request());
        const review = w.append('Revise', { from: 'd1', choice: 'Fix' });
        const revise = w.diagram.document().links[1].id;
        const again = w.diagram.connect({ from: review, to: 'd1', arrow: 'end' });
        const start = w.append('Submit');
        const submit = w.diagram.connect({ from: start, to: 'd1', arrow: 'end' });
        const run = w.simulate();
        run.send({ via: submit });
        const get = vi.spyOn(run.plan.transitions, 'get');
        for (let i = 0; i < 50; i++) {
            run.send({ via: revise });
            run.send({ via: again });
        }
        expect(get).toHaveBeenCalledTimes(100);
        const snapshot = run.events();
        expect(() => run.send({ via: again })).toThrow(/transition/);
        expect(run.events()).toBe(snapshot);
        expect(run.trace().visits.get('d1')).toBe(51);
        expect(run.back()).toBe(true);
        expect(run.trace().current).toBe(review);
        expect(run.trace().visits.get('d1')).toBe(50);
        expect(snapshot).toHaveLength(101);
        run.send({ via: again });
        run.send({ via: 'pay' });
        expect(run.trace().status).toBe('completed');
        expect(run.events()).toHaveLength(102);
        run.reset();
        expect(run.trace().taken.size).toBe(0);
        expect(get).toHaveBeenCalledTimes(103);
    });

    it('rejects invalid additions atomically and never reuses a discarded transition ID', () => {
        const w = createWorkflowEditor(request());
        const doc = w.diagram.document();
        expect(() => w.append('Oops', { from: 'missing' })).toThrow();
        expect(() => w.append('Oops', { from: 'd1', at: { x: NaN, y: 2 } })).toThrow();
        expect(w.diagram.document()).toBe(doc);
        expect(w.diagram.history.size()).toBe(0);
        w.append('Hold', { from: 'd1' });
        const id = w.diagram.document().links[1].id;
        w.diagram.history.undo();
        w.append('Cancel', { from: 'd1' });
        expect(w.diagram.document().links[1].id).not.toBe(id);
    });
});
