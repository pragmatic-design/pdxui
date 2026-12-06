// The port dev-actual-port.test.ts occupies has a free one after it (#1729).
//
// The test asks `pdx dev` for a taken port and expects Vite on the next. On Windows the next can be in
// a range the system reserves (`netsh int ipv4 show excludedportrange`), where listening fails with
// EACCES — which Vite does not step past — and the test failed with nothing wrong in `pdx dev`.

import { describe, it, expect, afterEach } from 'vitest';
import type { Server, AddressInfo } from 'net';
import { occupyBeforeFree } from './occupy-port';

const portOf = (s: Server) => (s.address() as AddressInfo).port;

describe('occupyBeforeFree', () => {
    let held: Server | undefined;
    afterEach(async () => {
        await new Promise<void>((resolve) => (held ? held.close(() => resolve()) : resolve()));
        held = undefined;
    });

    it('holds a port whose next one can be bound, skipping the ones whose next cannot', async () => {
        const asked: number[] = [];
        // A predicate that refuses the first two candidates, as a reserved range would.
        const bindable = async (port: number) => { asked.push(port); return asked.length > 2; };
        held = await occupyBeforeFree('localhost', bindable);
        expect(asked).toHaveLength(3);
        expect(asked[2]).toBe(portOf(held) + 1);
        expect(held.listening).toBe(true);
    });

    it('lets go of the ports it refused', async () => {
        const refused: number[] = [];
        let calls = 0;
        held = await occupyBeforeFree('localhost', async (next) => {
            calls++;
            if (calls < 3) { refused.push(next - 1); return false; }
            return true;
        });
        // A refused port is free again: it can be listened on.
        const { createServer } = await import('net');
        for (const port of refused) {
            const probe = createServer();
            await new Promise<void>((resolve, reject) => { probe.once('error', reject); probe.listen(port, 'localhost', () => resolve()); });
            await new Promise<void>((resolve) => probe.close(() => resolve()));
        }
    });

    it('gives up after its attempts, naming the host', async () => {
        await expect(occupyBeforeFree('localhost', async () => false, 3)).rejects.toThrow(/localhost.*3/);
    });

    it('with the real probe, the next port is free', async () => {
        held = await occupyBeforeFree('localhost');
        const { createServer } = await import('net');
        const probe = createServer();
        await new Promise<void>((resolve, reject) => { probe.once('error', reject); probe.listen(portOf(held!) + 1, 'localhost', () => resolve()); });
        await new Promise<void>((resolve) => probe.close(() => resolve()));
    });
});
