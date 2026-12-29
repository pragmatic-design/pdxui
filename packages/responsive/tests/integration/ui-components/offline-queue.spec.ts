// The offline queue, measured against a real network drop.
//
// `offline.test.ts` has five tests and they all run past a getter the test itself writes:
//
//     Object.defineProperty(navigator, 'onLine', { configurable: true, get: () => value });
//
// so no request in them ever fails. The middleware is exercised against a property, not against a
// network — the same shape as a test that measures rects it wrote itself. And offline is the worse case, because everything hard about it is on the
// other side of that stub: a fetch that rejects, a queue that has to survive a reload, a replay
// whose order matters.
//
// Here `context.setOffline(true)` takes the network away at the transport layer, and the page talks
// to a real endpoint on the scenarios dev server (`offline-endpoint.ts`). "The mutation was
// replayed" is then a fact about the SERVER, which this spec asks through Playwright's `request`
// fixture — a Node-side context, still online while the browser context is not.
//
// The unit tests stay: they are fast and they cover the branches. They are just not the only thing
// standing behind the claim.
import { test, expect, type Page, type APIRequestContext } from './contracts/fixture';
import { openPage } from './contracts/measure';

const HOST = 'http://localhost:5220';

interface Received {
    seq: number;
    method: string;
    path: string;
    body: unknown;
}

interface Outcome {
    ok: boolean;
    data?: unknown;
    error?: string;
    offline?: boolean;
}

interface Queued { method: string; url: string; size: number }
interface Replayed { method: string; url: string; ok: boolean; error: string | null }
interface Persisted { method: string; url: string; body: unknown }

declare global {
    interface Window {
        __offline: {
            run: string;
            dispose(): void;
            preference(): string;
            savePreference(value: string): void;
            network(): boolean;
            resumeDownload(): Promise<{ checkpoint: number; text: string }>;
            cancelDownload(): Promise<{ reason: string; status: string; loaded: number; total: number; percent: number }>;
            live: null | {
                snapshot(): { value: number; ticketReads: number; otherReads: number; updates: number; closed: boolean };
                dispose(): void;
            };
            post(path: string, body?: unknown): Promise<Outcome>;
            put(path: string, body?: unknown): Promise<Outcome>;
            get(path: string): Promise<Outcome>;
            del(path: string): Promise<Outcome>;
            onLine(): boolean;
            connectivity(): string[];
            queued(): Queued[];
            replayed(): Replayed[];
            errors(): { path: string; method: string; name: string }[];
            persisted(): Promise<Persisted[] | null>;
            databases(): Promise<(string | undefined)[]>;
        };
    }
}

/** A namespace on the endpoint, per test: certify is fullyParallel against one shared dev server. */
function newRun(name: string): string {
    return `${name}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function harnessUrl(run: string, opts: { persist?: boolean; retry?: boolean } = {}): string {
    const q = new URLSearchParams({ run });
    if (opts.persist) q.set('persist', '1');
    if (opts.retry === false) q.set('retry', '0');
    return `/offline-queue.html?${q.toString()}`;
}

async function received(request: APIRequestContext, run: string): Promise<Received[]> {
    const response = await request.get(`${HOST}/__offline/log/${run}`);
    expect(response.ok(), 'the endpoint did not answer the log').toBeTruthy();
    return (await response.json()).received as Received[];
}

/** What arrived, as `METHOD path body.n` — the shape every ordering expectation below is written in. */
function trace(entries: Received[]): string[] {
    return entries.map((e) => `${e.method} ${e.path} ${JSON.stringify(e.body)}`);
}

/** Go offline and wait until the page agrees, rather than sleeping and hoping. */
async function goOffline(page: Page): Promise<void> {
    await page.context().setOffline(true);
    await page.waitForFunction(() => navigator.onLine === false, undefined, { timeout: 5_000 });
}

async function goOnline(page: Page): Promise<void> {
    await page.context().setOffline(false);
    await page.waitForFunction(() => navigator.onLine === true, undefined, { timeout: 5_000 });
}

test.describe('offlineMiddleware, against a real network drop', () => {
    test('resumes at the last confirmed byte after interruption', async ({ page }) => {
        await openPage(page, harnessUrl(newRun('range')));
        const requested: string[] = [];
        await page.route('**/__offline/ranges', async route => {
            const headers = route.request().headers();
            expect(headers['if-range']).toBe('"report-1"');
            const span = headers.range.slice(6);
            const [start, end] = span.split('-').map(Number);
            requested.push(span);
            await route.fulfill({ status: 206, headers: { ETag: '"report-1"', 'Content-Range': 'bytes ' + span + '/8' },
                body: 'abcdefgh'.slice(start, end + 1) });
        });
        expect(await page.evaluate(() => window.__offline.resumeDownload())).toEqual({ checkpoint: 3, text: 'abcdefgh' });
        expect(requested).toEqual(['0-2', '3-5', '3-5', '6-7']);
    });

    test('a cancelled large download reports partial progress and a terminal outcome', async ({ page }) => {
        await openPage(page, harnessUrl(newRun('download')));
        const result = await page.evaluate(() => window.__offline.cancelDownload());
        expect(result).toMatchObject({ reason: 'AbortError', status: 'error', total: 32 * 1024 * 1024 });
        expect(result.loaded).toBeGreaterThan(0);
        expect(result.percent).toBeGreaterThan(0);
        expect(result.percent).toBeLessThan(100);
    });

    test('disposal during replay preserves the pending ticket for the next session', async ({ page, request }) => {
        const run = newRun('interrupted');
        const url = harnessUrl(run, { persist: true });
        await openPage(page, url);
        await goOffline(page);
        for (const n of [1, 2]) {
            const queued = await page.evaluate(id => window.__offline.post('/tickets', { n: id }), n);
            expect(queued.offline).toBe(true);
        }
        // Stop the first fetch before it reaches the server. Wait for the lock to
        // change hands so a transaction from the old session cannot race the reload.
        await page.route('**/__offline/api/' + run + '/tickets', async route => {
            await page.evaluate(() => window.__offline.dispose());
            await route.abort();
        }, { times: 1 });
        const cancelled = page.waitForEvent('requestfailed', r => r.url().endsWith('/' + run + '/tickets'));
        await goOnline(page);
        await cancelled;
        await page.evaluate(() => navigator.locks.request('pdx-offline:pdx-offline', () => undefined));
        expect(await page.evaluate(() => window.__offline.replayed())).toEqual([]);
        expect(trace(await received(request, run))).toEqual([]);
        await openPage(page, url);
        expect((await page.evaluate(() => window.__offline.get('/list'))).ok).toBe(true);
        expect(trace(await received(request, run))).toEqual([
            'POST /tickets {"n":1}', 'POST /tickets {"n":2}', 'GET /list null',
        ]);
        expect(await page.evaluate(() => window.__offline.persisted())).toEqual([]);
    });

    test('a replay conflict is reported once and does not strand later edits', async ({ page, request }) => {
        const run = newRun('conflict');
        await openPage(page, harnessUrl(run, { persist: true }));
        await goOffline(page);
        for (const path of ['/conflict', '/other']) await page.evaluate(p => window.__offline.post(p), path);
        await goOnline(page);
        await expect.poll(() => page.evaluate(() => window.__offline.replayed().map(r => r.ok))).toEqual([false, true]);
        expect((await received(request, run)).map(r => r.path)).toEqual(['/conflict', '/other']);
        expect(await page.evaluate(() => window.__offline.persisted())).toEqual([]);
    });

    test('a resumed feed drops stale revisions and refreshes only the affected query', async ({ page }) => {
        const run = newRun('live');
        const resumes: string[] = [];
        await page.route('**/__offline/events/' + run, async route => {
            resumes.push((await route.request().allHeaders())['last-event-id'] ?? '');
            const ids = resumes.length === 1 ? [2] : [2, 1, 3];
            await route.fulfill({ contentType: 'text/event-stream',
                body: 'retry: 150\n' + ids.map(n => 'id: ' + n + '\ndata: update\n\n').join('') });
        });
        await openPage(page, harnessUrl(run) + '&feed');
        const state = () => page.evaluate(() => window.__offline.live!.snapshot());
        await expect.poll(state).toMatchObject({ value: 3, ticketReads: 3, updates: 2, otherReads: 1 });
        expect(resumes.slice(0, 2)).toEqual(['', '2']);
        await page.evaluate(() => window.__offline.live!.dispose());
        expect((await state()).closed).toBe(true);
    });

    test('two tabs drain each persisted write once, in commit order', async ({ page, context, request }) => {
        const run = newRun('two-tabs');
        const other = await context.newPage();
        for (const tab of [page, other]) await openPage(tab, harnessUrl(run, { persist: true }));
        await goOffline(page);
        for (const [i, tab] of [page, other, page].entries()) {
            await expect.poll(() => tab.evaluate(() => window.__offline.network())).toBe(false);
            expect((await tab.evaluate(n => window.__offline.post('/edit', { n }), i)).offline).toBe(true);
        }
        await goOnline(page);
        for (const tab of [page, other]) {
            await expect.poll(() => tab.evaluate(() => window.__offline.network())).toBe(true);
            await tab.evaluate(() => navigator.locks.request('pdx-offline:pdx-offline', () => true));
        }
        await expect.poll(() => page.evaluate(() => window.__offline.persisted())).toEqual([]);
        expect(trace(await received(request, run))).toEqual([
            'POST /edit {"n":0}', 'POST /edit {"n":1}', 'POST /edit {"n":2}',
        ]);
        await other.close();
    });

    test('an unreachable service does not make the browser offline or enqueue a write', async ({ page }) => {
        await openPage(page, harnessUrl(newRun('unavailable'), { retry: false }));
        await page.route('**/__offline/api/**', route => route.abort('connectionrefused'));
        expect((await page.evaluate(() => window.__offline.post('/save'))).ok).toBe(false);
        expect(await page.evaluate(() => window.__offline.network())).toBe(true);
        expect(await page.evaluate(() => window.__offline.queued())).toEqual([]);
    });

    test('clearing preferences in another tab resets the signal without resurrecting the key', async ({ page, context }) => {
        const run = newRun('prefs');
        const other = await context.newPage();
        for (const tab of [page, other]) await openPage(tab, harnessUrl(run));
        await other.evaluate(() => window.__offline.savePreference('dark'));
        await expect.poll(() => page.evaluate(() => window.__offline.preference())).toBe('dark');
        await other.evaluate(key => localStorage.removeItem(key), run);
        await expect.poll(() => page.evaluate(() => window.__offline.preference())).toBe('system');
        expect(await page.evaluate(key => localStorage.getItem(key), run)).toBeNull();
        await other.close();
    });

    test('quota exceeded keeps edits usable in memory', async ({ page }) => {
        const run = newRun('quota');
        await page.addInitScript(key => {
            const set = Storage.prototype.setItem;
            Storage.prototype.setItem = function (k, v) {
                if (k === key) throw new DOMException('Full', 'QuotaExceededError');
                set.call(this, k, v);
            };
        }, run);
        await openPage(page, harnessUrl(run));
        await page.evaluate(() => window.__offline.savePreference('light'));
        expect(await page.evaluate(() => window.__offline.preference())).toBe('light');
        expect(await page.evaluate(key => localStorage.getItem(key), run)).toBeNull();
    });

    test('the harness is actually offline — the control for everything below', async ({ page, request }) => {
        const run = newRun('control');
        await openPage(page, harnessUrl(run));

        // Online: it works. Without this half, "the request failed" proves nothing about offline.
        const before = await page.evaluate(() => window.__offline.post('/before', { n: 0 }));
        expect(before.ok, 'the endpoint is not reachable while online').toBe(true);
        expect(trace(await received(request, run))).toEqual(['POST /before {"n":0}']);

        await goOffline(page);
        expect(await page.evaluate(() => window.__offline.onLine())).toBe(false);
        expect(await page.evaluate(() => window.__offline.connectivity())).toEqual(['offline']);

        // And the drop is at the transport, not just a flag: a GET is passed straight through by
        // the middleware, so its failure is the network's, not the queue's.
        const during = await page.evaluate(() => window.__offline.get('/probe'));
        expect(during.ok, 'a GET succeeded while the context was offline').toBe(false);
        expect(trace(await received(request, run)), 'the endpoint was reached while offline')
            .toEqual(['POST /before {"n":0}']);
    });

    test('a mutation issued offline is queued, not lost, and the caller gets an OfflineError', async ({ page, request }) => {
        const run = newRun('queued');
        await openPage(page, harnessUrl(run));
        await goOffline(page);

        const outcome = await page.evaluate(() => window.__offline.post('/tickets', { title: 'no signal' }));
        expect(outcome.ok).toBe(false);
        expect(outcome.error, 'the caller cannot tell this apart from a server error').toBe('OfflineError');
        expect(outcome.offline, 'the error is not an OfflineError instance').toBe(true);

        expect(await page.evaluate(() => window.__offline.queued())).toHaveLength(1);
        expect(trace(await received(request, run)), 'it reached the server after all').toEqual([]);
    });

    test('reconnecting replays it, and the endpoint receives it', async ({ page, request }) => {
        const run = newRun('replay');
        await openPage(page, harnessUrl(run));
        await goOffline(page);
        await page.evaluate(() => window.__offline.post('/tickets', { title: 'queued' }));
        expect(trace(await received(request, run))).toEqual([]);

        await goOnline(page);
        await expect.poll(async () => trace(await received(request, run)), { timeout: 10_000 })
            .toEqual(['POST /tickets {"title":"queued"}']);

        // The server records the request before its response reaches the page, and `onReplay` runs on
        // that response: read at once, `replayed()` can still be empty (it was, once in CI). Waited for.
        await expect.poll(() => page.evaluate(() => window.__offline.replayed().length), { timeout: 5_000 })
            .toBe(1);
        const replayed = await page.evaluate(() => window.__offline.replayed());
        expect(replayed[0].ok, 'onReplay reported a failure for a request the server accepted').toBe(true);
    });

    test('three mutations queued offline arrive in the order they were made', async ({ page, request }) => {
        const run = newRun('order');
        await openPage(page, harnessUrl(run));
        await goOffline(page);
        for (const n of [1, 2, 3]) {
            await page.evaluate((i) => window.__offline.post('/tickets', { n: i }), n);
        }
        expect(await page.evaluate(() => window.__offline.queued())).toHaveLength(3);

        await goOnline(page);
        // FIFO is the guarantee the docs make and nothing checked: two writes to the same record in
        // the wrong order is the difference between the right value and the wrong one.
        await expect.poll(async () => trace(await received(request, run)), { timeout: 10_000 })
            .toEqual(['POST /tickets {"n":1}', 'POST /tickets {"n":2}', 'POST /tickets {"n":3}']);
    });

    test('a mutation made DURING the replay waits for it instead of overtaking it', async ({ page, request }) => {
        // The edge of the FIFO guarantee. The device reconnects, the queue starts draining, and the
        // user saves something else — a middleware that consults `navigator.onLine` and nothing else
        // sends that write straight out, and it can reach the server before writes that were made
        // minutes earlier.
        //
        // "During the drain" is made deterministic rather than raced for: the FIRST replayed write
        // is held for 1.5 s in the browser's network layer, and nothing else is delayed. So the
        // drain is provably stuck on entry 1 — the handler says so — while the fourth is issued,
        // and that fourth has no delay of its own. Unless it waits for the drain, it arrives FIRST,
        // ahead of the three writes it was made after.
        const run = newRun('midflight');
        await openPage(page, harnessUrl(run));
        await goOffline(page);
        for (const n of [1, 2, 3]) {
            await page.evaluate((i) => window.__offline.post('/tickets', { n: i }), n);
        }
        expect(await page.evaluate(() => window.__offline.queued()),
            'the three writes were not queued, so there is no drain to overtake').toHaveLength(3);

        let firstHeld = 0;
        await page.route('**/__offline/api/**', async (route) => {
            if ((route.request().postData() ?? '').includes('"n":1')) {
                firstHeld++;
                await new Promise((r) => setTimeout(r, 1_500));
            }
            await route.continue();
        });
        await goOnline(page);

        // The drain is in flight and held on its first entry: two more are still queued behind it.
        await expect.poll(() => firstHeld, { timeout: 10_000 }).toBe(1);
        expect(trace(await received(request, run)), 'the first write reached the server already')
            .toEqual([]);

        const fourth = page.evaluate(() => window.__offline.post('/tickets', { n: 4 }));

        // All four arrive, in the order they were made.
        await expect.poll(async () => trace(await received(request, run)), { timeout: 15_000 })
            .toEqual([
                'POST /tickets {"n":1}', 'POST /tickets {"n":2}',
                'POST /tickets {"n":3}', 'POST /tickets {"n":4}',
            ]);

        // And the CALLER still gets its own result, at the call site — not an OfflineError, and not
        // an `onReplay` callback. That is the whole reason this option was chosen over queueing it.
        const outcome = await fourth;
        expect(outcome.ok, 'the mutation that waited did not report its own success').toBe(true);
        expect(await page.evaluate(() => window.__offline.replayed()),
            'the fourth write was replayed as if it had been queued').toHaveLength(3);
    });

    test('a mutation is queued once, not once per retry attempt', async ({ page, request }) => {
        // retryMiddleware is ON by default and sits OUTSIDE the caller's middleware, so every retry
        // re-enters the offline middleware. PUT is idempotent, so it is retried — and unless the
        // middleware guards against it, ONE offline PUT is queued FOUR times (sizes 1..4) and the
        // server receives the same write four times on reconnect. Duplicate writes, from a queue whose whole purpose
        // is to get the write there exactly once.
        const run = newRun('retry');
        await openPage(page, harnessUrl(run));
        await goOffline(page);

        const started = Date.now();
        const outcome = await page.evaluate(() => window.__offline.put('/tickets/7', { title: 'edited' }));
        const elapsed = Date.now() - started;

        expect(outcome.error).toBe('OfflineError');
        expect(await page.evaluate(() => window.__offline.queued()), 'the PUT was queued more than once')
            .toHaveLength(1);
        // It also failed FAST: there is nothing to back off from when the device is offline, and the
        // three default retries cost ~1.8s of waiting before the caller heard anything.
        expect(elapsed, 'the caller waited through the retry backoff').toBeLessThan(1_000);

        await goOnline(page);
        await expect.poll(async () => trace(await received(request, run)), { timeout: 10_000 })
            .toEqual(['PUT /tickets/7 {"title":"edited"}']);
    });

    test('a GET while offline is not queued: it fails now, because stale data later is worse', async ({ page, request }) => {
        const run = newRun('get');
        await openPage(page, harnessUrl(run));
        await goOffline(page);

        const outcome = await page.evaluate(() => window.__offline.get('/tickets'));
        expect(outcome.ok).toBe(false);
        expect(outcome.offline, 'a GET was treated as something to replay later').toBe(false);
        expect(await page.evaluate(() => window.__offline.queued())).toEqual([]);

        await goOnline(page);
        // Nothing to replay, so nothing arrives — a read must not turn up later against a page that
        // has moved on.
        await page.waitForTimeout(1_000);
        expect(trace(await received(request, run))).toEqual([]);
    });

    test('the default queue is memory only: a reload loses it, and nothing says otherwise on disk', async ({ page }) => {
        const run = newRun('memory');
        await openPage(page, harnessUrl(run));
        await goOffline(page);
        await page.evaluate(() => window.__offline.post('/tickets', { n: 1 }));

        // `persist` defaults to false. This is the measurement behind the sentence in the docs: with
        // the default, a queued mutation lives in one JavaScript object and a reload is the end of it.
        expect(await page.evaluate(() => window.__offline.databases()), 'something was written to IndexedDB')
            .not.toContain('pdx-offline');
    });

    test('with persist, the queue survives a reload AND is replayed', async ({ page, request }) => {
        // A reload, done the way a user does it: the page that queued the
        // mutations is gone before the network comes back, so nothing it held in memory can replay.
        //
        // `about:blank` rather than page.close(): measured, a closed page's frame outlives the close
        // long enough to handle the `online` event and drain HALF the queue, which quietly turns
        // this into a test of the page that was supposed to be gone. Navigating away needs no
        // network and tears the JS context down at a point this spec controls.
        const run = newRun('reload');
        const url = harnessUrl(run, { persist: true });
        await openPage(page, url);
        await goOffline(page);
        await page.evaluate(() => window.__offline.post('/tickets', { n: 1 }));
        await page.evaluate(() => window.__offline.post('/tickets', { n: 2 }));

        await expect.poll(async () => (await page.evaluate(() => window.__offline.persisted()))?.length ?? 0,
            { timeout: 5_000 }).toBe(2);

        await page.goto('about:blank');
        await goOnline(page);
        // The harness is gone and the network is back: nothing should have been sent by anyone.
        await page.waitForTimeout(500);
        expect(trace(await received(request, run)), 'a page that no longer exists sent something').toEqual([]);

        await openPage(page, url);
        // The restored queue rides out on the app's first use of its client, because a middleware
        // has no handler until a request gives it one — there is no moment before that at which it
        // could send anything. So this is the guarantee, stated as what an app does: load, then
        // read something.
        expect(trace(await received(request, run)), 'something was sent before the client was used')
            .toEqual([]);
        const first = await page.evaluate(() => window.__offline.get('/list'));
        expect(first.ok, 'the app could not read after the reload').toBe(true);

        // And the backlog goes FIRST. The two mutations are older than this read; a reload is not a
        // licence to reorder them.
        await expect.poll(async () => trace(await received(request, run)), { timeout: 10_000 })
            .toEqual(['POST /tickets {"n":1}', 'POST /tickets {"n":2}', 'GET /list null']);
        expect(await page.evaluate(() => window.__offline.persisted()), 'the queue was replayed but not cleared')
            .toEqual([]);
    });
});
