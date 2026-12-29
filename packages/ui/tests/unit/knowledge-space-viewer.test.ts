import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup } from './helpers';
import { createKnowledgeGraph } from '../../src/knowledge-graph/model';
import '../../src/knowledge-graph/pdx-knowledge-graph.pdx';

const data = {
    nodes: [{ id: 'a', label: 'Decision' }, { id: 'b', label: 'Report' }],
    links: [{ id: 'edge', from: 'a', to: 'b', label: 'Approved in' }],
};

describe('optional graph projection', () => {
    afterEach(cleanup);

    it('loads only on request, preserves a trace, and releases on loss before reopening', async () => {
        const graph = createKnowledgeGraph(data);
        graph.select('a');
        const dispose = vi.fn(), update = vi.fn(), highlight = vi.fn();
        let select!: (id: string) => void, lost!: (e: Error) => void;
        const load = vi.fn(async () => ({
            attachNoteMap(host: HTMLElement, _label: string, choose: typeof select, fail: typeof lost) {
                select = choose;
                lost = fail;
                host.append(document.createElement('canvas'));
                return { dispose() { host.replaceChildren(); dispose(); }, update, highlight, centre: vi.fn(), zoom: vi.fn(), fit: vi.fn() };
            },
        }));
        const host = Object.assign(document.createElement('pdx-knowledge-graph'), {
            graph, view: 'list', projection: { label: 'Spatial', unavailable: 'Unavailable', load },
        });
        document.body.append(host);
        const cmd = (name: string) => host.querySelector<HTMLButtonElement>('[data-command="' + name + '"]')!;
        cmd('pin').click();
        expect(load).not.toHaveBeenCalled();
        expect(cmd('scene')?.textContent).toBe('Spatial');
        cmd('scene').click();
        await vi.waitFor(() => expect(update).toHaveBeenCalledOnce());
        select('b');
        await vi.waitFor(() => expect(highlight).toHaveBeenLastCalledWith('b', expect.objectContaining({ links: data.links })));
        expect(host.textContent).toContain('Approved in');
        graph.patch({ nodes: [{ id: 'b', label: 'Updated' }] });
        await vi.waitFor(() => expect(update).toHaveBeenCalledTimes(2));
        expect(load).toHaveBeenCalledOnce();
        expect(update.mock.calls[1][2]).toBe(false);
        lost(new Error('lost'));
        await vi.waitFor(() => expect(host.view).toBe('list'));
        expect(dispose).toHaveBeenCalledOnce();
        expect(host.querySelector('canvas')).toBeNull();
        expect(graph.selected()).toBe('b');
        expect(host.querySelector('[data-part=route]')?.textContent).toContain('Updated');
        expect(host.textContent).toContain('Unavailable');
        cmd('scene').click();
        await vi.waitFor(() => expect(load).toHaveBeenCalledTimes(2));
        expect(host.textContent).not.toContain('Unavailable');
        host.remove();
        expect(dispose).toHaveBeenCalledTimes(2);
    });

    it('does not open a stale projection after a change of view', async () => {
        let resolve!: (value: object) => void;
        const attachNoteMap = vi.fn();
        const load = () => new Promise<object>(done => { resolve = done; });
        const host = Object.assign(document.createElement('pdx-knowledge-graph'), {
            ...data, view: 'scene', projection: { label: 'Spatial', unavailable: 'Unavailable', load },
        });
        document.body.append(host);
        await vi.waitFor(() => expect(resolve).toBeTypeOf('function'));
        host.view = 'list';
        await vi.waitFor(() => expect(host.querySelector('[data-record]')).toBeTruthy());
        resolve({ attachNoteMap });
        await Promise.resolve();
        expect(attachNoteMap).not.toHaveBeenCalled();
    });
});
