/** A late chunk must never steal focus after another gesture, including
 * Escape or Tab. The opened surface takes over dismissal once it loads. */
export async function showWhenReady<T>(
    anchor: HTMLElement, signal: AbortSignal, chunk: Promise<T>, show: (module: T) => void | Promise<void>,
) {
    const waiting = new AbortController();
    const dismiss = () => waiting.abort();
    const options = { capture: true, signal: waiting.signal };
    document.addEventListener('pointerdown', dismiss, options);
    document.addEventListener('keydown', e => {
        if (e.key === 'Escape' || e.key === 'Tab') dismiss();
    }, options);
    signal.addEventListener('abort', dismiss);
    try {
        const module = await chunk;
        if (signal.aborted || waiting.signal.aborted || !anchor.isConnected) return;
        dismiss();
        await show(module);
    } catch (error) {
        if (!signal.aborted && anchor.isConnected) anchor.dispatchEvent(new CustomEvent('pdx-load-error', {
            detail: { error }, bubbles: true, composed: true,
        }));
    } finally {
        dismiss();
        signal.removeEventListener('abort', dismiss);
    }
}
