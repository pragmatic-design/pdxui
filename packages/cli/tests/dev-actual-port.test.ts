// `pdx dev` prints the address the server actually listens on.
//
// When the requested port was taken, Vite moved to the next free one and the CLI still printed the
// requested port: "running at http://localhost:5391" while the app was on 5392, and the printed
// link opened whatever held 5391.

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { mkdirSync, writeFileSync } from 'fs';
import type { Server, AddressInfo } from 'net';
import { join } from 'path';
import type { ViteDevServer } from 'vite';
import devCmd from '../src/commands/dev';
import { logger } from '../src/utils/logger';
import { removeTree, REMOVE_TREE_HOOK_TIMEOUT } from './remove-tree';
import { occupyBeforeFree } from './occupy-port';

// Inside packages/cli, so the project resolves @pdxui/compiler the way an installed one does.
const tmpRoot = (name: string): string =>
    join(__dirname, `.tmp-${name}-${Date.now()}-${Math.floor(Math.random() * 1e6)}`);

describe('pdx dev', () => {
    let root: string;
    let blocker: Server | undefined;
    let server: ViteDevServer | undefined;

    beforeEach(() => {
        root = tmpRoot('dev-port');
        mkdirSync(root, { recursive: true });
        writeFileSync(join(root, 'index.html'), '<!DOCTYPE html><html><body></body></html>\n');
        // Pass a real project to the command without making it the OS working
        // directory inherited by child processes. Windows can hold that
        // directory past server.close() while the optimizer shuts down.
        vi.spyOn(process, 'cwd').mockReturnValue(root);
    });

    afterEach(async () => {
        await server?.close();
        await new Promise<void>((resolve) => (blocker ? blocker.close(() => resolve()) : resolve()));
        server = undefined;
        blocker = undefined;
        vi.restoreAllMocks();
        removeTree(root);
    }, REMOVE_TREE_HOOK_TIMEOUT);

    it('prints the port Vite took when the requested one is in use', async () => {
        // Held the way another dev server would, with a free port after it: a reserved one would make
        // Vite fail instead of moving (#1729).
        blocker = await occupyBeforeFree('localhost');
        const taken = (blocker.address() as AddressInfo).port;
        const success = vi.spyOn(logger, 'success').mockImplementation(() => undefined);

        server = await (devCmd as any).run({ args: { port: String(taken), host: 'localhost', open: false } });

        expect(server!.config.root).toBe(root.replaceAll('\\', '/'));
        const actual = (server!.httpServer!.address() as AddressInfo).port;
        expect(actual, 'Vite should have moved off the occupied port').not.toBe(taken);
        const printed = success.mock.calls.map((call) => String(call[0])).join('\n');
        expect(printed).toContain(`http://localhost:${actual}/`);
        expect(printed).not.toContain(`:${taken}`);
    }, 60_000);
});
