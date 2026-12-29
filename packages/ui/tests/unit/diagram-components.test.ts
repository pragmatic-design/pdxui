import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup } from './helpers';
import { mountTool } from '../../src/diagram/component';
import { createDiagramEditor, type DiagramEditor, type DiagramTool } from '../../src/diagram/editor';
import { createWhiteboard } from '../../src/diagram/board';
import type { DiagramDocument } from '../../src/diagram/document';
import '../../src/diagram/pdx-diagram.pdx';
import '../../src/whiteboard/pdx-whiteboard.pdx';

const sample: DiagramDocument = {
    version: 1, nodes: [{ id: 'a', x: 0, y: 0, width: 120, height: 56, label: 'Draft' }], links: [],
};
const shape = (host: HTMLElement) => host.querySelector('[data-node="a"]');
afterEach(cleanup);

describe('diagram and whiteboard elements', () => {
    it('discards late module loads and cleans up even if ready disconnects the host', async () => {
        const attach = vi.fn(() => vi.fn());
        const failed = vi.fn();
        const abort = mountTool(Promise.resolve('late'), attach, failed);
        abort();
        const cleanup = vi.fn();
        const disconnect = mountTool(Promise.resolve('mounted'), () => {
            disconnect();
            return cleanup;
        }, failed);
        await Promise.resolve();
        expect(attach).not.toHaveBeenCalled();
        expect(cleanup).toHaveBeenCalledOnce();
        expect(failed).not.toHaveBeenCalled();
    });

    it('updates the viewer, reports invalid data and recovers without stale content', async () => {
        const el = Object.assign(document.createElement('pdx-diagram'), { graph: sample as DiagramDocument | string });
        const errors = vi.fn();
        el.addEventListener('pdx-error', errors);
        document.body.append(el);
        await vi.waitFor(() => expect(shape(el)?.textContent).toContain('Draft'));
        expect(el.querySelector('[data-port]')).toBeNull();
        el.graph = '{';
        await vi.waitFor(() => expect(errors).toHaveBeenCalledOnce());
        expect(shape(el)).toBeNull();
        el.graph = JSON.stringify(sample);
        await vi.waitFor(() => expect(shape(el)).toBeTruthy());
        expect(el.querySelector('[role="alert"]')).toBeNull();
    });

    it('tears down tools on a mode switch without losing the external editor or its history', async () => {
        const editor = createDiagramEditor(sample);
        const cleanupTool = vi.fn();
        const tool: DiagramTool = () => cleanupTool;
        const el = Object.assign(document.createElement('pdx-diagram'), {
            graph: sample, editor: editor as DiagramEditor | null, tools: [tool],
        });
        document.body.append(el);
        await vi.waitFor(() => expect(shape(el)).toBeTruthy());
        const first = el.querySelector('svg');
        editor.rename('a', 'Approved');
        await vi.waitFor(() => expect(shape(el)?.textContent).toContain('Approved'));
        el.editor = null;
        await vi.waitFor(() => expect(shape(el)?.textContent).toContain('Draft'));
        expect(first?.isConnected).toBe(false);
        expect(cleanupTool).toHaveBeenCalled();
        el.editor = editor;
        await vi.waitFor(() => expect(shape(el)?.textContent).toContain('Approved'));
        editor.history.undo();
        await vi.waitFor(() => expect(shape(el)?.textContent).toContain('Draft'));
    });

    it('keeps the active board independent of previous documents and disconnects its surface', async () => {
        const first = createWhiteboard(sample);
        const second = createWhiteboard();
        const el = Object.assign(document.createElement('pdx-whiteboard'), { board: first });
        const ready = vi.fn();
        el.addEventListener('pdx-ready', ready);
        document.body.append(el);
        await vi.waitFor(() => expect(shape(el)).toBeTruthy());
        el.board = second;
        await vi.waitFor(() => expect(ready).toHaveBeenCalledTimes(2));
        expect(shape(el)).toBeNull();
        first.rename('a', 'Old');
        second.addItem({ kind: 'note', x: 10, y: 0, label: 'Idea' });
        await vi.waitFor(() => expect(el.textContent).toContain('Idea'));
        expect(el.textContent).not.toContain('Old');
        const svg = el.querySelector('[data-part="canvas"] svg')!;
        el.remove();
        second.history.undo();
        expect(svg.isConnected).toBe(false);
        expect(el.contains(svg)).toBe(false);
    });

    it('creates a separate private board per element, even without any props', async () => {
        const one = document.createElement('pdx-whiteboard');
        const two = document.createElement('pdx-whiteboard');
        document.body.append(one, two);
        await vi.waitFor(() => expect(two.querySelector('svg')).toBeTruthy());
        const svg = one.querySelector('svg')!;
        const box = svg.getAttribute('viewBox');
        (one as HTMLElement & { fit(): void }).fit();
        expect(svg.getAttribute('viewBox')).toBe(box);
        one.querySelector<HTMLButtonElement>('[data-part="note"]')!.click();
        await vi.waitFor(() => expect(one.querySelectorAll('[data-node]')).toHaveLength(1));
        expect(two.querySelectorAll('[data-node]')).toHaveLength(0);
    });
});
