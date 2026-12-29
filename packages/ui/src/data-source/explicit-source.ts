// Only pickers accept both a DataSource and a provider element. Keep their
// runtime check out of the token shared by array-backed lists.
import { isDataSource, type DataSource } from '@pdxui/core';

type Source = DataSource<Record<string, unknown>>;

// Undefined means no explicit binding. A source element may itself be empty.
export function explicitSource(source: unknown): Source | null | undefined {
    if (isDataSource(source)) return source;
    if (typeof HTMLElement !== 'undefined' && source instanceof HTMLElement &&
        'source' in source && typeof source.source === 'function') {
        const ds: unknown = source.source();
        return isDataSource(ds) ? ds : null;
    }
}
