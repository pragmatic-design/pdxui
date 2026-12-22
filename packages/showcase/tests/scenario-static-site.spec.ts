/**
 * The static server the generated-site scenarios read from (#1647).
 *
 * Playwright's `request` reaches it through one shared agent that keeps connections alive and reuses
 * them. A server that closes an idle connection on its own — Node's default, five seconds — races a
 * client that picks that connection up again at the same moment, and the request is reset
 * (`read ECONNRESET` in CI, twice, on a GET after minutes of cold loads). The server must leave an idle
 * connection open until it is closed itself.
 */
import { test, expect } from './fixture';
import { connect, type Socket } from 'node:net';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { once } from 'node:events';
import { closeScenarioServer, serveSite } from './static-site';

/** Node's default `keepAliveTimeout`, and a margin past it. */
const NODE_IDLE_CLOSE = 5_000;
const IDLE = NODE_IDLE_CLOSE + 1_000;

/** One GET on `socket`, kept alive; resolves with the status line, rejects when the socket goes. */
function get(socket: Socket, host: string): Promise<string> {
    return new Promise((resolve, reject) => {
        let reply = '';
        const onData = (chunk: Buffer) => {
            reply += chunk.toString('latin1');
            if (reply.includes('\r\n\r\n')) { cleanup(); resolve(reply.split('\r\n')[0]); }
        };
        const onGone = (e?: Error) => { cleanup(); reject(e ?? new Error('the server closed the connection')); };
        const cleanup = () => { socket.off('data', onData); socket.off('end', onGone); socket.off('close', onGone); socket.off('error', onGone); };
        socket.on('data', onData).on('end', onGone).on('close', onGone).on('error', onGone);
        socket.write(`GET / HTTP/1.1\r\nHost: ${host}\r\nConnection: keep-alive\r\n\r\n`);
    });
}

test('a connection left idle past Node\'s five seconds is still served', async () => {
    test.setTimeout(30_000);
    const dir = mkdtempSync(join(tmpdir(), 'pdx-static-site-'));
    writeFileSync(join(dir, 'index.html'), '<!doctype html><p>page</p>');
    const site = await serveSite(dir);
    const { hostname, port } = new URL(site.url);
    const socket = connect(Number(port), hostname);
    try {
        await new Promise<void>((r) => socket.once('connect', () => r()));
        expect(await get(socket, `${hostname}:${port}`)).toBe('HTTP/1.1 200 OK');
        await new Promise((r) => setTimeout(r, IDLE));
        expect(socket.destroyed || socket.readableEnded, 'the server closed the idle connection').toBe(false);
        expect(await get(socket, `${hostname}:${port}`)).toBe('HTTP/1.1 200 OK');
    } finally {
        socket.destroy();
        await closeScenarioServer(site.server);
    }
});

test('scenario teardown also closes a browser connection with an incomplete request', async () => {
    const { server, url } = await serveSite(tmpdir());
    const { hostname, port } = new URL(url);
    const accepted = once(server, 'connection');
    const socket = connect(Number(port), hostname);
    const [peer] = await accepted as [Socket];
    socket.write('GET / HTTP/1.1\r\n');
    await once(peer, 'data');
    const closing = closeScenarioServer(server);
    try {
        expect(peer.destroyed).toBe(true);
    } finally {
        socket.destroy();
        await closing;
    }
});
