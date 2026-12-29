// Shared by viewport and useAdaptive. Only a reader of the size pays for resize.
import { computed, signal, unowned } from '../reactivity/signal';
import type { ReadonlySignal } from '../utils/types';

type Size = { width: ReadonlySignal<number>; height: ReadonlySignal<number> };
let size: Size | undefined;

export function viewportSize(): Size {
    if (size) return size;
    const browser = typeof window !== 'undefined';
    const width = signal(browser ? window.innerWidth : 1024);
    const height = signal(browser ? window.innerHeight : 768);
    if (browser) {
        window.addEventListener('resize', () => {
            width.set(window.innerWidth);
            height.set(window.innerHeight);
        }, { passive: true });
    }
    size = unowned(() => ({ width: computed(() => width()), height: computed(() => height()) }));
    return size;
}
