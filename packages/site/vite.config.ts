import { defineConfig } from 'vite';
import { playgroundExamples } from './src/lib/playground-examples-plugin';
// A relative import (not through the package): esbuild bundles this config, and it resolves the
// compiler's extensionless internal imports. Importing '@pdxui/compiler' would externalise it
// and Node ESM would fail on './plugin'. The same pattern as the showcase.
import { pdx } from '../compiler/src/index';
import { markdownPlugin } from './src/lib/markdown/vite-markdown';
import { componentManifestsPlugin } from './src/lib/component-manifests-plugin';
import { splashPreviewPlugin } from '../compiler/demo/showcase-new/splash-preview-plugin';
import { demoSourcePlugin } from '../compiler/demo/showcase-new/demo-source.mjs';

// The PDX showcase site — all-PDX. The pdx() plugin auto-discovers the @pdxui/* packages
// (@pdxui/design's CSS included) and auto-imports the <pdx-*> components used in the
// templates. Static output in dist/ (deployment is handled elsewhere).
export default defineConfig({
    // demoSourcePlugin(): each ported demo section's Source, generated from its file before pdx() (#1604).
    // components: the blocks `pdx add` copies (#1683), so the blocks gallery's <app-*> tags resolve to
    // their files as an app's copies under src/ would.
    plugins: [markdownPlugin(), componentManifestsPlugin(), demoSourcePlugin(), playgroundExamples(), splashPreviewPlugin(), pdx({ devtools: false, hydrate: true, components: ['../blocks'] })],
    server: {
        port: 5300,
        // A retained Playwright run can contain thousands of files. They are
        // never site inputs and watching each one stalls cold starts on Windows.
        watch: { ignored: ['**/test-results-kept/**', '**/test-results/**'] },
    },
    build: {
        outDir: 'dist',
        target: 'es2022',
        sourcemap: false,
    },
});
