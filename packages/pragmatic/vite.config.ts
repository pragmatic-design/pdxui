// The test configuration only: the package is built by `tsc` alone, a few plain modules over core.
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
