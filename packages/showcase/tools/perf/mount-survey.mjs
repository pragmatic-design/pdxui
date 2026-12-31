// Every component of the library mounted N at a time on the component-mount scenario, ranked by the
// synchronous cost of one instance.   node packages/showcase/tools/perf/mount-survey.mjs <built scenario dir> [n] [samples]
// One fresh page a tag, 3 warm-up calls, then the median of the samples. `drawn` is the time until the
// subtree stopped changing (the scenario's __drawnMs), for what a component draws after its connect.
import { serve, launch, openScenario, median } from './lib.mjs';
import { manifestTags } from './memory.mjs';

const [dir, nArg, samplesArg] = process.argv.slice(2);
const N = Number(nArg ?? 100);
const SAMPLES = Number(samplesArg ?? 7);

const server = await serve(dir);
const browser = await launch();
const rows = [];
const failed = [];
for (const tag of manifestTags()) {
    const page = await openScenario(browser, server.url);
    try {
        const run = () => page.evaluate(async ([t, n]) => {
            const sync = await window.__mount(t, n);
            return [sync, window.__drawnMs];
        }, [tag, N]);
        for (let i = 0; i < 3; i++) await run();
        const sync = [], drawn = [];
        for (let i = 0; i < SAMPLES; i++) { const [s, d] = await run(); sync.push(s); drawn.push(d); }
        rows.push({ tag, sync: median(sync) / N, drawn: median(drawn) / N });
    } catch (error) {
        failed.push(`${tag}: ${String(error).split('\n')[0]}`);
    } finally {
        await page.close();
    }
}
await browser.close();
server.close();

rows.sort((a, b) => b.sync - a.sync);
const total = rows.reduce((s, r) => s + r.sync, 0);
console.log(`${rows.length} tags, ${N} instances a call, median of ${SAMPLES}: ms an instance`);
console.log(`median tag ${median(rows.map((r) => r.sync)).toFixed(3)} ms, sum of all ${total.toFixed(1)} ms`);
for (const r of rows) console.log(`${r.sync.toFixed(3).padStart(8)} sync ${r.drawn.toFixed(3).padStart(8)} drawn  ${r.tag}`);
if (failed.length) console.log('\nnot measured:\n' + failed.join('\n'));
