import { effect, onDispose } from '../reactivity/signal';
import type { Dispose } from '../utils/types';

/** Follow a reactive element ref for the lifetime of its owner, including conditional mounts. */
export function observeContainer(
    read: () => HTMLElement | null,
    update: (width: number, height: number) => void,
    initial: (element: HTMLElement) => { width: number; height: number },
    retry: 'frame' | 'timer',
): Dispose {
    let current: HTMLElement | null = null;
    let disposed = false;
    let frame: number | undefined;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const observer = new ResizeObserver(entries => {
        for (const { target, contentRect } of entries) {
            if (target === current) update(contentRect.width, contentRect.height);
        }
    });

    function stopWaiting() {
        if (frame !== undefined) cancelAnimationFrame(frame);
        if (timer !== undefined) clearTimeout(timer);
        frame = timer = undefined;
    }

    function connect() {
        const next = read();
        if (next === current || disposed) return;
        stopWaiting();
        if (current) observer.unobserve(current);
        current = next;
        if (!next) return update(0, 0);
        observer.observe(next);
        const size = initial(next);
        update(size.width, size.height);
    }

    const stop = effect(connect);
    // Plain getters may first resolve after setup. Keep the bounded fallback for
    // them. Reactive refs continue to work after this initial window expires.
    if (!current) {
        if (retry === 'frame') frame = requestAnimationFrame(connect);
        else {
            let remaining = 40;
            const check = () => {
                connect();
                if (!disposed && !current && --remaining) timer = setTimeout(check, 50);
            };
            timer = setTimeout(check, 50);
        }
    }

    function dispose() {
        if (disposed) return;
        disposed = true;
        stop();
        stopWaiting();
        observer.disconnect();
        current = null;
    }
    onDispose(dispose);
    return dispose;
}
