import { fileURLToPath } from 'node:url';
import { componentManifestsPlugin } from '../../../site/src/lib/component-manifests-plugin';
import { defineConfig } from 'vite';
import { pdx } from '../../src/index';
import { iconChunks } from '../../src/icon-chunks';
import { componentItems, designItems, type NavItem } from './nav-items';
import { splashPreviewPlugin } from './splash-preview-plugin';
import { demoSourcePlugin } from './demo-source.mjs';

// The menu uses runtime names. Keep each section's frequently co-visible
// icons together in display order, without importing them into the shell.
// Icons in closed groups must not split packs used together at first paint.
function menuIcons(items: NavItem[], includeClosed = false): string[] {
    return items.flatMap(item => [
        ...(item.icon ? [item.icon] : []),
        ...(item.expanded || includeClosed ? menuIcons(item.children ?? [], includeClosed) : []),
    ]);
}

export default defineConfig({
    build: {
        rollupOptions: {
            output: { manualChunks: iconChunks([menuIcons(componentItems), menuIcons(designItems), menuIcons(componentItems, true)]) },
        },
    },
    // Each demo section's Source, generated from its file before pdx() compiles it (#1604).
    // components: the blocks `pdx add` copies (#1683), so the gallery's <app-*> tags resolve to their
    // files as an app's copies under src/ would.
    // This demo has no package.json. Read the same component packages as the site.
    plugins: [componentManifestsPlugin(fileURLToPath(new URL('../../../site/', import.meta.url))), demoSourcePlugin(), splashPreviewPlugin(), pdx({ devtools: false, components: ['./components', '../../../blocks', '../../../site/src/components'] })],
    server: { port: 5210 },
});
