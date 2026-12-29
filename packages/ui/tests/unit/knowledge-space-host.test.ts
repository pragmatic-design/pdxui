import { afterEach, describe, expect, it, vi } from 'vitest';
import type { PdxKnowledgeGraph3dProps } from '@pdxui/ui/knowledge-graph-3d';
import { cleanup } from './helpers';
import { createKnowledgeGraph } from '../../src/knowledge-graph/model';
import '../../src/knowledge-graph-3d/pdx-knowledge-graph-3d.pdx';

const nodes = [{ id: 'a', label: 'Decision' }, { id: 'b', label: 'Report' }];
const links = [{ id: 'edge', from: 'a', to: 'b', label: 'Approved in' }];

describe('spatial graph host', () => {
    afterEach(cleanup);

    it('does not request WebGL on entry and keeps one selection and event across list and map', async () => {
        const host: HTMLElement & PdxKnowledgeGraph3dProps = Object.assign(document.createElement('pdx-knowledge-graph-3d'), { nodes, links, selected: 'a' });
        const onSelect = vi.fn();
        host.addEventListener('pdx-select', onSelect);
        document.body.append(host);
        const cmd = (name: string) => host.querySelector<HTMLButtonElement>('[data-command="' + name + '"]')!;
        await vi.waitFor(() => expect(host.querySelectorAll('[data-node]')).toHaveLength(2));
        expect(cmd('scene').textContent).toBe('3D');
        expect(host.querySelector('canvas')).toBeNull();
        cmd('pin').click();
        cmd('list').click();
        await vi.waitFor(() => expect(host.view).toBe('list'));
        host.querySelector<HTMLButtonElement>('[data-record="b"]')!.click();
        await vi.waitFor(() => expect(host.selected).toBe('b'));
        expect(onSelect).toHaveBeenCalledOnce();
        expect(onSelect.mock.calls[0][0].detail.node.id).toBe('b');
        expect(host.querySelector('[data-part=route]')?.textContent).toContain('Approved in');
        host.view = 'map';
        await vi.waitFor(() => expect(host.querySelector('[data-node=b]')?.getAttribute('aria-pressed')).toBe('true'));
    });

    it('follows a shared index and drops inaccessible records from every visible detail', async () => {
        const graph = createKnowledgeGraph({ nodes, links });
        const host = Object.assign(document.createElement('pdx-knowledge-graph-3d'), { graph, view: 'list' });
        document.body.append(host);
        graph.select('b');
        await vi.waitFor(() => expect(host.querySelector('[data-record=b]')?.getAttribute('aria-pressed')).toBe('true'));
        graph.patch({ removeNodes: ['b'] });
        await vi.waitFor(() => expect(host.textContent).not.toContain('Report'));
        expect(host.querySelector('svg, canvas')).toBeNull();
    });
});
