// Adapters for the routes the backend generates on its own, whose shape the app does not choose: a
// trait's attachments, an `[Autocomplete]` property and the translations. Read in the backend's source:
//
// - Attachments (`[HasAttachments]`, TraitEndpointModelBuilder.BuildAttachmentEndpoints), under
//   `/api/{boundary}/{segment}/{id}/attachments`, the boundary lowered: `POST` multipart with the
//   file in `file` (and an optional `description`); `GET` the list, a paged query whose `pageSize` is
//   20 when absent, below 1 or above 200 (AttachmentListQueryTemplate); `GET /{attachmentId}/content`;
//   `DELETE /{attachmentId}`. The list's DTO (TraitDtoShape.Attachment) has `id`, `fileName`,
//   `fileSize`, `contentType`, `description`, `hasThumbnail`, `uploadedBy` and `uploadedAt`.
//   The `/api` is written into the route by the generator, and a host's `RoutePrefix` may be put in
//   front of it as well: that is inferred from the code, not tested against a host. So the adapter
//   adds no `/api` of its own: `baseUrl` is everything before `/{boundary}`.
// - Autocomplete (`[Autocomplete]`, AutocompleteTransform and AutocompleteEndpointTemplate), at
//   `/{entities}/autocomplete/{property}` (the entity's plural and the property, lowered) unless the
//   attribute's `Route` says otherwise, under the host's `RoutePrefix`. It reads `search` and `limit`
//   (10 when absent) and answers a JSON array of `AutocompleteItem<TKey>(Id, Value)`.
// - Translations (`MapPragmaticTranslations`, TranslationEndpoints.cs), at `{routePrefix}/{culture}`,
//   `/api/i18n` by default and not under the `RoutePrefix`: `prefix` keeps the keys that start with
//   it, case ignored; the answer is `{ culture, translations }` with flat, dotted keys.

import { computed, createDataSource, createOptionsSource, getDefaultClient, signal } from '@pdxui/core';
import type {
    CompositeFilter, DataSource, FilterDescriptor, HttpClient, OptionsSource, ReadonlySignal, SelectOption,
} from '@pdxui/core';

// ─── Attachments ───────────────────────────────────────────────────

/** A file as the attachments panel lists it. */
export interface PragmaticAttachment {
    id: string | number;
    name: string;
    size: number;
    created?: string;
}

export interface PragmaticAttachmentsOptions {
    /**
     * Everything before `/{boundary}` in the trait's routes: `'/api'` on a host mapped without a
     * `RoutePrefix`, an origin in front of it when the API is elsewhere (`'https://api.example.com/api'`).
     */
    baseUrl: string;
    /** The boundary the entity belongs to, as `[BelongsTo]` names it; lowered, as the generator does. */
    boundary: string;
    /** The entity's resource segment (`tickets`). */
    segment: string;
    /** The record's key. */
    id: string | number;
}

/** The props of the attachments panel block, plus the mapper of the backend's list. */
export interface PragmaticAttachmentsProps {
    listUrl: string;
    uploadUrl: string;
    field: 'file';
    downloadUrl: (file: PragmaticAttachment) => string;
    deleteUrl: (file: PragmaticAttachment) => string;
    mapList: (body: unknown) => PragmaticAttachment[];
}

interface AttachmentDto {
    id: string | number;
    fileName: string;
    fileSize: number;
    uploadedAt?: string;
}

/**
 * The attachments panel on a record's `[HasAttachments]` routes:
 *
 * ```html
 * <pdx-attachments-panel ...={pragmaticAttachments({ baseUrl: '/api', boundary: 'support', segment: 'tickets', id })}>
 * ```
 *
 * The list is asked for its largest page, 200 files: a record with more lists the first 200, by the
 * order the backend gives them.
 */
export function pragmaticAttachments(options: PragmaticAttachmentsOptions): PragmaticAttachmentsProps {
    const base = `${options.baseUrl.replace(/\/$/, '')}/${encodeURIComponent(options.boundary.toLowerCase())}`
        + `/${encodeURIComponent(options.segment)}/${encodeURIComponent(String(options.id))}/attachments`;
    const at = (file: PragmaticAttachment) => `${base}/${encodeURIComponent(String(file.id))}`;
    return {
        listUrl: `${base}?pageSize=200`,
        uploadUrl: base,
        field: 'file',
        downloadUrl: (file) => `${at(file)}/content`,
        deleteUrl: at,
        mapList: (body) => {
            const items = body && typeof body === 'object' ? (body as { items?: unknown }).items : undefined;
            if (!Array.isArray(items)) return [];
            return (items as AttachmentDto[]).map((dto) => ({
                id: dto.id, name: dto.fileName, size: dto.fileSize, created: dto.uploadedAt,
            }));
        },
    };
}

// ─── Autocomplete ──────────────────────────────────────────────────

export interface PragmaticAutocompleteOptions {
    /** The entity's plural as the route has it (`customers`). Not needed with `route`. */
    entities?: string;
    /** The property the attribute is on (`name`). Not needed with `route`. */
    property?: string;
    /** The route an `[Autocomplete(Route = …)]` gave the property, relative to the client's `baseUrl`. */
    route?: string;
    /** How many results to ask for. Default: the backend's, 10 unless the attribute's `DefaultLimit`. */
    limit?: number;
    /** The client to send through. Default: core's default client, with its middleware. */
    client?: HttpClient;
}

export interface PragmaticAutocomplete {
    /** For `pdx-autocomplete remote :source`: its filter's text is sent as `search`. */
    source: DataSource<SelectOption>;
    /** For a select: the first options, read once with no search, and cached. */
    options: OptionsSource;
    /** For `pdx-mention :source`: `fetch({ search })`, then the results in `data`. */
    remote: { fetch(query: { search: string }): Promise<void>; data: ReadonlySignal<SelectOption[]> };
}

interface AutocompleteItem { id: unknown; value: string }

/** The text of the first `contains` or `eq` filter, the one a search box sets. */
function searchText(filters: (FilterDescriptor | CompositeFilter)[]): string {
    for (const f of filters) {
        if ('filters' in f) {
            const inner = searchText(f.filters);
            if (inner) return inner;
        } else if ((f.operator === 'contains' || f.operator === 'eq') && typeof f.value === 'string') {
            return f.value;
        }
    }
    return '';
}

/**
 * An `[Autocomplete]` property's suggestions, as the three shapes pdxui's components read. Each
 * request goes through core's client, so `pragmaticHttp()` adds the token and the tenant. Typing is
 * debounced by the component that reads it, as for any remote source.
 */
export function pragmaticAutocomplete(options: PragmaticAutocompleteOptions): PragmaticAutocomplete {
    const route = options.route ?? (options.entities && options.property
        ? `/${encodeURIComponent(options.entities.toLowerCase())}/autocomplete/${encodeURIComponent(options.property.toLowerCase())}`
        : undefined);
    if (!route) throw new TypeError('pragmaticAutocomplete: give `entities` and `property`, or the `route`');
    const client = () => options.client ?? getDefaultClient();

    async function search(text: string, signal?: AbortSignal): Promise<SelectOption[]> {
        const qs = new URLSearchParams();
        if (text) qs.set('search', text);
        if (options.limit !== undefined) qs.set('limit', String(options.limit));
        const query = qs.toString();
        const items = await client().get<AutocompleteItem[]>(query ? `${route}${route!.includes('?') ? '&' : '?'}${query}` : route!, { signal });
        return (Array.isArray(items) ? items : []).map((item) => ({ label: item.value, value: item.id }));
    }

    const results = signal<SelectOption[]>([]);
    return {
        source: createDataSource<SelectOption>({
            transport: {
                // An empty box asks nothing: the component closes its list below its `minLength`.
                async read(request, signal) {
                    const text = searchText(request.filter);
                    const data = text ? await search(text, signal) : [];
                    return { data, total: data.length };
                },
            },
            idField: 'value',
            pageSize: 0,
            autoLoad: false,
        }),
        options: createOptionsSource(() => search('')),
        remote: {
            async fetch(query) { results.set(await search(query.search)); },
            data: computed(() => results()),
        },
    };
}

// ─── Translations ──────────────────────────────────────────────────

export interface PragmaticTranslationsOptions {
    /** Only the keys that start with this (`'orders.'`), for a dictionary loaded per feature. */
    prefix?: string;
    /** Where `MapPragmaticTranslations` mapped the route. Default: `/api/i18n`, as the backend's. */
    routePrefix?: string;
    /** An origin in front of the route, when the API is elsewhere. Default: the page's. */
    baseUrl?: string;
}

/**
 * The fetcher of `createI18nLoader` for the backend's translations:
 *
 * ```ts
 * createI18nLoader({ mode: 'custom', fetcher: pragmaticTranslations() });
 * ```
 *
 * It reads with `fetch`, not the client: the route is mapped outside the API's `RoutePrefix`, where
 * the client's `baseUrl` would put it twice.
 */
export function pragmaticTranslations(options: PragmaticTranslationsOptions = {}): (locale: string) => Promise<Record<string, string>> {
    const route = `${(options.baseUrl ?? '').replace(/\/$/, '')}${options.routePrefix ?? '/api/i18n'}`;
    return async (locale) => {
        const url = `${route}/${encodeURIComponent(locale)}${options.prefix ? `?prefix=${encodeURIComponent(options.prefix)}` : ''}`;
        const res = await fetch(url);
        if (!res.ok) throw new Error(`HTTP ${res.status} loading ${url}`);
        const body = await res.json() as { translations?: Record<string, string> };
        return body.translations ?? {};
    };
}
