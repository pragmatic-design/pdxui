// The routes the backend generates for a trait, an `[Autocomplete]` property and the translations,
// answered the way the generated handlers answer them, for the adapters' tests (#1882).
//
// - Attachments (`[HasAttachments]`, TraitEndpointModelBuilder.BuildAttachmentEndpoints), under
//   `{prefix}/{boundary}/{segment}/{id}/attachments`:
//   - `POST`, multipart, the file in `file` and an optional `description`; 201 with the new id;
//   - `GET`, a paged query: `page` (default 1) and `pageSize`, 20 when absent, below 1 or above 200
//     (AttachmentListQueryTemplate); the answer is the `PagedResult` of the attachment's DTO;
//   - `GET /{attachmentId}/content`, the file's bytes;
//   - `DELETE /{attachmentId}`, 204.
//   The DTO's members (TraitDtoShape.Attachment), camelCase on the wire: `id`, the parent's key,
//   `fileName`, `fileSize`, `contentType`, `description`, `hasThumbnail`, `uploadedBy`, `uploadedAt`.
// - Autocomplete (`[Autocomplete]`, AutocompleteTransform and AutocompleteEndpointTemplate), at
//   `/{entities}/autocomplete/{property}`: `search` and `limit` from the query string, the limit 10
//   when absent; the answer is a JSON array of `AutocompleteItem<TKey>(Id, Value)`, `{ id, value }`.
// - Translations (`MapPragmaticTranslations`, TranslationEndpoints.cs), at `/api/i18n/{culture}`:
//   `prefix` keeps the keys that start with it, case ignored; the answer is
//   `{ culture, translations }`, the keys flat and dotted.
//
// Unlike the backend, it refuses a query parameter the route does not read: the backend ignores one,
// which is the mistake these tests are here to catch.

export interface AttachmentDto {
    id: string;
    ticketId: number;
    fileName: string;
    fileSize: number;
    contentType: string;
    description: string | null;
    hasThumbnail: boolean;
    uploadedBy: string;
    uploadedAt: string;
}

export const ATTACHMENTS: AttachmentDto[] = [
    { id: 'a1', ticketId: 7, fileName: 'notes.pdf', fileSize: 1500, contentType: 'application/pdf', description: null, hasThumbnail: false, uploadedBy: 'ada', uploadedAt: '2026-12-01T09:30:00+00:00' },
    { id: 'a2', ticketId: 7, fileName: 'photo.png', fileSize: 320_000, contentType: 'image/png', description: 'the screen', hasThumbnail: true, uploadedBy: 'bob', uploadedAt: '2026-12-02T14:00:00+00:00' },
];

export const CUSTOMERS = [
    { id: 1, name: 'Ada Lovelace' },
    { id: 2, name: 'Alan Turing' },
    { id: 3, name: 'Grace Hopper' },
    { id: 4, name: 'Adele Goldberg' },
];

export const DICTIONARIES: Record<string, Record<string, string>> = {
    it: { 'orders.title': 'Ordini', 'orders.empty': 'Nessun ordine', 'users.title': 'Utenti' },
};

class BadRequest extends Error {}

function json(status: number, value: unknown): Response {
    return new Response(JSON.stringify(value), { status, headers: { 'content-type': 'application/json' } });
}

function only(qs: URLSearchParams, declared: string[]): void {
    for (const key of qs.keys()) if (!declared.includes(key)) throw new BadRequest(`the route reads no parameter "${key}"`);
}

/** A ticket's attachments under `base` (`/api/support/tickets/7/attachments`), held in `rows`. */
export function attachmentsRoute(base: string, rows: AttachmentDto[]) {
    let next = 1;
    return async (method: string, url: URL, body?: unknown): Promise<Response | null> => {
        if (!url.pathname.startsWith(base)) return null;
        const rest = url.pathname.slice(base.length);
        try {
            if (rest === '' && method === 'GET') {
                only(url.searchParams, ['page', 'pageSize', 'uploadedAtSort']);
                const page = Number(url.searchParams.get('page') ?? 1);
                const raw = Number(url.searchParams.get('pageSize') ?? 20);
                const pageSize = raw < 1 || raw > 200 ? 20 : raw;
                const items = rows.slice((page - 1) * pageSize, page * pageSize);
                return json(200, {
                    items, totalCount: rows.length, page, pageSize, totalPages: Math.ceil(rows.length / pageSize),
                    hasPreviousPage: page > 1, hasNextPage: page * pageSize < rows.length, skip: (page - 1) * pageSize, error: null,
                });
            }
            if (rest === '' && method === 'POST') {
                if (!(body instanceof FormData)) throw new BadRequest('the upload is multipart');
                const file = body.get('file');
                if (!(file instanceof Blob)) throw new BadRequest('no file in the field "file"');
                const id = `n${next++}`;
                rows.push({
                    id, ticketId: 7, fileName: (file as File).name, fileSize: file.size, contentType: file.type,
                    description: (body.get('description') as string | null) ?? null, hasThumbnail: false,
                    uploadedBy: 'me', uploadedAt: '2026-12-20T10:00:00+00:00',
                });
                return json(201, id);
            }
            const content = /^\/([^/]+)\/content$/.exec(rest);
            if (content && method === 'GET') {
                const row = rows.find((r) => r.id === content[1]);
                if (!row) return new Response(null, { status: 404 });
                return new Response(new Blob([`bytes of ${row.fileName}`], { type: row.contentType }), {
                    status: 200, headers: { 'content-type': row.contentType, 'content-disposition': `attachment; filename="${row.fileName}"` },
                });
            }
            const one = /^\/([^/]+)$/.exec(rest);
            if (one && method === 'DELETE') {
                const index = rows.findIndex((r) => r.id === one[1]);
                if (index < 0) return new Response(null, { status: 404 });
                rows.splice(index, 1);
                return new Response(null, { status: 204 });
            }
            return null;
        } catch (err) {
            if (err instanceof BadRequest) return json(400, { title: err.message, status: 400 });
            throw err;
        }
    };
}

/** `GET /customers/autocomplete/name?search=&limit=`, as the generated handler answers it. */
export function autocompleteRoute(url: URL): Response | null {
    if (url.pathname !== '/customers/autocomplete/name') return null;
    try {
        only(url.searchParams, ['search', 'limit']);
    } catch (err) {
        return json(400, { title: (err as Error).message, status: 400 });
    }
    const search = (url.searchParams.get('search') ?? '').toLowerCase();
    const limit = Number(url.searchParams.get('limit') ?? 10);
    const items = CUSTOMERS.filter((c) => c.name.toLowerCase().includes(search)).slice(0, limit);
    return json(200, items.map((c) => ({ id: c.id, value: c.name })));
}

/** `GET {routePrefix}/{culture}?prefix=`, as `MapPragmaticTranslations` answers it. */
export function translationsRoute(url: URL, routePrefix = '/api/i18n'): Response | null {
    if (!url.pathname.startsWith(`${routePrefix}/`)) return null;
    const culture = decodeURIComponent(url.pathname.slice(routePrefix.length + 1));
    try {
        only(url.searchParams, ['prefix']);
    } catch (err) {
        return json(400, { title: (err as Error).message, status: 400 });
    }
    const all = DICTIONARIES[culture];
    if (!all) return json(200, { culture, translations: {} });
    const prefix = (url.searchParams.get('prefix') ?? '').toLowerCase();
    const translations = Object.fromEntries(Object.entries(all).filter(([k]) => k.toLowerCase().startsWith(prefix)));
    return json(200, { culture, translations });
}
