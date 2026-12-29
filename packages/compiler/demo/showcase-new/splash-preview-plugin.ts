// Give each preview a fresh document and the same start-up gate as a real page.
// The module is an independent Vite entry so the gallery never boots a second splash.
import { fileURLToPath } from 'node:url';
import { normalizePath, type Plugin } from 'vite';
import { injectSplash } from '../../src/splash';

const file = 'splash-preview.html';
const entry = normalizePath(fileURLToPath(new URL('./splash-preview.ts', import.meta.url)));

function sample(src: string) {
    return injectSplash(`<!doctype html>
<html lang="en"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Tea &amp; Coffee</title>
<style>
    :root { color-scheme: light dark; font: 1rem/1.5 system-ui, sans-serif; }
    body { margin: 0; min-height: 100dvh; display: grid; place-items: center; text-align: center; }
    main { padding: .75rem; }
    h1 { margin: 0; font-size: 1.25rem; }
    p { margin: .25rem 0; }
    button { font: inherit; padding: .5rem 1rem; cursor: pointer; }
</style>
<script type="module" src="${src}"></script>
</head><body>
<main hidden><h1></h1><p></p><button hidden>Retry</button></main>
</body></html>`);
}

export function splashPreviewPlugin(): Plugin {
    let chunk: string | undefined;
    let clientBuild = false;
    return {
        name: 'pdx-splash-preview',
        configResolved(config) {
            clientBuild = config.command === 'build' && !config.build.ssr;
        },
        configureServer(server) {
            server.middlewares.use('/' + file, (_req, res) => {
                res.setHeader('Content-Type', 'text/html; charset=utf-8');
                res.end(sample('/@fs/' + entry));
            });
        },
        buildStart() {
            if (clientBuild) {
                chunk = this.emitFile({ type: 'chunk', id: entry });
            }
        },
        generateBundle() {
            if (chunk) this.emitFile({ type: 'asset', fileName: file, source: sample('/' + this.getFileName(chunk)) });
        },
    };
}
