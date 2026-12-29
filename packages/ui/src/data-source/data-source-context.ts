// The context token a <pdx-data-source> provides its DataSource under (#495): the nearest one above a
// list, a pagination, an infinite scroll, a select or an autocomplete is the one they read. In a
// module of its own so the consumers import the token without registering <pdx-data-source>.

import { context, signal, type DataSource, type Signal } from '@pdxui/core';

/** The DataSource of the nearest `<pdx-data-source>` above. Inject it with `inject(DataSourceContext, el, null)`. */
export const DataSourceContext = context<DataSource<Record<string, unknown>>>('data-source');

type Source = DataSource<Record<string, unknown>>;

// The slot belongs to the provider, even when its children connect before it does.
// The public token still carries the actual DataSource, including for non-PDX readers.
const slots = new WeakMap<Element, Signal<Source | null>>();

export function sourceSlot(provider: Element): Signal<Source | null> {
    let slot = slots.get(provider);
    if (!slot) {
        slot = signal<Source | null>(null);
        slots.set(provider, slot);
    }
    return slot;
}

// Read the reactive slots up to the nearest configured source. An empty inner
// provider can take over later. Leave actual resolution (including overrides)
// to inject. Called only when no explicit source was supplied.
export function trackSource(host: HTMLElement): HTMLElement {
    let node: Element | null = host;
    while (node) {
        const provider: Element | null = node.closest?.('pdx-data-source');
        if (provider) {
            if (sourceSlot(provider)()) break;
            node = provider.parentElement;
            if (node) continue;
        }
        const root: Node | undefined = (provider ?? node)?.getRootNode?.();
        node = root && 'host' in root ? (root as ShadowRoot).host : null;
    }
    return host;
}
