// The in-memory file provider (#1710) against the contract every provider runs, and what only it has.

import { describe, it, expect } from 'vitest';
import { createMemoryFileProvider } from '../../src/shared/memory-file-provider';
import { normalizePath, parentPath, baseName, joinPath, isWithin } from '../../src/shared/file-provider';
import { describeFileProvider, SEED } from './file-provider-contract';

describeFileProvider('createMemoryFileProvider', (seed) => createMemoryFileProvider({ entries: seed }));

describe('createMemoryFileProvider', () => {
    it('creates the folders a seeded path names without listing them', async () => {
        const p = createMemoryFileProvider({ entries: [{ path: '/a/b/c.txt', content: 'c' }] });
        expect((await p.list('/a')).entries.map((e) => e.path)).toEqual(['/a/b']);
    });

    it('has replace, so the contract\'s replace block runs on it', () => {
        expect(createMemoryFileProvider().replace).toBeTypeOf('function');
    });

    it('starts empty, with the root', async () => {
        expect((await createMemoryFileProvider().list('/')).entries).toEqual([]);
    });

    it('gives a copy, so a caller that changes an entry changes nothing it holds', async () => {
        const p = createMemoryFileProvider({ entries: SEED });
        (await p.stat('/notes.txt')).name = 'changed';
        expect((await p.stat('/notes.txt')).name).toBe('notes.txt');
    });
});

describe('the path helpers', () => {
    it('normalise, split and join', () => {
        expect(normalizePath('docs//specs/./')).toBe('/docs/specs');
        expect(normalizePath('')).toBe('/');
        expect(parentPath('/docs/specs')).toBe('/docs');
        expect(parentPath('/docs')).toBe('/');
        expect(parentPath('/')).toBe('/');
        expect(baseName('/docs/specs/a.md')).toBe('a.md');
        expect(joinPath('/', 'a')).toBe('/a');
        expect(isWithin('/docs/specs', '/docs')).toBe(true);
        expect(isWithin('/docsy', '/docs')).toBe(false);
    });
});
