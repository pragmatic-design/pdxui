// The contract of a file provider (#1710), as a suite every provider runs: the in-memory one
// (file-provider-memory.test.ts), the HTTP one over a server (file-provider-http.test.ts), and a
// backend's adapter, which imports this file and calls describeFileProvider with its own factory.
//
// The factory gets the tree a test starts from and returns a provider that holds exactly that.

import { describe, it, expect } from 'vitest';
import { FileProviderError, type FileErrorCode, type FileProvider } from '../../src/shared/file-provider';

/** One entry of the tree a test starts from. A folder ends with `/`; a file has its content. */
export interface SeedEntry {
    path: string;
    content?: string;
    mime?: string;
    permissions?: { write: boolean; delete: boolean };
}

/** The tree most tests start from. */
export const SEED: SeedEntry[] = [
    { path: '/docs/' },
    { path: '/docs/readme.txt', content: 'hello', mime: 'text/plain' },
    { path: '/docs/specs/' },
    { path: '/docs/specs/a.md', content: '# A', mime: 'text/markdown' },
    { path: '/images/' },
    { path: '/images/logo.png', content: 'png-bytes', mime: 'image/png' },
    { path: '/notes.txt', content: 'note', mime: 'text/plain' },
    { path: '/locked/', permissions: { write: false, delete: false } },
    { path: '/locked/kept.txt', content: 'kept', permissions: { write: false, delete: false } },
];

const names = async (p: FileProvider, path: string) => (await p.list(path)).entries.map((e) => e.name).sort();

/** Rejects with a FileProviderError of this code. */
async function refuses(work: Promise<unknown>, code: FileErrorCode): Promise<void> {
    const error = await work.then(() => null, (e: unknown) => e);
    expect(error, `expected a ${code} error`).toBeInstanceOf(FileProviderError);
    expect((error as FileProviderError).code).toBe(code);
}

async function text(content: Blob | string, provider: FileProvider): Promise<string> {
    if (typeof content !== 'string') return content.text();
    // A URL: the provider's own download path must reach it.
    expect(provider, 'a provider that answers a download with a URL').toBeTruthy();
    const res = await fetch(content);
    return res.text();
}

export function describeFileProvider(name: string, factory: (seed: SeedEntry[]) => FileProvider): void {
    describe(`${name}: the file provider contract`, () => {
        describe('list and stat', () => {
            it('lists the entries directly inside a folder, with their kind', async () => {
                const p = factory(SEED);
                const root = (await p.list('/')).entries;
                expect(root.map((e) => `${e.name}:${e.kind}`).sort()).toEqual(['docs:folder', 'images:folder', 'locked:folder', 'notes.txt:file']);
                expect(await names(p, '/docs')).toEqual(['readme.txt', 'specs']);
            });

            it('gives each entry its full path, and a file its size and type', async () => {
                const p = factory(SEED);
                const readme = (await p.list('/docs')).entries.find((e) => e.name === 'readme.txt')!;
                expect(readme).toMatchObject({ path: '/docs/readme.txt', kind: 'file', size: 5, mime: 'text/plain' });
                expect(typeof readme.modified).toBe('string');
            });

            it('carries the permissions of an entry that has them', async () => {
                const p = factory(SEED);
                expect((await p.stat('/locked/kept.txt')).permissions).toEqual({ write: false, delete: false });
            });

            it('reads a path written with a trailing slash as the same path', async () => {
                const p = factory(SEED);
                expect(await names(p, '/docs/')).toEqual(['readme.txt', 'specs']);
                expect((await p.stat('/docs/specs/')).path).toBe('/docs/specs');
            });

            it('refuses a path that is not there, and a list of a file', async () => {
                const p = factory(SEED);
                await refuses(p.list('/nowhere'), 'not-found');
                await refuses(p.stat('/docs/missing.txt'), 'not-found');
                await refuses(p.list('/notes.txt'), 'not-found');
            });
        });

        describe('createFolder', () => {
            it('creates an empty folder and returns it', async () => {
                const p = factory(SEED);
                const made = await p.createFolder('/docs/drafts');
                expect(made).toMatchObject({ path: '/docs/drafts', name: 'drafts', kind: 'folder' });
                expect(await names(p, '/docs')).toEqual(['drafts', 'readme.txt', 'specs']);
                expect((await p.list('/docs/drafts')).entries).toEqual([]);
            });

            it('refuses a taken name, a missing parent, a bad name and a folder it may not write', async () => {
                const p = factory(SEED);
                await refuses(p.createFolder('/docs/specs'), 'conflict');
                await refuses(p.createFolder('/nowhere/x'), 'not-found');
                await refuses(p.createFolder('/docs/..'), 'invalid');
                await refuses(p.createFolder('/locked/new'), 'forbidden');
            });
        });

        describe('rename', () => {
            it('renames a file in place and returns it as it is now', async () => {
                const p = factory(SEED);
                const renamed = await p.rename('/docs/readme.txt', 'intro.txt');
                expect(renamed).toMatchObject({ path: '/docs/intro.txt', name: 'intro.txt', kind: 'file' });
                expect(await names(p, '/docs')).toEqual(['intro.txt', 'specs']);
                expect(await text(await p.download('/docs/intro.txt'), p)).toBe('hello');
            });

            it('renames a folder with what is inside it', async () => {
                const p = factory(SEED);
                await p.rename('/docs/specs', 'design');
                expect(await names(p, '/docs/design')).toEqual(['a.md']);
                await refuses(p.stat('/docs/specs/a.md'), 'not-found');
            });

            it('refuses a taken name, a name with a slash, and an entry it may not write', async () => {
                const p = factory(SEED);
                await refuses(p.rename('/docs/readme.txt', 'specs'), 'conflict');
                await refuses(p.rename('/docs/readme.txt', 'a/b'), 'invalid');
                await refuses(p.rename('/docs/readme.txt', ' '), 'invalid');
                await refuses(p.rename('/locked/kept.txt', 'other.txt'), 'forbidden');
                await refuses(p.rename('/docs/none.txt', 'x'), 'not-found');
            });
        });

        describe('move', () => {
            it('moves files and folders into another folder', async () => {
                const p = factory(SEED);
                await p.move(['/notes.txt', '/docs/specs'], '/images');
                expect(await names(p, '/images')).toEqual(['logo.png', 'notes.txt', 'specs']);
                expect(await names(p, '/images/specs')).toEqual(['a.md']);
                expect(await names(p, '/')).toEqual(['docs', 'images', 'locked']);
            });

            it('refuses a folder into itself or its own child, and a name the target already has', async () => {
                const p = factory(SEED);
                await refuses(p.move(['/docs'], '/docs/specs'), 'conflict');
                await refuses(p.move(['/docs'], '/docs'), 'conflict');
                await p.createFolder('/images/docs');
                await refuses(p.move(['/docs'], '/images'), 'conflict');
            });

            it('refuses a target that is not a folder, and what it may not move or put there', async () => {
                const p = factory(SEED);
                await refuses(p.move(['/notes.txt'], '/docs/readme.txt'), 'not-found');
                await refuses(p.move(['/locked/kept.txt'], '/docs'), 'forbidden');
                await refuses(p.move(['/notes.txt'], '/locked'), 'forbidden');
            });

            it('moves nothing when one of the entries is refused', async () => {
                const p = factory(SEED);
                await refuses(p.move(['/notes.txt', '/locked/kept.txt'], '/docs'), 'forbidden');
                expect(await names(p, '/')).toContain('notes.txt');
            });
        });

        describe('copy', () => {
            it('copies a folder with what is inside it, and leaves the source', async () => {
                const p = factory(SEED);
                if (!p.copy) return;
                await p.copy(['/docs/specs', '/notes.txt'], '/images');
                expect(await names(p, '/images/specs')).toEqual(['a.md']);
                expect(await names(p, '/docs/specs')).toEqual(['a.md']);
                expect(await text(await p.download('/images/notes.txt'), p)).toBe('note');
            });

            it('refuses a name the target already has', async () => {
                const p = factory(SEED);
                if (!p.copy) return;
                await refuses(p.copy(['/docs/readme.txt'], '/docs'), 'conflict');
            });
        });

        describe('remove', () => {
            it('removes files, and a folder with everything in it', async () => {
                const p = factory(SEED);
                await p.remove(['/notes.txt', '/docs']);
                expect(await names(p, '/')).toEqual(['images', 'locked']);
                await refuses(p.stat('/docs/specs/a.md'), 'not-found');
            });

            it('refuses what it may not delete, and removes nothing then', async () => {
                const p = factory(SEED);
                await refuses(p.remove(['/notes.txt', '/locked/kept.txt']), 'forbidden');
                expect(await names(p, '/')).toContain('notes.txt');
                await refuses(p.remove(['/nowhere']), 'not-found');
                await refuses(p.remove(['/']), 'forbidden');
            });
        });

        describe('upload and download', () => {
            it('puts a file in a folder under its own name, and gives back its content', async () => {
                const p = factory(SEED);
                const file = new File(['uploaded'], 'new.txt', { type: 'text/plain' });
                const entry = await p.upload('/docs', file);
                expect(entry).toMatchObject({ path: '/docs/new.txt', name: 'new.txt', kind: 'file', size: 8, mime: 'text/plain' });
                expect(await text(await p.download('/docs/new.txt'), p)).toBe('uploaded');
            });

            it('gives back a file\'s content with its type, which a picture needs to be drawn', async () => {
                const p = factory(SEED);
                const content = await p.download('/images/logo.png');
                const type = typeof content === 'string' ? (await fetch(content)).headers.get('content-type') : content.type;
                expect(type).toBe('image/png');
            });

            it('reports progress up to the whole file', async () => {
                const p = factory(SEED);
                const seen: number[] = [];
                await p.upload('/docs', new File(['12345'], 'p.txt'), { onProgress: (x) => seen.push(x.loaded) });
                expect(seen.length).toBeGreaterThan(0);
                expect(seen[seen.length - 1]).toBe(5);
            });

            it('rejects with an AbortError when its signal aborts, and keeps nothing', async () => {
                const p = factory(SEED);
                const controller = new AbortController();
                controller.abort();
                const error = await p.upload('/docs', new File(['x'], 'cut.txt'), { signal: controller.signal }).then(() => null, (e: unknown) => e);
                expect((error as Error)?.name).toBe('AbortError');
                expect(await names(p, '/docs')).not.toContain('cut.txt');
            });

            it('rejects with the reason the caller aborted with', async () => {
                const p = factory(SEED);
                const controller = new AbortController();
                const reason = new Error('left the page');
                controller.abort(reason);
                await expect(p.upload('/docs', new File(['x'], 'cut.txt'), { signal: controller.signal })).rejects.toBe(reason);
            });

            it('refuses a taken name, a missing folder, and a folder it may not write', async () => {
                const p = factory(SEED);
                await refuses(p.upload('/docs', new File(['x'], 'readme.txt')), 'conflict');
                await refuses(p.upload('/nowhere', new File(['x'], 'a.txt')), 'not-found');
                await refuses(p.upload('/locked', new File(['x'], 'a.txt')), 'forbidden');
            });

            it('refuses a second upload of a name taken while the first was in flight', async () => {
                const p = factory(SEED);
                const results = await Promise.allSettled([
                    p.upload('/docs', new File(['first'], 'x.txt')),
                    p.upload('/docs', new File(['second'], 'x.txt')),
                ]);
                expect(results.map((r) => r.status)).toEqual(['fulfilled', 'rejected']);
                await refuses(Promise.reject((results[1] as PromiseRejectedResult).reason), 'conflict');
                expect(await text(await p.download('/docs/x.txt'), p)).toBe('first');
            });

            it('refuses to download a folder or a missing file', async () => {
                const p = factory(SEED);
                await refuses(p.download('/docs'), 'not-found');
                await refuses(p.download('/docs/none.txt'), 'not-found');
            });
        });

        describe('replace', () => {
            it('replaces a file\'s content and type, and keeps its path and name', async () => {
                const p = factory(SEED);
                if (!p.replace) return;
                const entry = await p.replace('/images/logo.png', new File(['jpeg-bytes!'], 'other.jpg', { type: 'image/jpeg' }));
                expect(entry).toMatchObject({ path: '/images/logo.png', name: 'logo.png', kind: 'file', size: 11, mime: 'image/jpeg' });
                expect(await p.stat('/images/logo.png')).toMatchObject({ size: 11, mime: 'image/jpeg' });
                expect(await names(p, '/images')).toEqual(['logo.png']);
                expect(await text(await p.download('/images/logo.png'), p)).toBe('jpeg-bytes!');
            });

            it('refuses a folder and a missing path with not-found, and a file it may not write with forbidden', async () => {
                const p = factory(SEED);
                if (!p.replace) return;
                await refuses(p.replace('/docs', new File(['x'], 'x.txt')), 'not-found');
                await refuses(p.replace('/docs/none.txt', new File(['x'], 'x.txt')), 'not-found');
                await refuses(p.replace('/locked/kept.txt', new File(['x'], 'x.txt')), 'forbidden');
                expect(await text(await p.download('/locked/kept.txt'), p)).toBe('kept');
            });

            it('reports progress, and an abort keeps the old content', async () => {
                const p = factory(SEED);
                if (!p.replace) return;
                const seen: number[] = [];
                await p.replace('/notes.txt', new File(['12345'], 'n.txt', { type: 'text/plain' }), { onProgress: (x) => seen.push(x.loaded) });
                expect(seen.length).toBeGreaterThan(0);
                expect(seen[seen.length - 1]).toBe(5);
                const controller = new AbortController();
                controller.abort();
                const error = await p.replace('/notes.txt', new File(['cut'], 'n.txt'), { signal: controller.signal }).then(() => null, (e: unknown) => e);
                expect((error as Error)?.name).toBe('AbortError');
                expect(await text(await p.download('/notes.txt'), p)).toBe('12345');
            });

            it('refuses a replace of a file removed while it was in flight', async () => {
                const p = factory(SEED);
                if (!p.replace) return;
                const replacing = p.replace('/notes.txt', new File(['late'], 'n.txt'));
                const removing = p.remove(['/notes.txt']);
                await refuses(replacing, 'not-found');
                await removing;
                await refuses(p.stat('/notes.txt'), 'not-found');
            });
        });
    });
}
