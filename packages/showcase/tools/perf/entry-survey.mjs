// What every component of the library costs an app that imports it alone: the gzipped JavaScript
// loaded at once and in all, built as framework/tests/entry-cost.test.ts builds a consumer, from the
// packages' dist. The difference between the two columns is what a component already loads on demand;
// a large first column with a small difference is where a part could be.
//   node packages/showcase/tools/perf/entry-survey.mjs [top] [tag …]
// With no tag, every component of ui's manifest. Build core and ui first.
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { gzipSync } from 'node:zlib';
import { readFileSync } from 'node:fs';

const repo = fileURLToPath(new URL('../../../..', import.meta.url));
const args = process.argv.slice(2);
const TOP = /^\d+$/.test(args[0] ?? '') ? Number(args.shift()) : 40;
const FRAMEWORK = join(repo, 'packages', 'framework');
const require = createRequire(join(FRAMEWORK, 'package.json'));
const { build } = await import(pathToFileURL(require.resolve('vite')).href);
const manifest = JSON.parse(readFileSync(join(repo, 'packages', 'ui', 'custom-elements.json'), 'utf8'));
const exported = new Set(Object.keys(JSON.parse(readFileSync(join(repo, 'packages', 'ui', 'package.json'), 'utf8')).exports));
const names = args.length
    ? args.map((t) => t.replace(/^pdx-/, ''))
    : manifest.modules.flatMap((m) => m.declarations.map((d) => d.tagName?.replace(/^pdx-/, ''))).filter((n) => n && exported.has('./' + n));
const CONSUMER = '\0consumer';
const rows = [];
for (const name of names) {
    const code = `import '@pdxui/ui/${name}';`;
    let output;
    try {
        const result = await build({
            configFile: false, root: FRAMEWORK, logLevel: 'silent', mode: 'production',
            resolve: { conditions: ['module', 'browser', 'production'] },
            define: { 'process.env.NODE_ENV': '"production"' },
            plugins: [{ name: 'consumer', resolveId: (id) => (id === CONSUMER ? id : null), load: (id) => (id === CONSUMER ? code : null) }],
            build: { write: false, minify: 'esbuild', target: 'es2022', cssCodeSplit: true, rollupOptions: { input: CONSUMER, preserveEntrySignatures: false } },
        });
        output = (Array.isArray(result) ? result[0] : result).output;
    } catch (error) {
        console.log(`${name}: ${String(error.message).split('\n')[0]}`);
        continue;
    }
    const chunks = new Map(output.filter((o) => o.type === 'chunk').map((c) => [c.fileName, c]));
    const entry = [...chunks.values()].find((c) => c.isEntry);
    const seen = new Set();
    const stack = [entry.fileName];
    while (stack.length) { const n = stack.pop(); if (seen.has(n)) continue; seen.add(n); stack.push(...(chunks.get(n)?.imports ?? [])); }
    const gz = (n) => gzipSync(chunks.get(n).code, { level: 9 }).length;
    rows.push({ name, initial: [...seen].reduce((s, n) => s + gz(n), 0), all: [...chunks.keys()].reduce((s, n) => s + gz(n), 0) });
}
rows.sort((a, b) => b.initial - a.initial);
const kib = (n) => (n / 1024).toFixed(1).padStart(7);
console.log(`${rows.length} components, KiB gzip of JavaScript: at once, in all, already on demand`);
for (const r of rows.slice(0, TOP)) console.log(`${kib(r.initial)} ${kib(r.all)} ${kib(r.all - r.initial)}  pdx-${r.name}`);
const median = rows.map((r) => r.initial).sort((a, b) => a - b)[Math.floor(rows.length / 2)];
console.log(`median at once ${kib(median).trim()} KiB; sum at once ${kib(rows.reduce((s, r) => s + r.initial, 0)).trim()} KiB`);
