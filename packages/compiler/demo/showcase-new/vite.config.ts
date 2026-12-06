import { defineConfig } from 'vite';
import { pdx } from '../../src/index';
import { demoSourcePlugin } from './demo-source.mjs';

export default defineConfig({
    // Each demo section's Source, generated from its file before pdx() compiles it (#1604).
    // components: the blocks `pdx add` copies (#1683), so the gallery's <app-*> tags resolve to their
    // files as an app's copies under src/ would.
    plugins: [demoSourcePlugin(), pdx({ devtools: false, components: ['../../../blocks'] })],
    server: { port: 5210 },
});
