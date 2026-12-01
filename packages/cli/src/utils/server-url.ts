// The address a started Vite dev server answers on.
//
// The requested port is not it: when that port is taken, Vite moves to the next free one, and a
// URL built from the arguments points at whatever holds the requested port.

import type { AddressInfo } from 'net';
import type { ViteDevServer } from 'vite';

/** The first local URL of a server after `listen()`, the port it actually took included. */
export function listeningUrl(server: ViteDevServer, host: string): string {
    const local = server.resolvedUrls?.local[0];
    if (local) return local;
    const port = (server.httpServer?.address() as AddressInfo | null)?.port;
    if (port === undefined) throw new Error('The dev server is not listening.');
    return `http://${host}:${port}/`;
}
