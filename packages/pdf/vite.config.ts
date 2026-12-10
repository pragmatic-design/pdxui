// The test configuration only. The package is built by `tsc` alone, not by `vite build`: a library
// build rewrites `new Worker(new URL('./pdf-worker.js', import.meta.url))` into an absolute
// `/assets/…` path marked `@vite-ignore`, which the APP's bundler then neither finds nor builds.
// Emitted by tsc, the expression reaches the app as written, and the app's bundler makes the worker
// chunk from the pdf.js the app installed.
//
// `vitest/config`, not `vite`: this file carries a `test` block, which Vite's own `defineConfig`
// does not type.
import { defineConfig } from 'vitest/config';
import { unitTestWorkers } from '../../build/unit-test-workers';

export default defineConfig({
    test: {
        environment: 'happy-dom',
        include: ['tests/**/*.test.ts'],
        // Its share of the machine, not all of it.
        maxWorkers: unitTestWorkers(),
    },
});
