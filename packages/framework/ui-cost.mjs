// Run after the workspace build with node packages/framework/ui-cost.mjs.
// Same consumer, browser conditions, target and compression as entry-cost.test.ts.
// Differences are marginal in registration order. Shared code counts once, with
// the first group that needs it. Deferred chunks do not count as initial JS.
import { build } from 'vite';
import { gzipSync } from 'node:zlib';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';
import { existsSync } from 'node:fs';

const root = fileURLToPath(new URL('.', import.meta.url));
const barrel = resolve(root, '../ui/dist/index.js').replaceAll('\\', '/');
const groups = [
    ['Planning and organisation', 'gantt org-chart'],
    ['Diagram, workflow, knowledge', 'diagram workflow workflow-editor knowledge-graph knowledge-graph-3d'],
    ['Editors, chat, whiteboard', 'code-editor block-editor diff-viewer chat speech-button whiteboard'],
    ['Local media', 'file-preview video-player video-editor'],
    ['Sharing, codes, map, gradient, captcha', 'share barcode qr-code code-scanner map color-gradient captcha'],
    ['Pivot Grid', 'pivot-grid'],
];
const deferred = new Set(groups.flatMap(([, names]) => names.split(' ')));
const entry = '\0consumer';

// Optional: node packages/framework/ui-cost.mjs --baseline ../old/packages
// Build core and UI in both trees first. Keep the old registration list fixed
// and replace groups cumulatively, including each group's relative imports.
function comparison(packages) {
    const dist = path => resolve(path, 'ui/dist').replaceAll('\\', '/') + '/';
    const before = dist(packages);
    const after = dist(resolve(root, '..'));
    const updated = new Set();
    const core = { find: /^@pdxui\/core$/, replacement: resolve(packages, 'core/dist/pragmatic-core.es.js') };
    return {
        updated,
        aliases: [
            { find: /^@pdxui\/ui$/, replacement: before + 'index.js' },
            core,
        ],
        useCurrentCore() { core.replacement = resolve(root, '../core/dist/pragmatic-core.es.js'); },
        resolve(id, from) {
            if (!from || !id.startsWith('.')) return;
            const source = [before, after].find(dir => from.startsWith(dir));
            if (!source) return;
            const file = resolve(dirname(from), id).replaceAll('\\', '/');
            if (!file.startsWith(source)) return;
            const relative = file.slice(source.length);
            const current = updated.has('*') || updated.has(relative.split('/')[0]) || !existsSync(before + relative);
            return (current ? after : before) + relative;
        },
    };
}

async function measure(base) {
    const omitted = new Set();
    const result = await build({
        configFile: false, root, logLevel: 'silent', mode: 'production',
        resolve: { alias: [
            { find: '@pdxui/framework/ui', replacement: resolve(root, 'dist/ui.js') },
            ...base?.aliases ?? [],
        ], conditions: ['module', 'browser', 'production'] },
        define: { 'process.env.NODE_ENV': JSON.stringify('production') },
        plugins: [{
            name: 'catalogue-consumer',
            enforce: 'pre',
            resolveId: (id, from) => id === entry ? id : base?.resolve(id, from),
            load: id => id === entry ? "import '@pdxui/framework/ui';" : null,
            transform(code, id) {
                if (base || id !== barrel || !deferred.size) return;
                return code.replace(/^import ["']\.\/([\w-]+)\/pdx-[\w-]+\.js["'];$/gm, (line, name) => {
                    if (!deferred.has(name)) return line;
                    omitted.add(name);
                    return '';
                });
            },
        }],
        build: { write: false, minify: 'esbuild', target: 'es2022', cssCodeSplit: true,
            rollupOptions: { input: entry, preserveEntrySignatures: false } },
    });
    if (!base && omitted.size !== deferred.size) throw Error('UI barrel format changed. Check omitted registrations.');
    const chunks = new Map(result.output.filter(c => c.type === 'chunk').map(c => [c.fileName, c]));
    const seen = new Set();
    function bytes(chunk) {
        if (seen.has(chunk.fileName)) return 0;
        seen.add(chunk.fileName);
        return gzipSync(chunk.code, { level: 9 }).length + chunk.imports.reduce((sum, name) => sum + bytes(chunks.get(name)), 0);
    }
    return bytes([...chunks.values()].find(c => c.isEntry));
}

async function compareExisting(path) {
    const base = comparison(path);
    let bytes = await measure(base);
    console.log('Baseline', bytes, 'B gzip');
    base.useCurrentCore();
    for (const [label, names] of [
        ['Runtime', ''],
        ['Shared', 'shared icon flag number-input'],
        ['Grid and filters', 'data-grid filter-builder'],
        ['Forms', 'auto-form form form-template form-field field-group field-list form-section'],
        ['Planning', 'scheduler kanban'],
        ['Media', 'file-manager file-upload image-editor rich-text pdf-viewer json-editor'],
        ['Other controls, navigation, sources', '*'],
    ]) {
        for (const name of names.split(' ')) base.updated.add(name);
        const total = await measure(base);
        console.log(label, total - bytes, 'B added,', total, 'B total');
        bytes = total;
    }
    return bytes;
}

let previous = await measure();
if (process.argv[2] === '--baseline' && await compareExisting(process.argv[3]) !== previous) {
    throw Error('Baseline registrations differ from the current catalogue without the new components.');
}
console.log('Existing registrations on this build', previous, 'B gzip');
for (const [label, names] of groups) {
    for (const name of names.split(' ')) deferred.delete(name);
    const total = await measure();
    console.log(label, total - previous, 'B added,', total, 'B total');
    previous = total;
}
