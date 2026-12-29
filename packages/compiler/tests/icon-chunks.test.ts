import { expect, it } from 'vitest';
import { build, type Rollup } from 'vite';
import { resolve } from 'node:path';
import { pdx } from '../src/plugin';
import { iconChunks } from '../src/icon-chunks';

async function bundle(manualChunks?: Rollup.OutputOptions['manualChunks']) {
    const icon = (name: string) => resolve(__dirname, '../../ui/src/icon/pragmatic/' + name + '.ts').replaceAll('\\', '/');
    const ids = ['check', 'plus', 'minus', 'clock', 'star', 'heart',
        'save', 'info', 'file', 'copy', 'undo', 'redo', 'tag', 'filter', 'inbox'].map(icon);
    const output = await build({
        root: __dirname, configFile: false, logLevel: 'silent',
        plugins: [pdx({ devtools: false }), {
            name: 'icon-consumer',
            resolveId(id) { return id === 'app' || id === 'gallery' || id === 'consumer' || id === 'loaders' ? id : null; },
            load(id) {
                if (id === 'app') return `import star from "${ids[4]}"; import heart from "${ids[5]}";
                    globalThis.initial = [star, heart]; globalThis.gallery = () => import('gallery');
                    globalThis.open = () => import('consumer'); globalThis.load = () => import('loaders');`;
                if (id === 'loaders') return `export default [${ids.map(path => '() => import("' + path + '")').join(',')}];`;
                if (id === 'gallery') {
                    const imports = ids.slice(6).map((path, i) => `import icon${i} from "${path}";`);
                    return imports.join('\n') + 'export default [' + imports.map((_, i) => 'icon' + i).join(',') + ']';
                }
                if (id !== 'consumer') return;
                // Two always drawn together. A third has another importer, the fourth is only dynamic.
                return `import plus from "${ids[1]}"; import minus from "${ids[2]}";
                    import check from "${ids[0]}"; import another from "extra";
                    globalThis.icons = [plus, minus, check, another];`;
            },
        }, {
            name: 'second-icon-consumer',
            resolveId(id) { return id === 'extra' ? id : null; },
            load(id) { if (id === 'extra') return `import check from "${ids[0]}"; export default () => check;`; },
        }],
        build: { write: false, rollupOptions: { input: 'app', output: { manualChunks } } },
    }) as Rollup.RollupOutput;
    const files = ids.map(id => output.output.find(c => c.type === 'chunk' && Object.hasOwn(c.modules, id))?.fileName);
    const entry = output.output.find(c => c.type === 'chunk' && c.isEntry)?.fileName;
    return { files, entry };
}

it('groups icons with identical static consumers and keeps other icons separate', async () => {
    const { files: [check, plus, minus, clock] } = await bundle();
    expect(plus).toBeDefined();
    expect(plus).toBe(minus);
    expect(new Set([check, plus, clock]).size).toBe(3);
    expect(clock).toBeDefined();
});

it('does not extract icons already drawn by the initial entry into another request', async () => {
    const { files, entry } = await bundle();
    expect(entry).toBeDefined();
    expect(files.slice(4, 6)).toEqual([entry, entry]);
});

it('a single dynamic name does not fetch a whole gallery', async () => {
    const { files } = await bundle();
    expect(files.slice(6).every(Boolean)).toBe(true);
    expect(new Set(files.slice(6)).size).toBe(9);
});

it('packs an explicit menu group without moving startup icons or unrelated names', async () => {
    const { files, entry } = await bundle(iconChunks([['check', 'clock', 'star', 'heart']]));
    expect(files[0]).toBeDefined();
    expect(files[0]).toBe(files[3]);
    expect(files[0]).not.toBe(entry);
    expect(files[1]).toBe(files[2]);
    expect(files[1]).not.toBe(files[0]);
    expect(files.slice(4, 6)).toEqual([entry, entry]);
    expect(new Set(files.slice(6)).size).toBe(9);
});

it('bounds large menu groups even when they are requested explicitly', async () => {
    const { files } = await bundle(iconChunks([['save', 'info', 'file', 'copy', 'undo', 'redo', 'tag', 'filter', 'inbox']]));
    expect(files.slice(6).every(Boolean)).toBe(true);
    expect(new Set(files.slice(6, 14)).size).toBe(1);
    expect(files[14]).not.toBe(files[6]);
});

it.each([undefined, true, false])('matched routes avoid redundant imports unless configured (%s)', async explicit => {
    let hoist: boolean | undefined;
    await build({
        root: __dirname, configFile: false, logLevel: 'silent',
        plugins: [pdx({ devtools: false, preloadRoutes: 'matched' }), {
            name: 'route-output',
            resolveId: id => id === 'entry' ? id : null,
            load: id => id === 'entry' ? 'globalThis.entry = true' : null,
            generateBundle(options) { hoist = options.hoistTransitiveImports; },
        }],
        build: { write: false, rollupOptions: { input: 'entry', output: { hoistTransitiveImports: explicit } } },
    });
    expect(hoist).toBe(explicit ?? false);
});

it('respects the application chunk policy', async () => {
    const { files: names } = await bundle(id => id.includes('/icon/pragmatic/') ? 'my-icons' : undefined);
    expect(names.every(name => name?.includes('my-icons'))).toBe(true);
});
