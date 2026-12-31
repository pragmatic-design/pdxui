// Who keeps alive what a js-framework-benchmark row costs: every object "Create 1,000 rows" allocates,
// grouped by kind, with what holds it. bench-heap.mjs says how many bytes a row adds; this says which
// function, array and scope they are, so that each can be traced to the line that creates it.
//
//   node tools/perf/bench-retainers.mjs <jfb clone> <page> [min per row]
//
// <jfb clone> and <page> are bench-heap.mjs's. Build the page with `--minify false`: a closure is named
// by its function and its `line:column` in the bundle, and a minified bundle is one line of one-letter
// names. A closure scope (`system / Context`) is told apart by the variables it holds.
//
// The table is filled and cleared once, then filled again: an object of the second fill has an id above
// every id of the snapshot taken before it, which is how the fill's own allocations are told from the
// page's. Kinds with fewer than [min per row] (0.5) objects a row are left out.
import { chromium } from '@playwright/test';
import { serve } from './lib.mjs';

const [root, pagePath, minArg] = process.argv.slice(2);
if (!root || !pagePath) {
    console.error('usage: bench-retainers.mjs <jfb clone> <page> [min per row]');
    process.exit(2);
}
const ROWS = 1000;
const min = Number(minArg ?? 0.5);

const server = await serve(root);
const browser = await chromium.launch();
let before, after;
try {
    const page = await browser.newPage();
    await page.goto(new URL(pagePath, server.url).href);
    await page.waitForSelector('#run');
    const cdp = await page.context().newCDPSession(page);
    await cdp.send('HeapProfiler.enable');
    const click = async (id, want) => {
        await page.click(`#${id}`);
        await page.waitForFunction((n) => document.querySelectorAll('tbody tr').length === n, want);
    };
    const snapshotOf = async () => {
        await cdp.send('HeapProfiler.collectGarbage');
        await cdp.send('HeapProfiler.collectGarbage');
        let text = '';
        const onChunk = ({ chunk }) => { text += chunk; };
        cdp.on('HeapProfiler.addHeapSnapshotChunk', onChunk);
        await cdp.send('HeapProfiler.takeHeapSnapshot', { reportProgress: false });
        cdp.off('HeapProfiler.addHeapSnapshotChunk', onChunk);
        return JSON.parse(text);
    };
    await click('run', ROWS);
    await click('clear', 0);
    before = await snapshotOf();
    await click('run', ROWS);
    after = await snapshotOf();
} finally {
    await browser.close();
    server.close();
}

const { node_fields: nf, edge_fields: ef, location_fields: lf, node_types: [nodeTypes], edge_types: [edgeTypes] } = after.snapshot.meta;
const NF = nf.length, EF = ef.length, LF = lf.length;
const nType = nf.indexOf('type'), nName = nf.indexOf('name'), nId = nf.indexOf('id'), nSize = nf.indexOf('self_size'), nEdges = nf.indexOf('edge_count');
const eType = ef.indexOf('type'), eName = ef.indexOf('name_or_index'), eTo = ef.indexOf('to_node');
const { nodes, edges, strings } = after;
const count = nodes.length / NF;

let lastBefore = 0;
{
    const fields = before.snapshot.meta.node_fields, step = fields.length, id = fields.indexOf('id');
    for (let i = 0; i < before.nodes.length; i += step) if (before.nodes[i + id] > lastBefore) lastBefore = before.nodes[i + id];
}
const typeOf = (i) => nodeTypes[nodes[i * NF + nType]];
const nameOf = (i) => strings[nodes[i * NF + nName]];

const firstEdge = new Uint32Array(count + 1);
for (let i = 0, e = 0; i < count; i++) { firstEdge[i] = e; e += nodes[i * NF + nEdges] * EF; }
firstEdge[count] = edges.length;
// An index and a hidden slot say nothing: `[n]`. A property, a context variable and an internal field
// (`elements`, `context`, `properties`) are the name the holder keeps the object under.
const edgeLabel = (e) => {
    const type = edgeTypes[edges[e + eType]];
    return type === 'element' || type === 'hidden' ? '[n]' : `${type}:${strings[edges[e + eName]]}`.replace(/:\d+$/, ':n');
};
const holdersOf = Array.from({ length: count }, () => []);
for (let i = 0; i < count; i++) {
    for (let e = firstEdge[i]; e < firstEdge[i + 1]; e += EF) {
        const type = edgeTypes[edges[e + eType]];
        if (type !== 'weak' && type !== 'shortcut') holdersOf[edges[e + eTo] / NF].push([i, e]);
    }
}

const position = new Map();
for (let i = 0; i < after.locations.length; i += LF) {
    position.set(after.locations[i + lf.indexOf('object_index')] / NF, `${after.locations[i + lf.indexOf('line')] + 1}:${after.locations[i + lf.indexOf('column')] + 1}`);
}
const contextVariables = (i) => {
    const names = [];
    for (let e = firstEdge[i]; e < firstEdge[i + 1]; e += EF) if (edgeTypes[edges[e + eType]] === 'context') names.push(strings[edges[e + eName]]);
    return names.sort().join(',');
};
const kindOf = (i) => {
    const type = typeOf(i);
    if (/string|number/.test(type)) return `(${type})`;
    if (type === 'closure') return `closure ${nameOf(i) || '(anonymous)'}@${position.get(i) ?? '?'}`;
    if (type === 'native') return `native ${nameOf(i).replace(/ class="[^"]*"/, '').slice(0, 30)}`;
    const name = nameOf(i).slice(0, 50);
    return name === 'system / Context' ? `scope {${contextVariables(i)}}` : `${type} ${name}`;
};

const groups = new Map();
for (let i = 0; i < count; i++) {
    if (nodes[i * NF + nId] <= lastBefore) continue;
    // An array's backing store is held by the array alone, which says nothing: it is named by its
    // size — room to spare shows there — and by what holds the array.
    const store = typeOf(i) === 'array' && holdersOf[i].length === 1 && edgeLabel(holdersOf[i][0][1]) === 'internal:elements';
    const held = store ? holdersOf[holdersOf[i][0][0]] : holdersOf[i];
    const holders = [...new Set(held.map(([p, e]) => `${kindOf(p)} --${edgeLabel(e)}`))].sort().slice(0, 4);
    const kind = store ? `backing store of ${nodes[i * NF + nSize]} B, of the array` : kindOf(i);
    const key = `${kind}\n          held by ${holders.join('  |  ')}`;
    const group = groups.get(key) ?? { count: 0, size: 0 };
    group.count++;
    group.size += nodes[i * NF + nSize];
    groups.set(key, group);
}
const kept = [...groups].map(([key, g]) => ({ key, ...g })).filter((g) => g.count / ROWS >= min && g.size > 0).sort((a, b) => b.size - a.size);
console.log(`${pagePath}: ${(kept.reduce((s, g) => s + g.size, 0) / ROWS).toFixed(0)} B a row in ${kept.length} kinds of object, DOM included`);
for (const g of kept) console.log(`${(g.size / ROWS).toFixed(0).padStart(5)} B/row ${(g.count / ROWS).toFixed(2).padStart(6)}/row  ${g.key}`);
