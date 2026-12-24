// What a failed showcase test was waiting through, when the answer was that nothing moved (#611).
//
// Twice in the full gate a test waited 5 s for a list that ran in 150 ms alone. The kept trace showed
// the whole page frozen for ~9 s right after an in-app navigation: no frame, no header, and the DOM
// snapshot itself 3 s late. It did not show WHY: a script that ran for 9 s, or a renderer the machine
// did not schedule. This records the three things that tell those apart, and attaches them to a
// failed test. PDX_STALL_SUMMARY=1 also attaches the longest durations on passing runs:
//
// - `page.heartbeat`: gaps over GAP_MS in a 100 ms interval inside the page. The page's main thread
//   ran nothing at all for that long.
// - `page.longTasks`: the browser's own long tasks (≥ 50 ms). A gap covered by a long task of the same
//   length was the page's script; a gap with none was not.
// - `page.longFrames`: the same long work as the Long Animation Frames API sees it, with the scripts
//   that ran: where each was entered (`invoker`, `sourceURL`, `sourceFunctionName`,
//   `sourceCharPosition`, into a built chunk whose hidden source map names the source), and how its
//   time went — forced style and layout, or `pauseDuration`, blocked on a synchronous call. A long
//   task names no script ("self"); this is what does.
// - `runner.heartbeat`: the same interval in the test's own process. A gap here as well means the
//   machine stalled every process, not the page.
//
// An empty record is an answer too: the page ran and nothing stalled, so it was waiting on something.
// The first failure it recorded was a route chunk refused by the preview server, with the page idle.
//
// Kept in sessionStorage, so a full navigation inside the test does not lose what came before it.
// Times are epoch milliseconds, the clock of the trace's wall time. The list reporter does not print
// the record: it is in the failed test's trace.zip, under `resources/`, named by the sha1 that the
// `stall-probe.json` attach step gives in `test.trace`.
import type { Page, TestInfo } from '@playwright/test';

const GAP_MS = 300;
const KEY = '__pdx_stall_probe';
const READ_TIMEOUT_MS = 5_000;

/** One script of a long animation frame: where it was entered, and how its time was spent. */
type FrameScript = {
    invoker: string; sourceURL: string; sourceFunctionName: string; sourceCharPosition: number;
    duration: number; forcedStyleAndLayoutDuration: number; pauseDuration: number;
};

type PageRecord = {
    heartbeat: { at: number; gap: number }[];
    longTasks: { at: number; duration: number; name: string }[];
    /** Frames over GAP_MS, with the scripts that ran in them (the Long Animation Frames API). */
    longFrames: { at: number; duration: number; blockingDuration: number; scripts: FrameScript[] }[];
};

export interface StallRecord {
    /** What the page recorded, or why it could not be read — a page still frozen does not answer. */
    page: PageRecord | { unreadable: string };
    runner: { heartbeat: { at: number; gap: number }[] };
}

export interface StallProbe {
    /** Stops recording in this process. */
    stop(): void;
    /** Reads the record; a passing test only reads it on request. */
    read(): Promise<StallRecord>;
}

/** Starts recording on `page`, before its first navigation, and in this process. */
export async function startStallProbe(page: Page): Promise<StallProbe> {
    await page.addInitScript(({ key, gapMs }) => {
        const read = (): PageRecord => JSON.parse(sessionStorage.getItem(key) ?? '{"heartbeat":[],"longTasks":[],"longFrames":[]}') as PageRecord;
        const write = (add: (r: PageRecord) => void): void => { const r = read(); add(r); sessionStorage.setItem(key, JSON.stringify(r)); };
        // Written at once, so an empty record reads «ran, and nothing stalled», never «did not run».
        write(() => undefined);
        let last = Date.now();
        setInterval(() => {
            const now = Date.now();
            if (now - last > gapMs) write((r) => r.heartbeat.push({ at: last, gap: now - last }));
            last = now;
        }, 100);
        new PerformanceObserver((list) => {
            for (const e of list.getEntries()) {
                write((r) => r.longTasks.push({ at: Math.round(performance.timeOrigin + e.startTime), duration: Math.round(e.duration), name: e.name }));
            }
        }).observe({ type: 'longtask', buffered: true });
        // The entry's fields are read by name: the DOM typings of this TypeScript do not have the type.
        type Loaf = PerformanceEntry & { blockingDuration: number; scripts: (FrameScript & PerformanceEntry)[] };
        new PerformanceObserver((list) => {
            for (const e of list.getEntries() as Loaf[]) {
                if (e.duration < gapMs) continue;
                write((r) => r.longFrames.push({
                    at: Math.round(performance.timeOrigin + e.startTime),
                    duration: Math.round(e.duration),
                    blockingDuration: Math.round(e.blockingDuration),
                    scripts: e.scripts.map((s) => ({
                        invoker: s.invoker, sourceURL: s.sourceURL, sourceFunctionName: s.sourceFunctionName,
                        sourceCharPosition: s.sourceCharPosition, duration: Math.round(s.duration),
                        forcedStyleAndLayoutDuration: Math.round(s.forcedStyleAndLayoutDuration), pauseDuration: Math.round(s.pauseDuration),
                    })),
                }));
            }
        }).observe({ type: 'long-animation-frame', buffered: true });
    }, { key: KEY, gapMs: GAP_MS });

    const runner: StallRecord['runner'] = { heartbeat: [] };
    let last = Date.now();
    const timer = setInterval(() => {
        const now = Date.now();
        if (now - last > GAP_MS) runner.heartbeat.push({ at: last, gap: now - last });
        last = now;
    }, 100);

    return {
        stop: () => clearInterval(timer),
        async read() {
            if (page.isClosed()) return { page: { unreadable: 'the page was closed' }, runner };
            const fromPage = page.evaluate((key) => sessionStorage.getItem(key), KEY)
                .then((raw): StallRecord['page'] => raw ? JSON.parse(raw) as PageRecord : { unreadable: 'no record: no document of this origin ran the init script' })
                .catch((e: unknown): StallRecord['page'] => ({ unreadable: `evaluate failed: ${String(e)}` }));
            const late = new Promise<StallRecord['page']>((resolve) => {
                setTimeout(() => resolve({ unreadable: `no answer in ${READ_TIMEOUT_MS} ms: the page was still frozen` }), READ_TIMEOUT_MS).unref();
            });
            return { page: await Promise.race([fromPage, late]), runner };
        },
    };
}

/** Passing runs can opt into timings only. Never copy page-provided strings to the summary. */
function summary({ page, runner }: StallRecord) {
    const longest = <T>(entries: T[], read: (entry: T) => number) =>
        entries.reduce((max, entry) => {
            const value = read(entry);
            return Number.isFinite(value) && value > max ? value : max;
        }, 0);
    const runnerGapMs = longest(runner.heartbeat, h => h.gap);
    if ('unreadable' in page) return { gapMs: GAP_MS, runnerGapMs, unreadable: true };
    return {
        gapMs: GAP_MS,
        runnerGapMs,
        pageGapMs: longest(page.heartbeat, h => h.gap),
        longestTaskMs: longest(page.longTasks, t => t.duration),
        longestFrameMs: longest(page.longFrames, f => f.duration),
        blockingMs: longest(page.longFrames, f => f.blockingDuration),
    };
}

/** Keep the full diagnostic on failure. By default a green test never reads the record. */
export async function attachStallRecord(testInfo: Pick<TestInfo, 'status' | 'expectedStatus' | 'attach'>, probe: StallProbe): Promise<void> {
    probe.stop();
    const passed = testInfo.status === testInfo.expectedStatus;
    if (passed && process.env.PDX_STALL_SUMMARY !== '1') return;
    const record = await probe.read();
    const body = passed ? summary(record) : { gapMs: GAP_MS, ...record };
    await testInfo.attach(passed ? 'stall-summary.json' : 'stall-probe.json', {
        body: JSON.stringify(body, null, 2), contentType: 'application/json',
    });
}
