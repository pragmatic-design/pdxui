// A port held the way another dev server would hold it, with a free one after it (#1729): a test that
// expects Vite to move to the next port measures `pdx dev`, not the system's port reservations.

import { createServer, type Server, type AddressInfo } from 'net';

/** Whether `port` on `host` can be listened on now: listened on, then let go. Any error is a no. */
export function canListen(host: string, port: number): Promise<boolean> {
    return new Promise((resolve) => {
        const probe = createServer();
        probe.once('error', () => resolve(false));
        probe.listen(port, host, () => probe.close(() => resolve(true)));
    });
}

/** Listen on a port the system picks, on `host`. */
function listenAnywhere(host: string): Promise<Server> {
    return new Promise((resolve, reject) => {
        const server = createServer();
        server.once('error', reject);
        server.listen(0, host, () => resolve(server));
    });
}

/**
 * Hold a port on `host` whose next port `bindable` says can be bound. On Windows the next one can be
 * inside a range the system reserves, where listening fails with EACCES and Vite does not step past
 * it; such a port is let go and another is taken, up to `attempts` times.
 */
export async function occupyBeforeFree(
    host: string,
    bindable: (next: number) => Promise<boolean> = (next) => canListen(host, next),
    attempts = 20,
): Promise<Server> {
    for (let i = 0; i < attempts; i++) {
        const held = await listenAnywhere(host);
        if (await bindable((held.address() as AddressInfo).port + 1)) return held;
        await new Promise<void>((resolve) => held.close(() => resolve()));
    }
    throw new Error(`no port on ${host} with a free one after it, in ${attempts} attempts`);
}
