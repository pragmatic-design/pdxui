// What a bundle keeps, in minified bytes by source file: the build of
// framework/tests/entry-cost.test.ts with core resolved to its sources and a source map, each byte of
// the minified output given to the source its mapping names. Rollup's rendered length cannot say it:
// it counts what the minifier removes afterwards, a branch behind DEV with it.
//   node packages/showcase/tools/perf/bundle-by-source.mjs "<consumer code>" [top] [--functions <source suffix>]
//   node packages/showcase/tools/perf/bundle-by-source.mjs app:<dir of a PDX app> [top] [--functions <source suffix>]
// The consumer code is what an app would write: "import '@pdxui/ui/button';". ui and the compiler are
// read from their dist, so build them first. With --functions: the bytes of that source by top-level
// declaration or class member, the nearest one above the line each byte comes from.
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { gzipSync } from 'node:zlib';
import { readFileSync } from 'node:fs';

const argv = process.argv.slice(2);
const fnAt = argv.indexOf('--functions');
const fnSource = fnAt >= 0 ? argv.splice(fnAt, 2)[1] : null;
const repo = fileURLToPath(new URL('../../../..', import.meta.url));
const [code, topArg] = argv;
const TOP = Number(topArg ?? 40);
const FRAMEWORK = join(repo, 'packages', 'framework');
const CORE = join(repo, 'packages', 'core');
const coreExports = JSON.parse(readFileSync(join(CORE, 'package.json'), 'utf8')).exports;
const require = createRequire(join(FRAMEWORK, 'package.json'));
const { build } = await import(pathToFileURL(require.resolve('vite')).href);
const CONSUMER = '\0consumer';
// `app:<dir>`: a PDX app's own index.html in place of a line of consumer code.
const appDir = code.startsWith('app:') ? code.slice(4) : null;
const appPlugins = appDir ? [(await import(pathToFileURL(join(repo, 'packages', 'compiler', 'dist', 'index.js')).href)).pdx()] : [];
const result = await build({
    configFile: false, root: appDir ?? FRAMEWORK, logLevel: 'silent', mode: 'production',
    resolve: { conditions: ['module', 'browser', 'production'] },
    define: { 'process.env.NODE_ENV': '"production"' },
    plugins: [
        { name: 'consumer', resolveId: (id) => (id === CONSUMER ? id : null), load: (id) => (id === CONSUMER ? code : null) },
        {
            name: 'core-from-source', enforce: 'pre',
            resolveId(id) {
                if (id !== '@pdxui/core' && !id.startsWith('@pdxui/core/')) return null;
                const sub = id === '@pdxui/core' ? '.' : './' + id.slice('@pdxui/core/'.length);
                const entry = coreExports[sub]?.development;
                if (!entry) throw new Error(`no source entry for ${id}`);
                return join(CORE, entry);
            },
        },
        ...appPlugins,
    ],
    build: { write: false, minify: 'esbuild', sourcemap: 'hidden', target: 'es2022', cssCodeSplit: true, modulePreload: { polyfill: false }, rollupOptions: appDir ? {} : { input: CONSUMER, preserveEntrySignatures: false } },
});
const output = Array.isArray(result) ? result[0] : result;
const chunks = new Map(output.output.filter((o) => o.type === 'chunk').map((c) => [c.fileName, c]));
const entry = [...chunks.values()].find((c) => c.isEntry);
const seen = new Set();
const stack = [entry.fileName];
while (stack.length) { const n = stack.pop(); if (seen.has(n)) continue; seen.add(n); stack.push(...(chunks.get(n)?.imports ?? [])); }

const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
function decodeLine(line) {
    const segments = [];
    for (const part of line.split(',')) {
        if (!part) continue;
        const fields = [];
        let value = 0, shift = 0;
        for (const ch of part) {
            const digit = B64.indexOf(ch);
            value += (digit & 31) << shift;
            if (digit & 32) { shift += 5; continue; }
            fields.push(value & 1 ? -(value >> 1) : value >> 1);
            value = 0; shift = 0;
        }
        segments.push(fields);
    }
    return segments;
}

const bySource = {};
const byLine = new Map();
let bytes = 0, raw = 0;
for (const n of seen) {
    const c = chunks.get(n);
    bytes += gzipSync(c.code, { level: 9 }).length;
    raw += c.code.length;
    const map = c.map;
    const lines = c.code.split('\n');
    let source = 0, srcLine = 0, srcCol = 0;
    map.mappings.split(';').forEach((encoded, lineNo) => {
        const text = lines[lineNo] ?? '';
        let col = 0;
        const marks = [];
        for (const seg of decodeLine(encoded)) {
            col += seg[0];
            if (seg.length >= 4) { source += seg[1]; srcLine += seg[2]; srcCol += seg[3]; marks.push([col, source, srcLine]); }
            else marks.push([col, -1, 0]);
        }
        if (marks.length && marks[0][0] > 0) marks.unshift([0, -1, 0]);
        if (!marks.length) marks.push([0, -1, 0]);
        for (let i = 0; i < marks.length; i++) {
            const end = i + 1 < marks.length ? marks[i + 1][0] : text.length;
            const size = end - marks[i][0];
            const name = marks[i][1] < 0 ? '(unmapped)' : map.sources[marks[i][1]].replaceAll('\\', '/').replace(/^(\.\.\/)+/, '').replace(/^.*\/packages\//, '');
            bySource[name] = (bySource[name] ?? 0) + size;
            if (fnSource && name.endsWith(fnSource)) {
                const key = `${marks[i][1]}:${marks[i][2]}`;
                byLine.set(key, { index: marks[i][1], line: marks[i][2], size: (byLine.get(key)?.size ?? 0) + size, content: map.sourcesContent?.[marks[i][1]] });
            }
        }
    });
}
console.log(`gzip ${bytes} B, minified ${raw} B`);
for (const [id, n] of Object.entries(bySource).sort((a, b) => b[1] - a[1]).slice(0, TOP)) console.log(String(n).padStart(7), `${(100 * n / raw).toFixed(1).padStart(5)}%`, id);

if (fnSource) {
    const groups = {};
    for (const { line, size, content } of byLine.values()) {
        const src = content.split('\n');
        let at = line;
        // A top-level declaration, or a class member: four spaces, a name, and a line ending in `{`.
        const top = /^(export\s+)?(default\s+)?(abstract\s+)?(async\s+)?(function|const|let|class|type|interface)\b/;
        const member = /^ {4}(?!(if|for|while|switch|return|try|else|do|const|let|var|throw|await|new)\b)((static|private|protected|public|override|async|get|set)\s+)*[#\w$]+\s*(<[^>]*>)?\(.*\{\s*$/;
        while (at > 0 && !top.test(src[at]) && !member.test(src[at])) at--;
        const label = `${String(at + 1).padStart(5)}  ${src[at].trim().slice(0, 90)}`;
        groups[label] = (groups[label] ?? 0) + size;
    }
    console.log(`\n${fnSource}, minified bytes by top-level declaration:`);
    for (const [label, n] of Object.entries(groups).sort((a, b) => b[1] - a[1]).slice(0, 60)) console.log(String(n).padStart(7), label);
}
