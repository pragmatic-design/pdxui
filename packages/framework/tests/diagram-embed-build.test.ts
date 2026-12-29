// A read-only figure must stay independent of the interactive diagram demos,
// even when the editor and viewer share a renderer.
import { resolve } from 'node:path';
import { gzipSync } from 'node:zlib';
import { expect, it } from 'vitest';
import { build } from 'vite';
import { pdx } from '../../compiler/src/plugin';

it('embeds the storefront map without editor code in any chunk', async () => {
    const root = resolve(__dirname, '../../compiler/demo/infra');
    const result = await build({
        root,
        configFile: false,
        logLevel: 'silent',
        // Vitest starts with NODE_ENV=test. Use the same entry conditions as the installed app.
        resolve: { conditions: ['module', 'browser', 'production'] },
        define: { 'process.env.NODE_ENV': JSON.stringify('production') },
        plugins: [pdx({ devtools: false })],
        build: { write: false, rollupOptions: { input: resolve(root, 'architecture.html') } },
    });
    const output = Array.isArray(result) ? result[0] : result;
    if (!('output' in output)) throw new Error('Expected a single application build');
    const chunks = output.output.filter(c => c.type === 'chunk');
    const modules = chunks.flatMap(chunk => Object.keys(chunk.modules)).map(m => m.replaceAll('\\', '/'));
    const drawing = modules.filter(m => /\/(diagram|drawing)\//.test(m));
    expect(drawing.some(m => /\/diagram\/view\.[jt]s$/.test(m))).toBe(true);
    expect(drawing.filter(m => /\/(editor|interaction|clipboard|resize|connect|preview|mermaid|board|board-surface|pen|minimap|drag|touch|canvas)\.[jt]s$/.test(m))).toEqual([]);
    const entry = chunks.find(c => c.isEntry);
    expect(entry?.code).toContain('Storefront architecture');
    const seen = new Set<string>();
    function initial(name: string): number {
        if (seen.has(name)) return 0;
        seen.add(name);
        const chunk = chunks.find(c => c.fileName === name);
        if (!chunk) throw new Error('Missing chunk ' + name);
        return gzipSync(chunk.code, { level: 9 }).length + chunk.imports.reduce((total, file) => total + initial(file), 0);
    }
    const bytes = initial(entry!.fileName);
    // Measured 25,232 B gzip for the full initial graph, including runtime and controls.
    expect(bytes).toBeLessThanOrEqual(25 * 1024);
}, 60_000); // A cold Vite production build resolves the workspace packages from disk.
