/**
 * The showcase as `pdx dev` serves it.
 *
 * Every other spec in this package runs against the BUILD, deliberately and for the reasons
 * `playwright.config.ts` sets out. The cost of that is a blind spot: the reference application
 * could answer **404 on every route** in dev — including `/` — and no suite that never opens the
 * dev server would see it.
 *
 * So this config exists to keep one foot in the other mode, and it is deliberately small: what the
 * dev server has to do is serve the app's routes at all. Everything about the production output is
 * measured next door.
 */
import { cpus } from 'node:os';
import { defineConfig } from '@playwright/test';
import { suiteTimeout } from '../../../scripts/lib/suite-timeout.mjs';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';
import { sessionFile } from './session';

const PORT = 5312;
const packageDir = resolve(dirname(fileURLToPath(import.meta.url)), '..');

export default defineConfig({
    testDir: '.',
    // `permissions-edit.spec.ts` edits the mock server's roles: here, on a server of its
    // own, so a revoked grant cannot race the build's specs that read it.
    // `density.spec.ts` here too: the old density workaround blamed the dev server (#157).
    // `devtools-v2.spec.ts` here because `__PDX_DEVTOOLS__` exists in development only (#271).
    // `lifecycle.spec.ts` here because its fixture is a page of its own, which the dev server
    // serves beside the app and the build leaves out (#143).
    // `form-model.spec.ts` (#135), `host-labels.spec.ts` (#987) and `try-slot.spec.ts` (#1365) for the
    // same reason: their fixtures are pages of their own.
    testMatch: ['dev-server.spec.ts', 'permissions-edit.spec.ts', 'density.spec.ts', 'theme-behaviours.spec.ts', 'devtools-v2.spec.ts', 'lifecycle.spec.ts', 'scoped-styles.spec.ts', 'form-model.spec.ts', 'host-labels.spec.ts', 'try-slot.spec.ts', 'if-slot.spec.ts', 'old-workarounds.spec.ts'],
    fullyParallel: true,
    // Derived, not a literal, for the reason `playwright-worker-budget.test.ts` states: a number
    // that is a quarter of a 32-core machine is four times an 8-core laptop's budget. Five tests
    // against one dev server do not need much of it.
    workers: process.env.CI ? 1 : Math.max(1, Math.floor(cpus().length / 8)),
    reporter: [['list'], ['../../../scripts/lib/keep-failed-runs.mjs']],
    // A run that stops moving fails instead of holding the pre-push (#1040): this suite once sat 31
    // minutes after its last test. Slowest run measured: 46 s, on CI, 2026-11-12 (33 s locally).
    globalTimeout: suiteTimeout(46),
    timeout: 30_000,
    // Signed in, as the build's suite is: the dev server's routes are behind the login too.
    globalSetup: './session.ts',
    // A failure keeps its trace, as the build's config does: a red in the pre-push gate that passes
    // alone is read from it, not guessed at (#587).
    use: { baseURL: `http://localhost:${PORT}`, trace: 'retain-on-failure', locale: 'en-US', storageState: sessionFile(PORT) },
    webServer: {
        // The dev server, with nothing built: no `vite build`, no preview. `--force` so a stale
        // dependency cache cannot answer for a plugin that has changed.
        command: `npx vite --port ${PORT} --strictPort --force --logLevel warn`,
        cwd: packageDir,
        url: `http://localhost:${PORT}/`,
        reuseExistingServer: false,
        timeout: 120_000,
    },
});
