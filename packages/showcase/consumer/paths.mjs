// Where the consumer apps are prepared and served, shared by `prepare.mjs` and the Playwright config.
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

/** This folder: the apps' sources. */
export const here = dirname(fileURLToPath(import.meta.url));
/** The repository. */
export const repo = resolve(here, '..', '..', '..');

/** The folder the apps are installed in: outside the workspace, so nothing resolves through it. */
export function consumerRoot() {
    return join(tmpdir(), 'pdx-consumer');
}

/** Each app, and the port its dev server takes. */
export const APPS = [
    { name: 'pdx-app', port: 5291 },
    { name: 'react-app', port: 5292 },
];

/** Each app served from its production build (`vite preview` of its `dist/`), and its port. */
export const BUILT_APPS = [
    { name: 'routed-app', port: 5293 },
];
