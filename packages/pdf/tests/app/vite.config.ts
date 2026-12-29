import { defineConfig } from 'vite';
import { fileURLToPath } from 'node:url';
// A relative import, as the showcase's config does: through the package name the compiler would be
// externalised, and Node ESM fails on its extensionless internal imports.
import { pdx } from '../../../compiler/src/index';

const pkg = (path: string) => fileURLToPath(new URL(`../../${path}`, import.meta.url));

// The same page twice: under the dev server it imports the package's SOURCE, and built, the `dist/`
// an app installed from npm receives — where the worker has to survive the app's bundler. Named per
// mode rather than left to export conditions, because this app sits inside the package it imports;
// so pdx()'s own workspace aliases, which always name the source, are off.
//
// pdx() is here for what it configures for every app: what the dev server pre-bundles for pdf.js.
export default defineConfig(({ command }) => ({
    root: fileURLToPath(new URL('.', import.meta.url)),
    plugins: [pdx({ autoAlias: false, devtools: false })],
    resolve: {
        alias: {
            '@pdxui/pdf/export': pkg(command === 'serve' ? 'src/export.ts' : 'dist/export.js'),
            '@pdxui/pdf/pdfjs': pkg(command === 'serve' ? 'src/pdfjs.ts' : 'dist/pdfjs.js'),
        },
    },
    build: {
        outDir: pkg('tests/app/dist'),
        emptyOutDir: true,
    },
    server: { strictPort: true },
    preview: { strictPort: true },
}));
