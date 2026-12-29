import { describe, expect, it } from 'vitest';
import { createHierarchy } from '../src/data/hierarchy';

const people = [
    { id: 'a', reportsTo: 'b', name: 'Ali' },
    { id: 'b', reportsTo: null, name: 'Bao' },
    { id: 'c', reportsTo: 'a', name: 'Carlo' },
    { id: 'd', reportsTo: 'b', name: 'Dana' },
];
function model(data: typeof people) {
    return createHierarchy(data, { id: p => p.id, parent: p => p.reportsTo, label: p => p.name });
}

describe('createHierarchy', () => {
    it('links children before parents, preserving sibling order and original objects', () => {
        const h = model(people);
        expect(h.roots.map(n => n.id)).toEqual(['b']);
        expect(h.roots[0].children.map(n => n.label)).toEqual(['Ali', 'Dana']);
        expect(h.get('a')?.row).toBe(people[0]);
        expect(h.path('c').map(n => n.id)).toEqual(['b', 'a', 'c']);
        expect(h.path('unknown')).toEqual([]);
        expect(h.find('  AL ')).toEqual([h.get('a')]);
        expect(h.find('a', 2).map(n => n.id)).toEqual(['a', 'b']);
        expect(h.find('')).toEqual([]);
        expect(h.find('a', 0)).toEqual([]);
    });
    it('rejects ambiguous or disconnected relationships', () => {
        expect(() => model([people[0]])).toThrow(/b/);
        expect(() => model([...people, people[0]])).toThrow(/duplicate/i);
        expect(() => model(people.map(p => p.id === 'b' ? { ...p, reportsTo: 'c' } : p))).toThrow(/cycle/i);
    });
    it('supports long paths without recursive scans or copying a path into each node', () => {
        const h = model(Array.from({ length: 10000 }, (_, i) => ({
            id: String(i), name: 'User ' + i, reportsTo: i ? String(i - 1) : null,
        })));
        expect(h.path('9999')).toHaveLength(10000);
        expect(h.find('User 9999')[0].id).toBe('9999');
    });
});
