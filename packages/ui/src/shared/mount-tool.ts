/** Discard a pending import when the owning element disconnects or changes documents. */
export function mountTool<T>(load: Promise<T>, attach: (module: T) => () => void, fail: (error: unknown) => void) {
    let disposed = false;
    let cleanup: (() => void) | undefined;
    load.then(module => {
        if (disposed) return;
        cleanup = attach(module);
        if (disposed) cleanup();
    }).catch(error => { if (!disposed) fail(error); });
    return () => { disposed = true; cleanup?.(); };
}
