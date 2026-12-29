import { describe, expect, it, vi } from 'vitest';
import { createDataSource, effect, signal } from '@pdxui/core';
import {
    createKnowledgeGraph, bindKnowledgeSources,
    type KnowledgeNode, type KnowledgeLink, type KnowledgeBatch,
} from '../../src/knowledge-graph/model';

const nodes: KnowledgeNode[] = [
    { id: 'answer', label: 'Proposed rollout', type: 'answer', timestamp: 30, group: 'Agent' },
    { id: 'memory', label: 'Café notes', type: 'memory', timestamp: 20, group: 'Agent' },
    { id: 'source', label: 'Evidence', type: 'document', timestamp: 10, origin: 'Minutes' },
    { id: 'other', label: 'Another meeting', type: 'document', timestamp: 25 },
];
const links: KnowledgeLink[] = [
    { id: 'used', from: 'answer', to: 'memory', kind: 'provenance', label: 'Used to answer' },
    { id: 'cites', from: 'memory', to: 'source', kind: 'provenance', label: 'Cites', origin: 'Notes' },
    { id: 'related', from: 'other', to: 'memory', kind: 'similarity', directed: false, weight: 0.9 },
    { id: 'see', from: 'source', to: 'memory' },
];
function fixture() { return createKnowledgeGraph({ nodes, links }); }
const ids = (rows: readonly { id: string }[]) => rows.map(row => row.id);

describe('the shared knowledge graph', () => {
    it('traces an explanation with the exact ordered links and respects direction and kind', () => {
        const graph = fixture();
        const trace = graph.path('answer', 'source', { direction: 'out', kinds: ['provenance'] })!;
        expect(ids(trace.nodes)).toEqual(['answer', 'memory', 'source']);
        expect(ids(trace.links)).toEqual(['used', 'cites']);
        expect(trace.links[1].origin).toBe('Notes');
        expect(graph.path('source', 'answer', { direction: 'out' })).toBeNull();
        expect(ids(graph.path('source', 'answer', { direction: 'in' })!.links)).toEqual(['cites', 'used']);
        expect(graph.path('answer', 'source', { depth: 1 })).toBeNull();
        expect(graph.path('memory', 'memory')).toEqual({ nodes: [nodes[1]], links: [] });
        expect(graph.path('removed', 'removed')).toBeNull();
        expect(graph.path('answer', 'other', { direction: 'out' })?.links[1].weight).toBe(0.9);
        expect(graph.path('other', 'memory', { direction: 'in' })?.links).toEqual([links[2]]);
    });

    it('filters both endpoints, handles backlinks, accents, groups and inclusive date bounds', () => {
        const graph = fixture();
        expect(graph.search('CAFE')).toEqual([nodes[1]]);
        expect(graph.search('minutes')).toEqual([nodes[2]]);
        expect(graph.search('', { types: ['document'], since: 25, until: 25 })).toEqual([nodes[3]]);
        expect(graph.search('', { groups: ['Agent'] })).toEqual(nodes.slice(0, 2));
        expect(graph.path('answer', 'source', { types: ['document', 'answer'] })).toBeNull();
        expect(ids(graph.connections('memory', { direction: 'in' }))).toEqual(['used', 'related', 'see']);
        expect(ids(graph.connections('memory', { direction: 'in', kinds: ['link'] }))).toEqual(['see']);
        expect(graph.connections('memory', { since: 25 })).toEqual([]);
        expect(graph.search('', {}, 0)).toEqual([]);
    });

    it('bounds drawing without inventing a count or a dangling endpoint on a dense cycle', () => {
        const graph = fixture();
        const one = graph.view({ focus: 'answer', depth: 1 });
        expect(ids(one.nodes)).toEqual(['answer', 'memory']);
        expect(ids(one.links)).toEqual(['used']);
        expect(one.truncated).toBe(false);
        const two = graph.view({ focus: 'answer', depth: 2, maxNodes: 3, maxLinks: 1 });
        expect(ids(two.nodes)).toEqual(['answer', 'memory', 'source']);
        expect(two.links).toHaveLength(1);
        expect(two.truncated).toBe(true);
        expect(graph.view({ focus: 'missing' }).nodes).toEqual([]);
        expect(graph.view({ focus: 'source', depth: 0 }).nodes).toEqual([nodes[2]]);
        expect(graph.view({ maxNodes: 0 }).truncated).toBe(true);
        expect(graph.view({ maxLinks: 0 }).links).toEqual([]);
        expect(graph.view({ maxLinks: 0 }).truncated).toBe(true);
        expect(graph.view({ kinds: ['similarity'] }).links).toEqual([links[2]]);
    });

    it('spends a tight link budget on connecting the explored neighbourhood before parallel edges', () => {
        const graph = createKnowledgeGraph({ nodes, links: [links[0], { ...links[0], id: 'also' }, links[1]] });
        const preview = graph.view({ focus: 'answer', depth: 2, maxLinks: 2 });
        expect(ids(preview.nodes)).toEqual(['answer', 'memory', 'source']);
        expect(ids(preview.links)).toEqual(['used', 'cites']);
        expect(preview.truncated).toBe(true);
        const reverse = graph.view({ focus: 'source', depth: 2, direction: 'in', maxLinks: 2 });
        expect(ids(reverse.links)).toEqual(['cites', 'used']);
    });

    it('keeps expansion work bounded on a large graph and handles long paths without recursion', () => {
        const count = 10_000;
        const many = Array.from({ length: count }, (_, i) => ({ id: String(i), label: 'Memory ' + i }));
        let reads = 0;
        const chain = many.slice(1).map(({ id }, index) => ({
            id, from: String(index),
            get to() { reads++; return id; },
        }));
        const graph = createKnowledgeGraph({ nodes: many, links: chain });
        reads = 0;
        expect(graph.view({ focus: '0', depth: 2 }).links).toHaveLength(2);
        expect(reads).toBeLessThan(20);
        expect(graph.path('0', '9999')?.links).toHaveLength(count - 1);
    });

    it('uses the last approved snapshots without revealing revoked rows, even during cancellation', async () => {
        let granted = true;
        const graph = createKnowledgeGraph({ nodes, links, allowNode: n => n.id !== 'memory' || granted });
        graph.select('memory');
        const pending = graph.expand('answer', () => new Promise<KnowledgeBatch>(() => {}));
        granted = false;
        graph.replace({ nodes, links });
        expect(await pending).toBe(false);
        expect(graph.selected()).toBeNull();
        expect(graph.path('answer', 'source')).toBeNull();
        expect(graph.view().links).toHaveLength(0);
        expect(graph.node('memory')).toBeUndefined();
        expect(graph.search('cafe')).toEqual([]);
    });

    it('supports independent feeds, edge changes and deletion without rebuilding unrelated records', () => {
        const graph = createKnowledgeGraph({ links });
        expect(graph.view().links).toEqual([]);
        graph.patch({ nodes });
        expect(graph.view().links).toHaveLength(4);
        graph.select('answer');
        const unrelated = graph.node('other');
        const seen: string[] = [];
        const dispose = effect(() => { seen.push(ids(graph.connections('answer')).join()); });
        graph.patch({ links: [{ ...links[0], from: 'other' }] });
        expect(graph.connections('answer')).toEqual([]);
        expect(graph.connections('other')).toHaveLength(2);
        expect(graph.node('other')).toBe(unrelated);
        expect(graph.selected()).toBe('answer');
        expect(seen).toEqual(['used', '']);
        graph.patch({ removeNodes: ['answer', 'memory'] });
        expect(graph.selected()).toBeNull();
        expect(graph.select('answer')).toBe(false);
        graph.patch({ nodes });
        expect(graph.view().links).toEqual([]);
        dispose();
    });

    it('never exposes a denied step, relationship, detail or selection through any read path', () => {
        const graph = createKnowledgeGraph({ nodes, links, allowNode: n => n.id !== 'memory', allowLink: e => e.id !== 'hidden' });
        expect(graph.node('memory')).toBeUndefined();
        expect(graph.search('cafe')).toEqual([]);
        expect(graph.view().links).toEqual([]);
        expect(graph.connections('answer')).toEqual([]);
        expect(graph.path('answer', 'source')).toBeNull();
        expect(graph.select('memory')).toBe(false);
        const load = vi.fn();
        expect(() => graph.expand('memory', load)).toThrow();
        expect(load).not.toHaveBeenCalled();
        graph.patch({ links: [{ id: 'hidden', from: 'answer', to: 'other' }] });
        expect(graph.path('answer', 'other')).toBeNull();
    });

    it('rejects malformed batches atomically and consistently merges repeated stable IDs', () => {
        const graph = fixture();
        const before = graph.view();
        expect(() => graph.patch({ removeNodes: ['answer'], links: [{ ...links[1], weight: NaN }] })).toThrow();
        expect(() => graph.replace({ nodes: [{ id: '', label: 'No key' }] })).toThrow();
        expect(() => graph.patch({ links: [{ ...links[1], to: '' }] })).toThrow();
        expect(graph.view()).toEqual(before);
        graph.patch({ nodes: [nodes[0], { ...nodes[0], label: 'Revised' }], links: [links[0], links[0]] });
        expect(graph.node('answer')?.label).toBe('Revised');
        expect(graph.search('rollout')).toEqual([]);
        expect(graph.connections('answer')).toHaveLength(1);
    });

    it('deduplicates work, ignores a late page and allows retry after errors', async () => {
        const graph = fixture();
        let finish!: (data: KnowledgeBatch) => void;
        const load = vi.fn((_id: string, _signal: AbortSignal) => new Promise<KnowledgeBatch>(resolve => { finish = resolve; }));
        const a = graph.expand('source', load);
        expect(graph.expand('source', load)).toBe(a);
        expect(graph.loading('source')).toBe(true);
        expect(load).toHaveBeenCalledOnce();
        graph.cancel('source');
        expect(load.mock.calls[0][1].aborted).toBe(true);
        finish({ nodes: [{ id: 'stale', label: 'Late' }] });
        expect(await a).toBe(false);
        expect(graph.node('stale')).toBeUndefined();
        await expect(graph.expand('source', () => { throw Error('offline'); })).rejects.toThrow('offline');
        expect(graph.loading('source')).toBe(false);
        expect(await graph.expand('source', async () => ({ nodes: [nodes[2], { id: 'new', label: 'New' }] }))).toBe(true);
        expect(graph.node('new')).toBeDefined();
    });

    it('cannot resurrect a revoked neighbour or overwrite a newer local edit with stale page data', async () => {
        const graph = fixture();
        const next = graph.expand('answer', async () => ({ nodes: [nodes[1], nodes[3]] }));
        graph.patch({ nodes: [{ ...nodes[1], label: 'Current' }] });
        await next;
        expect(graph.node('memory')?.label).toBe('Current');
        graph.select('memory');
        const stale = graph.expand('answer', async () => ({ nodes: [nodes[1]], links: [links[0]] }));
        graph.patch({ removeNodes: ['memory'] });
        expect(await stale).toBe(false);
        expect(graph.node('memory')).toBeUndefined();
        expect(graph.selected()).toBeNull();
    });

    it('updates independent snapshots without reading unrelated edges, even when a missing endpoint returns', () => {
        const feed = signal(nodes);
        let reads = 0;
        const tracked = links.map(edge => new Proxy(edge, {
            get(record, field, target) {
                if (field === 'from') reads++;
                return Reflect.get(record, field, target);
            },
        }));
        const graph = createKnowledgeGraph();
        const stop = bindKnowledgeSources(graph, { data: feed }, tracked);
        expect(reads).toBeGreaterThan(0);
        reads = 0;
        feed.set(nodes.slice(1));
        expect(graph.node('answer')).toBeUndefined();
        feed.set(nodes);
        expect(reads).toBe(0);
        expect(graph.path('answer', 'memory')?.links[0].id).toBe('used');
        stop();
    });

    it('does not tell observers that a page finished before the new records are visible', async () => {
        const graph = fixture();
        const samples: boolean[] = [];
        const dispose = effect(() => {
            if (!graph.loading()) samples.push(!!graph.node('next'));
        });
        await graph.expand('answer', async () => ({ nodes: [{ id: 'next', label: 'New' }] }));
        expect(samples).toEqual([false, true]);
        dispose();
    });

    it('follows independent DataSource changes, stops ownership and accepts a plain array on either side', async () => {
        const source = createDataSource<KnowledgeNode>({ data: nodes.slice(), pageSize: 0 });
        const edges = createDataSource<KnowledgeLink>({ data: links.slice(), pageSize: 0 });
        const graph = createKnowledgeGraph();
        const stop = bindKnowledgeSources(graph, source, edges);
        await vi.waitFor(() => expect(graph.view().links).toHaveLength(4));
        graph.select('source');
        source.patch('source', { label: 'Changed' });
        await vi.waitFor(() => expect(graph.node('source')?.label).toBe('Changed'));
        expect(graph.selected()).toBe('source');
        edges.patch('used', { to: 'source' });
        await vi.waitFor(() => expect(graph.path('answer', 'source')?.links).toHaveLength(1));
        stop();
        source.patch('source', { label: 'Detached' });
        expect(graph.node('source')?.label).toBe('Changed');
        const stopAgain = bindKnowledgeSources(graph, nodes, edges);
        expect(graph.node('source')?.label).toBe('Evidence');
        stopAgain();
        source.dispose();
        edges.dispose();
    });
});
