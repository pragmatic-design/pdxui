import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup } from './helpers';
import { createWorkflowEditor, type WorkflowEditor } from '../../src/diagram/authoring';
import '../../src/workflow-editor/pdx-workflow-editor.pdx';

function setup(editor: WorkflowEditor | null = null) {
    const el = Object.assign(document.createElement('pdx-workflow-editor'), { editor, graph: '' });
    document.body.append(el);
    const cmd = (name: string) => el.querySelector<HTMLButtonElement>('[data-command="' + name + '"]')!;
    const field = (name: string) => el.querySelector<HTMLInputElement>('[data-field="' + name + '"]')!;
    const change = (input: HTMLInputElement, value: string) => {
        input.value = value;
        input.dispatchEvent(new Event('change', { bubbles: true }));
    };
    return { el, cmd, field, change };
}

describe('workflow editor surface', () => {
    afterEach(cleanup);

    it('creates steps and outcomes locally, saves a draft and only publishes valid definitions', async () => {
        const { el, cmd, change, field } = setup();
        const saved = vi.fn(), published = vi.fn();
        el.addEventListener('pdx-save', saved);
        el.addEventListener('pdx-publish', published);
        await vi.waitFor(() => expect(el.querySelector('svg')).toBeTruthy());
        expect(cmd('publish').disabled).toBe(true);
        cmd('decision').click();
        await vi.waitFor(() => expect(field('step')).toBeTruthy());
        change(field('step'), 'Quality check');
        cmd('step').click();
        await vi.waitFor(() => expect(el.querySelectorAll('[data-node]')).toHaveLength(2));
        change(field('step'), 'Ship');
        cmd('save').click();
        const graph = JSON.parse(saved.mock.calls[0][0].detail.json);
        expect(graph.nodes.map((n: { label: string }) => n.label)).toEqual(['Quality check', 'Ship']);
        expect(graph.links).toHaveLength(1);
        cmd('undo').click();
        await vi.waitFor(() => expect(field('step').value).toBe('New step'));
        cmd('undo').click();
        await vi.waitFor(() => expect(el.querySelectorAll('[data-node]')).toHaveLength(1));
        expect(el.querySelectorAll('[data-link]')).toHaveLength(0);
        cmd('redo').click();
        await vi.waitFor(() => expect(el.querySelectorAll('[data-link]')).toHaveLength(1));
        cmd('publish').click();
        expect(published).toHaveBeenCalledOnce();
        expect(JSON.parse(published.mock.calls[0][0].detail.json).nodes).toHaveLength(2);
    });

    it('repairs conflicting labels through the issue list and keeps stable IDs', async () => {
        const model = createWorkflowEditor();
        const id = model.append('Review');
        model.append('Accept', { from: id, choice: 'Yes' });
        model.append('Cancel', { from: id, choice: 'Yes' });
        const link = model.diagram.document().links[1];
        const { el, cmd, change } = setup(model);
        await vi.waitFor(() => expect(cmd('issue')).toBeTruthy());
        expect(cmd('publish').disabled).toBe(true);
        expect(cmd('simulate').disabled).toBe(true);
        cmd('issue').click();
        const input = () => el.querySelector<HTMLInputElement>('[data-choice="' + link.id + '"]');
        await vi.waitFor(() => expect(input()).toBeTruthy());
        change(input()!, 'No');
        await vi.waitFor(() => expect(cmd('publish').disabled).toBe(false));
        expect(model.diagram.document().links[1]).toMatchObject({ label: 'No', id: link.id });
        expect(cmd('issue')).toBeNull();
        model.diagram.history.undo();
        await vi.waitFor(() => expect(cmd('publish').disabled).toBe(true));
    });

    it('runs a preview in isolation and returns to the same viewport and history', async () => {
        const model = createWorkflowEditor();
        const start = model.append('Start');
        model.append('End', { from: start, choice: 'Go' });
        const { el, cmd } = setup(model);
        await vi.waitFor(() => expect(el.querySelector('svg')).toBeTruthy());
        const svg = el.querySelector('svg')!;
        const doc = model.diagram.document();
        const size = model.diagram.history.size();
        cmd('simulate').click();
        await vi.waitFor(() => expect(cmd('fail')).toBeTruthy());
        cmd('fail').click();
        await vi.waitFor(() => expect(cmd('retry')).toBeTruthy());
        cmd('retry').click();
        await vi.waitFor(() => expect(cmd('take')).toBeTruthy());
        cmd('take').click();
        await vi.waitFor(() => expect(cmd('take')).toBeNull());
        cmd('back').click();
        await vi.waitFor(() => expect(cmd('take')).toBeTruthy());
        cmd('edit').click();
        await vi.waitFor(() => expect(cmd('simulate')).toBeTruthy());
        expect(el.querySelector('svg') === svg).toBe(true);
        expect(model.diagram.history.size()).toBe(size);
        expect(model.diagram.document()).toBe(doc);
    });

    it('guards a working canvas against malformed imports and releases old subscriptions', async () => {
        const prev = createWorkflowEditor();
        prev.append('Existing');
        const { el } = setup();
        const failed = vi.fn();
        el.addEventListener('pdx-error', failed);
        el.graph = prev.save();
        await vi.waitFor(() => expect(el.querySelector('[data-node]')?.textContent).toContain('Existing'));
        el.graph = '{';
        await vi.waitFor(() => expect(failed).toHaveBeenCalledOnce());
        expect(el.querySelector('[data-node]')?.textContent).toContain('Existing');
        el.editor = prev;
        await vi.waitFor(() => expect(el.querySelector('[role=alert]')).toBeNull());
        const next = createWorkflowEditor();
        next.append('Changed');
        el.editor = next;
        await vi.waitFor(() => expect(el.querySelector('[data-node]')?.textContent).toContain('Changed'));
        prev.append('Stale');
        expect(el.textContent).not.toContain('Stale');
        el.remove();
        expect(el.querySelector('svg')).toBeNull();
    });
});
