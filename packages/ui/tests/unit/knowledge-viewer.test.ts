import { afterEach, describe, expect, it, vi } from 'vitest';
import { createDataSource } from '@pdxui/core';
import { cleanup } from './helpers';
import { createKnowledgeGraph, type KnowledgeNode } from '../../src/knowledge-graph/model';
import '../../src/knowledge-graph/pdx-knowledge-graph.pdx';

const nodes: KnowledgeNode[] = [
    { id: 'a', label: 'Answer', type: 'reply' }, { id: 'b', label: 'Billing', type: 'memory' },
    { id: 'c', label: 'Charter', type: 'source', origin: 'Board' },
];
const links = [
    { id: '1', from: 'a', to: 'b', label: 'Based on' },
    { id: '2', from: 'b', to: 'c', label: 'Cites' },
];
const open = (props: object) => {
    const host = Object.assign(document.createElement('pdx-knowledge-graph'), props);
    document.body.append(host);
    const cmd = (name: string) => host.querySelector<HTMLButtonElement>('[data-command="' + name + '"]')!;
    const press = (id: string) => host.querySelector('[data-node="' + id + '"]')!
        .dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, key: 'Enter' }));
    return { host, cmd, press };
};

describe('knowledge viewer', () => {
    afterEach(cleanup);

    it('never widens the supplied relationship filter or shows details for excluded notes', async () => {
        const { host, cmd } = open({ nodes, links, selected: 'b', focusId: 'b', filter: { types: ['reply', 'source'], kinds: ['provenance'] } });
        await vi.waitFor(() => expect(host.querySelectorAll('[data-node]')).toHaveLength(2));
        expect(host.querySelector('[data-part=inspector]')!.textContent).not.toContain('Billing');
        const select = host.querySelector('select')!;
        expect([...select.options].map(opt => opt.value)).toEqual(['', 'provenance']);
        Object.assign(host, { filter: { kinds: ['link'] } });
        await vi.waitFor(() => expect(cmd('pin')).toBeTruthy());
        expect(host.querySelectorAll('[data-link]')).toHaveLength(2);
        expect([...select.options].map(opt => opt.value)).toEqual(['', 'link']);
    });

    it('can pin, trace and clear an explanation and follow incoming links in list mode', async () => {
        const { host, cmd, press } = open({ nodes, links, selected: 'a' });
        await vi.waitFor(() => expect(host.querySelectorAll('[data-node]')).toHaveLength(3));
        cmd('pin').click();
        press('c');
        await vi.waitFor(() => expect(host.querySelectorAll('[data-link][data-route]')).toHaveLength(2));
        const trail = host.querySelector('[data-part=route]')!;
        expect(trail.textContent).toContain('Based on');
        expect(trail.textContent).toContain('Cites');
        cmd('clear').click();
        cmd('list').click();
        await vi.waitFor(() => expect(host.querySelectorAll('[data-record]')).toHaveLength(3));
        cmd('neighbour').click();
        await vi.waitFor(() => expect(host.querySelector('[data-record="b"]')?.getAttribute('aria-pressed')).toBe('true'));
    });

    it('can open as a list without mounting a map and keeps its camera across later view changes', async () => {
        const { host, cmd } = open({ nodes, links, view: 'list' });
        await vi.waitFor(() => expect(host.querySelectorAll('[data-record]')).toHaveLength(3));
        await vi.dynamicImportSettled();
        expect(host.querySelector('svg')).toBeNull();
        cmd('map').click();
        await vi.waitFor(() => expect(host.querySelector('svg')).toBeTruthy());
        const svg = host.querySelector('svg');
        cmd('list').click();
        cmd('map').click();
        await vi.waitFor(() => expect(host.querySelector('svg') === svg).toBe(true));
    });

    it('does not shadow the native focus method on a host', () => {
        const { host } = open({ nodes, links });
        expect(host.focus).toBe(HTMLElement.prototype.focus);
    });

    it('uses the same live selection in two views and removes revoked detail and paths', async () => {
        const graph = createKnowledgeGraph({ nodes, links });
        const first = open({ graph });
        const second = open({ graph, view: 'list' });
        await vi.waitFor(() => expect(first.host.querySelector('[data-node="c"]')).toBeTruthy());
        first.press('c');
        expect(graph.selected()).toBe('c');
        await vi.waitFor(() => expect(second.host.textContent).toContain('Board'));
        graph.patch({ removeNodes: ['c'] });
        await vi.waitFor(() => expect(first.host.querySelector('[data-node="c"]')).toBeNull());
        expect(second.host.textContent).not.toContain('Board');
        expect(graph.selected()).toBeNull();
        first.host.remove();
        graph.select('b');
        expect(second.host.querySelector('[data-record="b"]')?.getAttribute('aria-pressed')).toBe('true');
    });

    it('reads source changes and can find a record outside the displayed slice', async () => {
        const source = createDataSource<KnowledgeNode>({ data: nodes, pageSize: 0 });
        const { host } = open({ source, links, maxNodes: 1 });
        await vi.waitFor(() => expect(host.querySelectorAll('[data-node]')).toHaveLength(1));
        source.patch('c', { label: 'Revised' });
        const field = host.querySelector<HTMLInputElement>('input[type=search]')!;
        field.value = 'Revised';
        field.dispatchEvent(new Event('input', { bubbles: true }));
        await vi.waitFor(() => expect(host.querySelector('[data-result="c"]')).toBeTruthy());
        host.querySelector<HTMLButtonElement>('[data-result="c"]')!.click();
        await vi.waitFor(() => expect(host.querySelector('[data-node="c"]')).toBeTruthy());
        expect(host.textContent).toContain('Board');
        host.remove();
        source.dispose();
    });

    it('defers remote requests to an explicit command and cancels owned work on unmount', async () => {
        const load = vi.fn((_id: string, _signal: AbortSignal) => new Promise<never>(() => {}));
        const { cmd, host } = open({ nodes, links, selected: 'a', load });
        await vi.waitFor(() => expect(cmd('expand')).toBeTruthy());
        expect(load).not.toHaveBeenCalled();
        cmd('expand').click();
        expect(load).toHaveBeenCalledOnce();
        host.remove();
        expect(load.mock.calls[0][1].aborted).toBe(true);
    });
});
