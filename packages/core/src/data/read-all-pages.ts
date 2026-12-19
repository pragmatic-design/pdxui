// Every row of a request for `all: true`, read as pages from a backend that has no "all" (#1957).

import type { DataRequest, DataResponse } from './transport';

/** The page size `readAllPages` reads with when the transport names none. */
export const ALL_PAGE_SIZE = 1000;

/**
 * Every row `request` selects, read from `readPage` one page at a time: the way a transport answers
 * `all: true` when its backend can only page. A backend that takes `pageSize=0` as a page of no rows
 * (a Pragmatic `[Query]` endpoint is `Take(0)`) would answer the request itself with nothing.
 *
 * It reads pages of `pageSize` rows from page 1, with the request's sort, filter and params, and
 * stops at the total the first page gives, at an empty page, or, when the backend says no total,
 * at a page shorter than the size. The request `readPage` gets carries no `all`.
 *
 * ```ts
 * read: (request) => request.all ? readAllPages(readOnePage, request) : readOnePage(request)
 * ```
 */
export async function readAllPages<T>(
    readPage: (request: DataRequest) => Promise<DataResponse<T>>,
    request: DataRequest,
    pageSize: number = ALL_PAGE_SIZE,
): Promise<DataResponse<T>> {
    const { all: _all, group: _group, ...rest } = request;
    const size = pageSize > 0 ? Math.floor(pageSize) : ALL_PAGE_SIZE;
    const rows: T[] = [];
    let total = -1;
    for (let page = 1; ; page++) {
        const res = await readPage({ ...rest, page, pageSize: size });
        if (page === 1) total = res.total;
        for (const row of res.data) rows.push(row);
        if (res.data.length === 0) break;
        if (total >= 0 ? rows.length >= total : res.data.length < size) break;
    }
    return { data: rows, total: total >= 0 ? total : rows.length };
}
