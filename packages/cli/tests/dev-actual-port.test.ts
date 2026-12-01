// `pdx dev` prints the address the server actually listens on.
//
// When the requested port was taken, Vite moved to the next free one and the CLI still printed the
// requested port: "running at http://localhost:5391" while the app was on 5392, and the printed
// link opened whatever held 5391.

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { mkdirSync, writeFileSync } from 'fs';
import { createServer, type Server, type AddressInfo } from 'net';
import { join } from 'path';
import type { ViteDevServer } from 'vite';
import devCmd from '../src/commands/dev';
import { logger } from '../src/utils/logger';
import { removeTree } from './remove-tree';

// Inside packages/cli, so the project resolves @pdxui/compiler the way an installed one does.
const tmpRoot = (name: string): string =>
    join(__dirname, `.tmp-${name}-${Date.now()}-${Math.floor(Math.random() * 1e6)}`);

/** Holds a port on `host`, the way another dev server would. */
const occupy = (host: string): Promise<Server> =>
    new Promise((resolve, reject) => {
        const blocker = createServer();
        blocker.once('error', reject);
        blocker.listen(0, host, () => resolve(blocker));
    });

describe('pdx dev', () => {
    let root: string;
    let prevCwd: string;
    let blocker: Server | undefined;
    let server: ViteDevServer | undefined;

    beforeEach(() => {
        root = tmpRoot('dev-port');
        mkdirSync(root, { recursive: true });
        writeFileSync(join(root, 'index.html'), '<!DOCTYPE html><html><body></body></html>\n');
        prevCwd = process.cwd();
        process.chdir(root);
    });

    afterEach(async () => {
        await server?.close();
        await new Promise<void>((resolve) => (blocker ? blocker.close(() => resolve()) : resolve()));
        server = undefined;
        blocker = undefined;
        process.chdir(prevCwd);
        vi.restoreAllMocks();
        removeTree(root);
    });

    it('prints the port Vite took when the requested one is in use', async () => {
        blocker = await occupy('localhost');
        const taken = (blocker.address() as AddressInfo).port;
        const success = vi.spyOn(logger, 'success').mockImplementation(() => undefined);

        server = await (devCmd as any).run({ args: { port: String(taken), host: 'localhost', open: false } });

        const actual = (server!.httpServer!.address() as AddressInfo).port;
        expect(actual, 'Vite should have moved off the occupied port').not.toBe(taken);
        const printed = success.mock.calls.map((call) => String(call[0])).join('\n');
        expect(printed).toContain(`http://localhost:${actual}/`);
        expect(printed).not.toContain(`:${taken}`);
    }, 60_000);
});
