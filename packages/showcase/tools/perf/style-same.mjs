// Do two builds of the component-mount scenario draw the same thing? The computed style of every
// element of one mounted instance of each tag, compared property by property.
//   node packages/showcase/tools/perf/style-same.mjs <dir A> <dir B> <tag> [tag …] | all
import { serve, launch, openScenario } from './lib.mjs';
import { manifestTags } from './memory.mjs';

const [dirA, dirB, ...named] = process.argv.slice(2);
// `all`: every tag of the library's manifest; then only the tags that differ are printed.
const everyTag = named[0] === 'all';
const tags = everyTag ? manifestTags() : named;
let compared = 0, differing = 0, values = 0;
const browser = await launch();

async function styles(dir, tag) {
    const server = await serve(dir);
    const page = await openScenario(browser, server.url);
    const out = await page.evaluate(async (t) => {
        const el = document.createElement(t);
        document.getElementById('host').appendChild(el);
        await new Promise((r) => requestAnimationFrame(() => setTimeout(r, 200)));
        const rows = [];
        for (const node of [el, ...el.querySelectorAll('*')]) {
            const row = {};
            for (const pseudo of [null, '::before', '::after']) {
                const cs = getComputedStyle(node, pseudo);
                for (const p of cs) row[(pseudo ?? '') + p] = cs.getPropertyValue(p);
            }
            const r = node.getBoundingClientRect();
            row.__rect = [r.width, r.height].map((v) => v.toFixed(2)).join('x');
            rows.push([node.tagName.toLowerCase() + (node.className ? '.' + String(node.className).replaceAll(' ', '.') : ''), row]);
        }
        return rows;
    }, tag);
    await page.close();
    server.close();
    return out;
}

for (const tag of tags) {
    const a = await styles(dirA, tag), b = await styles(dirB, tag);
    let diffs = 0, props = 0;
    const lines = [];
    if (a.length !== b.length) lines.push(`  element count differs: ${a.length} against ${b.length}`);
    for (let i = 0; i < Math.min(a.length, b.length); i++) {
        for (const key of new Set([...Object.keys(a[i][1]), ...Object.keys(b[i][1])])) {
            props++;
            if (a[i][1][key] !== b[i][1][key]) {
                diffs++;
                if (lines.length < 12) lines.push(`  ${a[i][0]} ${key}: ${a[i][1][key]} | ${b[i][1][key]}`);
            }
        }
    }
    compared++;
    values += props;
    if (diffs > 0 || lines.length > 0) differing++;
    if (everyTag && diffs === 0 && lines.length === 0) continue;
    console.log(`${tag}: ${a.length} elements, ${props} computed values compared, ${diffs} differ`);
    for (const l of lines) console.log(l);
}
console.log(`${compared} tags compared, ${values} computed values; ${differing} tags differ`);
await browser.close();
