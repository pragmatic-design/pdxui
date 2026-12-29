import type { FilterOptionItem, FilterOptionsLoader } from '@pdxui/core';

/** A filter owns its debounce and in-flight request. Invalidate immediately on input,
 * even when a transport ignores abort and resolves before the next request starts. */
export function filterSearch(
    target: HTMLElement,
    load: FilterOptionsLoader,
    publish: (items: FilterOptionItem[], more: boolean, offset: number) => void,
    paging?: { failed: () => void; onLoadError?: (error: unknown) => void },
) {
    let timer: ReturnType<typeof setTimeout> | undefined;
    let active: AbortController | undefined;
    function cancel() {
        clearTimeout(timer);
        active?.abort();
    }
    function search(query: string, debounce = false, offset = 0) {
        cancel();
        active = new AbortController();
        const { signal } = active;
        async function run() {
            let more = false;
            let items: FilterOptionItem[];
            try {
                items = await load(query, {
                    signal, offset,
                    more: paging ? () => { more = true; } : undefined,
                });
            } catch (error) {
                if (signal.aborted) return;
                paging?.failed();
                if (paging?.onLoadError) paging.onLoadError(error);
                else target.dispatchEvent(new CustomEvent('pdx-load-error', { bubbles: true, composed: true, detail: { error } }));
                return;
            }
            if (!signal.aborted) publish(items, more && items.length > 0, offset);
        }
        if (debounce) timer = setTimeout(run, 200);
        else void run();
    }
    return { search, cancel };
}
