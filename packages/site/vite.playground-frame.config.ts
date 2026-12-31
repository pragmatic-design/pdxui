import { defineConfig } from 'vite';
import { playgroundExamples } from './src/lib/playground-examples-plugin';
// Relative, as in vite.config.ts and for the same reason.
import { pdx } from '../compiler/src/index';
import { componentManifestsPlugin } from './src/lib/component-manifests-plugin';

// The playground's preview frame, built on its own after the site (`npm run build`).
//
// Its own build, not a second input of the site's: Rollup places a module by the entries that reach
// it, and the site's pages reach core's index. In one build the frame's `import * as core` would keep
// every export of core in a chunk the pages share with the frame and load first. Built apart, the
// frame has its own copy of core, the compiler and the components, and the pages none of it.
//
// It writes into the site's dist/ beside the site: dist/playground-frame/index.html, its chunks in
// dist/assets/ with the site's, hashed, so the two never collide.
export default defineConfig({
    // `preloadRoutes: []`: the frame shows no route, and the site's first screen is not its own.
    plugins: [componentManifestsPlugin(), playgroundExamples(), pdx({ devtools: false, preloadRoutes: [] })],
    publicDir: false,
    build: {
        outDir: 'dist',
        emptyOutDir: false,
        target: 'es2022',
        sourcemap: false,
        rollupOptions: { input: 'playground-frame/index.html' },
    },
});
