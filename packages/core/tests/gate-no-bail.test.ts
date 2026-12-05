// A failed pre-push leaves no pool behind (#1181).
//
// pnpm stops at the first failing package (ERR_PNPM_RECURSIVE_RUN_FIRST_FAIL) and exits, while the
// suites of the packages it had already started run on: on 2026-11-17 a `vitest run` of packages/ui
// with 17 workers was still alive after two failed pushes, loading the machine for the next one
// (#991). Killing that tree afterwards does not work on Windows: the processes between pnpm and the
// suite die with pnpm, and nothing links the survivor to the run any more (measured). So the gate's
// runs pass `--no-bail`: pnpm waits for every package before it exits, reports every red at once,
// and leaves nothing running.
//
// The fixture is a two-package workspace: one package fails once the other has started; the other
// writes its PID and runs until the test releases it. The control shows the orphan; `--no-bail`
// shows none. Each step waits for a file, not for a time (#1724): a held process start cannot change
// the outcome.

import { describe, it, expect, afterEach } from 'vitest';
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, existsSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { spawn, spawnSync } from 'node:child_process';
import { pnpmArgs, selection } from '../../../scripts/test-affected.mjs';
import { waitUntil } from './wait-until';

const REPO = join(__dirname, '..', '..', '..');

// Writes its PID, then runs until the test writes `release` beside it, and writes `done` then: whether
// `done` is there when pnpm exits says whether pnpm waited for it. Polled every 50 ms; it gives up
// after 600 checks (about 30 s), so a broken run cannot hang — a count, not a clock, as
// suite-hygiene.test.ts asks. It leaves its folder (chdir) so the folder can be removed.
const LONGER = "const fs = require('fs'), path = require('path'); const here = process.cwd();"
    + " fs.writeFileSync('pid', String(process.pid)); process.chdir(require('os').tmpdir());"
    + " let checks = 0; const poll = setInterval(() => {"
    + " if (fs.existsSync(path.join(here, 'release'))) { clearInterval(poll); fs.writeFileSync(path.join(here, 'done'), ''); }"
    + " else if (++checks > 600) clearInterval(poll); }, 50);\n";
// Fails once the other package has written its PID — so the failure always comes while that one is
// running — and says so with `failed` beside it first. The same cap.
const FAILS = "const fs = require('fs'), path = require('path'); const other = path.join(process.cwd(), '..', 'a', 'pid');"
    + " let checks = 0; const poll = setInterval(() => {"
    + " if (fs.existsSync(other) || ++checks > 600) { clearInterval(poll); fs.writeFileSync('failed', ''); process.exit(1); } }, 50);\n";

function workspace(): string {
    const root = mkdtempSync(join(tmpdir(), 'pdx-bail-'));
    writeFileSync(join(root, 'package.json'), JSON.stringify({ name: 'bail-root', private: true }));
    writeFileSync(join(root, 'pnpm-workspace.yaml'), 'packages:\n  - a\n  - b\n');
    for (const [dir, script] of [['a', LONGER], ['b', FAILS]] as const) {
        mkdirSync(join(root, dir));
        writeFileSync(join(root, dir, 'run.js'), script);
        writeFileSync(join(root, dir, 'package.json'), JSON.stringify({ name: `bail-${dir}`, private: true, scripts: { test: 'node run.js' } }));
    }
    return root;
}

/** Whether a process with this PID is alive. */
function alive(pid: number): boolean {
    try {
        process.kill(pid, 0);
        return true;
    } catch (e) {
        if ((e as NodeJS.ErrnoException).code === 'ESRCH') return false;
        throw e;
    }
}

const roots: string[] = [];
const started: number[] = [];

afterEach(() => {
    // Released first, so a package still polling ends by itself.
    for (const root of roots) if (existsSync(join(root, 'a'))) writeFileSync(join(root, 'a', 'release'), '');
    for (const pid of started.splice(0)) if (alive(pid)) process.kill(pid);
    for (const root of roots.splice(0)) rmSync(root, { recursive: true, force: true });
});

/** The longer package's PID, once its file is there. */
function longerPid(root: string): number {
    const file = join(root, 'a', 'pid');
    expect(existsSync(file), 'the longer package never started').toBe(true);
    const pid = Number(readFileSync(file, 'utf8'));
    started.push(pid);
    return pid;
}

const RUN = ['-r', '--workspace-concurrency=2', 'run', 'test'];
const shell = process.platform === 'win32';

describe('a failed recursive run leaves no process behind', () => {
    // pnpm bails on every platform. What it leaves differs: on Linux it ends the packages it started
    // (they are in its process group), on Windows they run on as orphans — the defect, measured there.
    // The longer package is not released while pnpm runs: it cannot be done when pnpm exits, however
    // slowly anything starts.
    it('control: without --no-bail, pnpm exits before the other package is done', () => {
        const root = workspace();
        roots.push(root);
        const { status } = spawnSync('pnpm', RUN, { cwd: root, stdio: 'ignore', shell });
        const finished = existsSync(join(root, 'a', 'done'));
        const longer = longerPid(root);
        expect(status).not.toBe(0);
        expect(finished, 'pnpm waited for the other package: the fixture does not bail').toBe(false);
        if (process.platform === 'win32') expect(alive(longer), 'the fixture does not reproduce the orphan').toBe(true);
    }, 60_000);

    // pnpm runs on while the test watches: once the failing package has failed, pnpm must still be
    // running — it waits for the other one — and it exits only after the test releases that one.
    // The 2 s after the failure is the window a bailing pnpm has to show it exits: a slow machine
    // makes it miss a bail, never makes a waiting pnpm fail.
    it('with --no-bail, pnpm waits for every package, and still fails', async () => {
        const root = workspace();
        roots.push(root);
        const child = spawn('pnpm', ['-r', '--workspace-concurrency=2', '--no-bail', 'run', 'test'], { cwd: root, stdio: 'ignore', shell });
        const exited = new Promise<number | null>(resolve => child.on('exit', code => resolve(code)));
        // pnpm and two packages start first: 6000 checks, some 30 s, inside the test's 60 s.
        await waitUntil(() => existsSync(join(root, 'b', 'failed')), 'the failing package\'s failure', 6000);
        const early = await Promise.race([exited.then(() => true), new Promise<boolean>(r => setTimeout(() => r(false), 2000))]); // SLEEP-OK: pnpm must NOT exit while the other package runs
        expect(early, 'pnpm exited while the other package was running: it bailed').toBe(false);
        writeFileSync(join(root, 'a', 'release'), '');
        const status = await exited;
        expect(status).not.toBe(0);
        expect(existsSync(join(root, 'a', 'done')), 'pnpm did not wait for the other package').toBe(true);
        expect(alive(longerPid(root)), 'a package outlived the failed run').toBe(false);
    }, 60_000);
});

describe('the fixture decides from events, not from a clock (#1724)', () => {
    // It decided from a margin: the failing package exited at 3 s and the other finished at 8 s, so a
    // process start held for 5 s made pnpm look as if it had waited. Each package now waits for a
    // file instead; only the polling interval and a hang cap are numbers.
    it('no package waits a fixed delay', () => {
        for (const script of [LONGER, FAILS]) {
            expect(script, 'a fixed setTimeout decides the outcome').not.toMatch(/setTimeout\([^,]+,\s*\d+\)/);
        }
    });
});

describe('the gate\'s runs pass --no-bail', () => {
    it('test:affected, for a selection and for everything', () => {
        expect(pnpmArgs(selection(['packages/ui/src/a.ts']))).toContain('--no-bail');
        expect(pnpmArgs({ all: true, reason: 'x', folders: [] })).toContain('--no-bail');
    });

    it('the root test:unit and test:browser, which `pnpm test` (PDX_TEST_ALL=1) runs', () => {
        const scripts = (JSON.parse(readFileSync(join(REPO, 'package.json'), 'utf8')) as { scripts: Record<string, string> }).scripts;
        expect(scripts['test:unit']).toContain('--no-bail');
        expect(scripts['test:browser']).toContain('--no-bail');
    });
});
