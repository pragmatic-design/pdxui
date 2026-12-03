import { defineConfig } from 'vite';
import { pdx } from '../../src/index';
import { demoSourcePlugin } from './demo-source.mjs';

export default defineConfig({
    // Each demo section's Source, generated from its file before pdx() compiles it (#1604).
    plugins: [demoSourcePlugin(), pdx({ devtools: false })],
    server: { port: 5210 },
});
