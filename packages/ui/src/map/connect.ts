import type { MapContext, MapLayer, MapProvider } from './places';

/** Give each activation its own mount point. Late SDKs cannot populate a replacement view. */
export function connectMap(
    surface: HTMLElement, provider: MapProvider, select: MapContext['select'],
    ready: (view: MapLayer | null) => void, fail: MapContext['fail'],
) {
    const controller = new AbortController();
    const { signal } = controller;
    const target = surface.ownerDocument.createElement('div');
    target.dataset.part = 'viewport';
    surface.append(target);
    let view: MapLayer | undefined;
    const context: MapContext = {
        signal,
        select(id) { if (!signal.aborted) select(id); },
        fail(error) { if (!signal.aborted) fail(error); },
    };
    async function start() {
        let layer: MapLayer;
        if (typeof provider === 'object' && 'connect' in provider) {
            layer = await provider.connect(target, context);
        } else {
            const { attachTiles } = await import('./tiles');
            if (signal.aborted) return;
            layer = attachTiles(target, provider, context);
        }
        if (signal.aborted) layer.dispose();
        else {
            view = layer;
            ready(layer);
        }
    }
    void start().catch(context.fail);
    return () => {
        controller.abort();
        ready(null);
        target.remove();
        view?.dispose();
    };
}
