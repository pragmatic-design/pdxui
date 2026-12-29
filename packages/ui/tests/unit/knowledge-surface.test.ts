import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup } from './helpers';
import { attachNoteMap } from '../../src/knowledge-graph/surface';
import { createKnowledgeGraph } from '../../src/knowledge-graph/model';

function setup() {
    const host = document.createElement('div');
    document.body.append(host);
    const graph = createKnowledgeGraph({
        nodes: ['a', 'b', 'c'].map(id => ({ id, label: id.toUpperCase() })),
        links: [
            { id: 'one', from: 'a', to: 'b', kind: 'provenance' },
            { id: 'two', from: 'b', to: 'c', kind: 'similarity', directed: false },
        ],
    });
    const choose = vi.fn();
    const map = attachNoteMap(host, 'Notes', choose);
    map.update(graph.view(), 'a');
    const group = (id: string) => host.querySelector<SVGGElement>('[data-node="' + id + '"]')!;
    const link = (id: string) => host.querySelector<SVGPathElement>('[data-link="' + id + '"]')!;
    return { host, graph, map, choose, group, link };
}

describe('knowledge map surface', () => {
    afterEach(cleanup);

    it('reuses the SVG, camera, groups and links during a stream update, respecting text boundaries', () => {
        const { host, map, graph, group, link } = setup();
        const svg = host.querySelector('svg')!;
        const first = group('a'), path = link('one');
        expect(path.hasAttribute('marker-end')).toBe(true);
        expect(link('two').hasAttribute('marker-end')).toBe(false);
        const initial = svg.getAttribute('viewBox');
        map.zoom(1.5);
        const zoomed = svg.getAttribute('viewBox');
        expect(zoomed).not.toBe(initial);
        graph.patch({ nodes: [{ id: 'a', label: '<b>literal</b>' }, { id: 'new', label: 'New' }] });
        map.update(graph.view(), 'a');
        expect(host.querySelector('svg') === svg).toBe(true);
        expect(group('a') === first).toBe(true);
        expect(link('one') === path).toBe(true);
        expect(first.getAttribute('aria-label')).toBe('<b>literal</b>');
        expect(first.querySelector('b')).toBeNull();
        expect(svg.getAttribute('viewBox')).toBe(zoomed);
        expect(group('new')).toBeTruthy();
        graph.patch({ removeNodes: ['b'] });
        map.update(graph.view(), 'a');
        expect(host.querySelector('[data-link]')).toBeNull();
        expect(group('b')).toBeNull();
        map.dispose();
        expect(host.querySelector('svg')).toBeNull();
    });

    it('updates path emphasis and gives a single keyboard stop to the selected node', () => {
        const { map, choose, graph, group, host, link } = setup();
        map.highlight('c', graph.path('a', 'c'));
        expect(host.querySelectorAll('g[tabindex="0"]')).toHaveLength(1);
        expect(group('c').getAttribute('aria-pressed')).toBe('true');
        expect(link('one').hasAttribute('data-route')).toBe(true);
        expect(link('two').hasAttribute('data-route')).toBe(true);
        map.highlight('a', null);
        expect(link('one').hasAttribute('data-route')).toBe(false);
        expect(group('c').getAttribute('tabindex')).toBe('-1');
        group('a').dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, key: 'End' }));
        expect(choose).toHaveBeenLastCalledWith('c');
        map.dispose();
    });

    it('does not repaint unaffected arrows or lose the keyboard stop on a reordered label update', () => {
        const { map, graph, host, link } = setup();
        const path = link('two');
        const attrs = vi.spyOn(path, 'setAttribute');
        const before = graph.view();
        graph.replace({ nodes: [{ id: 'b', label: 'New' }, before.nodes[0], before.nodes[2]], links: before.links });
        map.update(graph.view());
        expect(attrs.mock.calls.filter(([name]) => name === 'd')).toHaveLength(0);
        expect(host.querySelectorAll('g[tabindex="0"]')).toHaveLength(1);
        map.dispose();
    });

    it('clears stale highlighting when a link is redirected away from the selection', () => {
        const { map, graph, link } = setup();
        map.highlight('a', null);
        expect(link('one').hasAttribute('data-near')).toBe(true);
        graph.patch({ links: [{ id: 'one', from: 'b', to: 'c' }] });
        map.update(graph.view());
        expect(link('one').hasAttribute('data-near')).toBe(false);
        map.dispose();
    });

    it('moves a focused node with Shift + arrows and changes only its own connections', () => {
        const { map, group, link } = setup();
        const before = link('one').getAttribute('d');
        const other = link('two').getAttribute('d');
        group('a').dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, key: 'ArrowDown', shiftKey: true }));
        expect(link('one').getAttribute('d')).not.toBe(before);
        expect(link('two').getAttribute('d')).toBe(other);
        map.dispose();
    });
});
