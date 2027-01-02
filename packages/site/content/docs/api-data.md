---
title: Data and HTTP API
description: "The HTTP client and its middleware, uploads, data sources and transports, the data grid model, CSV and XLSX export, and the auth store."
order: 24
parent: api
---

# Data and HTTP API

The HTTP client and its middleware, uploads, data sources and transports, the data grid model, CSV and XLSX export, and the auth store. 77 exports, from `@pdxui/core`.

Part of the [API reference](/docs/api), generated from the source by `packages/site/scripts/gen-api.mjs`.

## `AbortError`

```ts
import { AbortError } from '@pdxui/core';

class AbortError
```

Error thrown when the caller aborts a request — a cancellation, not a failure. A timeout is {@link HttpTimeoutError}.

## `actions`

```ts
import { actions } from '@pdxui/core';

function actions(list: CellAction[]): CellActionsSpec
```

Render a row of buttons in the cell — edit, delete, whatever the row affords.

Each action carries its own label, icon and handler, and receives the row when clicked. Buttons,
not links: these do something to the row rather than navigate, and the distinction is what a
keyboard and a screen reader go by.

## `aggregateColumn`

```ts
import { aggregateColumn } from '@pdxui/core';

function aggregateColumn(values: unknown[], spec: AggregateSpec): unknown
```

Compute a single aggregate over a column's raw values. Single source of truth used by both
per-group aggregates and the footer summary row. Handles the enum forms AND the function form,
normalizing the `'avg'` ↔ `'average'` alias (AggregateType uses `avg`, AggregateDescriptor uses
`average`). `count` counts all values (including null); numeric aggregates ignore null/NaN.

## `arrayTransport`

```ts
import { arrayTransport } from '@pdxui/core';

function arrayTransport<T extends Record<string, unknown>>(options: ArrayTransportOptions<T>): IDataTransport<T> & { replaceData(data: T[]): void; snapshot(): T[] }
```

A {@link createDataSource} backend over an in-memory array: sorting, filtering, paging, grouping
and CRUD, all client-side.

It works on a COPY of the array it is given, so the caller's data is never mutated behind its
back. Use it when the whole dataset is already in the browser — a picker's options, a settings
table. An unsorted page without filters copies just that page. Sorting and filtering still
work on the whole dataset before the page is taken.

## `authMiddleware`

```ts
import { authMiddleware } from '@pdxui/core';

function authMiddleware(options: AuthMiddlewareOptions): HttpMiddleware
```

Attaches a credential header to every request, asking for the token per request rather than
holding one.

`getToken` is called on each request and may be async, which is what lets a token refresh happen
transparently: return the fresh token and the request carries it. Returning `null` sends the
request unauthenticated rather than failing it. Requests marked `meta.skipAuth` are skipped, so a
login or token-refresh call does not send the credential it is trying to obtain.

The token is never cached here and never appears in an error or a log — {@link logMiddleware}
redacts the header by name.

## `badge`

```ts
import { badge } from '@pdxui/core';

function badge(opts?: { tones?: Record<string, string>; tone?: string }): CellBadgeSpec
```

Render the cell as a badge, with a tone chosen per value.

`tones` maps the value to a tone name (`{ Active: 'success', Suspended: 'danger' }`); `tone` sets
one for every row. A value with no entry renders in the default tone rather than failing.

## `booleanIcon`

```ts
import { booleanIcon } from '@pdxui/core';

function booleanIcon(opts?: { trueLabel?: string; falseLabel?: string }): CellBooleanIconSpec
```

Render a boolean as a check or a cross, with an accessible label for each.

The labels are not decoration: an icon alone tells a screen reader nothing, so `trueLabel` /
`falseLabel` are what the cell actually announces.

## `clientGroup`

```ts
import { clientGroup } from '@pdxui/core';

function clientGroup<T extends Record<string, unknown>>(items: T[], groups: GroupDescriptor[]): GroupResult<T>[]
```

Group items by descriptors (recursive for multi-level).

## `clientSort`

```ts
import { clientSort } from '@pdxui/core';

function clientSort<T extends Record<string, unknown>>(items: T[], sort: SortDescriptor[]): T[]
```

Sort items by multiple fields (stable sort).

## `columnsToFormFields`

```ts
import { columnsToFormFields } from '@pdxui/core';

function columnsToFormFields<T>(columns: ResolvedColumn<T>[]): FormFieldSchema[]
```

Convert editable columns to form field schemas.

## `columnTypeToFormType`

```ts
import { columnTypeToFormType } from '@pdxui/core';

function columnTypeToFormType(colType: ColumnType | undefined): FormFieldType
```

Map column type to form field type.

## `compareMetric`

```ts
import { compareMetric } from '@pdxui/core';

function compareMetric(input: MetricInput): MetricComparison
```

Compare a KPI with its previous reading and an independent goal. Returns a
fractional change for Intl percent formatting. Keeps direction separate from
whether a change is desirable. A missing reading never becomes zero.

## `computeDiff`

```ts
import { computeDiff } from '@pdxui/core';

function computeDiff<T extends Record<string, unknown>>(original: T, updated: T): Partial<T> | null
```

Compute the diff between original and updated. Returns null if identical.

## `configureClient`

```ts
import { configureClient } from '@pdxui/core';

function configureClient(config: HttpClientConfig): HttpClient
```

Configure and set the default HTTP client from config.

## `createAuthStore`

```ts
import { createAuthStore } from '@pdxui/core';

function createAuthStore<TUser = Record<string, unknown>>(options?: AuthStoreOptions<TUser>): AuthStore<TUser>
```

Session state: the access and refresh tokens, the decoded user, and reactive `isAuthenticated`.

Tokens are attached only to trusted origins — same-origin, plus whatever `allowedOrigins` names.
That check is the point of the store: a bearer token appended to a URL that came from data is how
a credential leaves for someone else's server, and a store that attaches it to anything is one
redirect away from doing that.

`storageKey` persists across reloads, which trades the XSS exposure of anything in localStorage
for not asking the user to log in on every refresh; omit it to keep the session in memory only.
`decodeUser` turns claims into your own user type.

## `createChunkTransfer`

```ts
import { createChunkTransfer } from '@pdxui/core';

function createChunkTransfer(total: number, options: { offset?: number; chunkSize?: number } = {}): ChunkTransfer
```

Transfer one version of a file in order. Only restore an offset confirmed by
the destination. A failed or interrupted chunk may be repeated, so writes
must be idempotent by file version and offset. The caller owns cancellation.

## `createDataSource`

```ts
import { createDataSource } from '@pdxui/core';

function createDataSource<T extends Record<string, unknown>>(data: T[]): DataSource<T>
function createDataSource<T extends Record<string, unknown>>(options: DataSourceOptions<T>): DataSource<T>
```

The reactive state behind a list: paging, sorting, filtering and grouping, over any transport.

Pass an array and it uses {@link arrayTransport} — everything client-side; pass a `transport` and
the same API sends the descriptors to a server instead. That symmetry is the point: a grid built
against an array does not change when the data outgrows the browser.

`data()`, `total()`, `isLoading()` and `error()` are signals, so a template re-renders on a page or
sort change without being told to.

## `createEditForm`

```ts
import { createEditForm } from '@pdxui/core';

function createEditForm<T>(columns: ResolvedColumn<T>[], row: Record<string, unknown>): Form<Record<string, unknown>>
```

Create a Form instance from grid columns + row data for editing.

## `createFormEngine`

```ts
import { createFormEngine } from '@pdxui/core';

function createFormEngine(): FormEngine
```

A form built from fields that register THEMSELVES, rather than from a schema declared up front.

The difference from {@link createForm}: there the field set is known when the form is created;
here each control registers on mount and unregisters on unmount, so the form's shape follows the
DOM. That is what a dynamic or generated form needs — `<pdx-auto-form>` builds on this.

Per-field state (value, errors, touched, validating) lives with the field; the engine aggregates.

## `createGridFromConfig`

```ts
import { createGridFromConfig } from '@pdxui/core';

function createGridFromConfig(config: DataGridConfig): GridFromConfig
```

Create a DataSource + ColumnDef[] + component props from a JSON config.

## `createHierarchy`

```ts
import { createHierarchy } from '@pdxui/core';

function createHierarchy<T>(rows: Iterable<T>, options: HierarchyOptions<T>): Hierarchy<T>
```

Index a complete set of reporting relationships for navigation and search.
Parents may follow children in the input. Reject missing parents, duplicate
IDs and cycles instead of silently hiding a disconnected part of the tree.

## `createHistory`

```ts
import { createHistory } from '@pdxui/core';

function createHistory(options: HistoryOptions = {}): History
```

Create an undo stack. See {@link History}.

## `createHttpClient`

```ts
import { createHttpClient } from '@pdxui/core';

function createHttpClient(config: HttpClientConfig = {}): HttpClient
```

Build an HTTP client: a base URL, headers, a middleware chain and the request methods.

Two defaults are ON, because their absence is not a feature: a **30s timeout** (a request with no
deadline never settles — the source stays `pending()` forever and no error is produced) and
**retry** for idempotent methods. Both are overridable: `timeout: 0` disables the deadline,
`retry: false` the replay.

The chain order is deliberate and is the part worth knowing: retry sits OUTSIDE the caller's
middleware, so a retried attempt re-runs the whole chain (a refreshed token is picked up), and
INSIDE the timeout, which is applied per attempt — so a dead endpoint fails once at the deadline
instead of three times.

For one client shared across an app, see {@link configureClient} / {@link getDefaultClient}.

## `createLookupSource`

```ts
import { createLookupSource } from '@pdxui/core';

function createLookupSource<T extends object, K extends string | number>(provider: LookupProvider<T, K>): LookupSource<T, K>
```

Create a remote lookup for a select or a custom picker. No request until
search or resolve. The latest request of each kind wins. A new selection
invalidates the old record immediately, including while its read is pending.
Disposed automatically with the owning reactive scope.

## `createOptionsSource`

```ts
import { createOptionsSource } from '@pdxui/core';

function createOptionsSource(loader: () => Promise<SelectOption[]>, options?: { cache?: boolean }): OptionsSource
```

Load a select's options once, cache them, and expose a `loading` signal while it happens.

The pattern every foreign-key or enum dropdown re-implements: fetch on first open, do not fetch
again, and do not fire a second request when the user opens the menu twice before the first
answers — concurrent calls share the in-flight promise rather than racing.

`reload()` forces a refetch, `peek()` reads the cache without triggering one, and `cache: false`
turns the whole thing into a plain loader for options that change per open.

## `createOutbox`

```ts
import { createOutbox } from '@pdxui/core';

function createOutbox(options: OutboxOptions = {}): Outbox
```

Send edits now or keep them for reconnect. Call sync() to load a persisted
queue on startup. Give each account its own dbName. Inside a component
disposal is automatic. Outside a scope the caller owns dispose().

## `createPivotUpdater`

```ts
import { createPivotUpdater } from '@pdxui/core';

function createPivotUpdater<T>(): typeof pivotMatrix<T>
```

Make a live aggregator for one report over immutable records. Replacing a
single record in its group preserves both axes and every unrelated cell.
A new layout, changed keys, group filters or structural edits rebuild the
index. Do not retain previous results as snapshots. Use pivotMatrix for that.

## `createQueryReport`

```ts
import { createQueryReport } from '@pdxui/core';

function createQueryReport<T>(source: DataSource<T>, measure: keyof T & string): QueryReport<T>
```

Project one measure and row counts across all matching records in a DataSource.
Bind the filter builder and grid to the original source. Grouping and drilling
each issue a single read. The caller retains ownership of the source.

## `createRevisionFeed`

```ts
import { createRevisionFeed } from '@pdxui/core';

function createRevisionFeed<T>(revision: number, value: T): RevisionFeed<T>
```

Keep the newest snapshot for one record or ordered topic. Use a separate feed for
each independent sequence. The transport owns retries and parsing. Return its
cleanup from connect and dispose the feed when its owner leaves.

## `createTaskPlan`

```ts
import { createTaskPlan } from '@pdxui/core';

function createTaskPlan<T extends ScheduleTask>(options: TaskPlanOptions<T>): TaskPlan<T>
```

Edit a project shared between a task list and a timeline. Each edit is validated
against the complete dependency graph before writing the changed task. Successors
derive their dates from that task, so a cascade requires only one write.
A remote source must return the prerequisites of the loaded tasks. Call its
sync() to save and inspect its error() before leaving the editor.

## `csrfMiddleware`

```ts
import { csrfMiddleware } from '@pdxui/core';

function csrfMiddleware(options: CsrfMiddlewareOptions = {}): HttpMiddleware
```

Copies the CSRF token from its cookie into a request header, for state-changing requests only.

The cookie/header pair defaults to `XSRF-TOKEN` / `X-XSRF-TOKEN`, which is what most server
frameworks emit. GET, HEAD and OPTIONS are skipped because they are not supposed to change state;
a missing cookie sends the request unchanged rather than failing it, so a page loaded before the
session existed still works.

This is the browser half of double-submit CSRF protection — it is worth nothing unless the server
actually compares the two.

## `csvCell`

```ts
import { csvCell } from '@pdxui/core';

function csvCell(value: unknown): string
```

One value, escaped for a CSV cell.

The four rules, and why each is not optional:

  - a **comma** inside a value would start a new column, so the value is quoted. The first
    ticket titled "Printer, jammed" is the bug report;
  - a **quote** inside a quoted value ends it early: RFC 4180 escapes it by doubling it;
  - a **newline** would start a new row. Quoted, a line break is part of the value — which is
    what a note field contains;
  - a leading **`=`, `+`, `-` or `@`** is a FORMULA to a spreadsheet, and `=HYPERLINK(...)` or
    `=cmd|...` is how a CSV export becomes an attack on whoever opens it. The value is KEPT and
    prefixed with an apostrophe, which is how a spreadsheet is told "this is text" — dropping
    or rewriting the data would be a worse answer than showing it as what it is.

A `Date` becomes an ISO day: a CSV is read by a machine as often as by a person, and `9/20/2026`
is ambiguous in half the world. A column that wants it formatted passes a `format`.

## `currency`

```ts
import { currency } from '@pdxui/core';

function currency(opts?: { currency?: string; locale?: string }): CellCurrencySpec
```

Render the cell as a formatted amount, via `Intl.NumberFormat`.

In the app's locale (then the page's `lang`, then the browser's) and the currency you pass, else
the column's `currency`; with neither, the number without a symbol and a dev warning (#1524).

## `dateCell`

```ts
import { dateCell } from '@pdxui/core';

function dateCell(opts?: { options?: Intl.DateTimeFormatOptions; locale?: string }): CellDateSpec
```

Render the cell as a formatted date, via `Intl.DateTimeFormat`.

Named `dateCell` rather than `date` because `date` is a word a consumer is likely to have already;
the other builders keep their obvious names.

## `delayTransport`

```ts
import { delayTransport } from '@pdxui/core';

function delayTransport<T extends Record<string, unknown>>(options: DelayTransportOptions<T>): IDataTransport<T>
```

Wrap any transport with artificial delay for loading state demos/testing.

## `downloadFile`

```ts
import { downloadFile } from '@pdxui/core';

function downloadFile(url: string, options?: DownloadOptions): DownloadHandle
```

Download a file with reactive progress tracking.
Uses fetch + ReadableStream for download progress.
Percentage needs the decoded length. With content encoding, only loaded bytes are known.

Usage:
  const handle = downloadFile('/api/export/report.pdf');
  effect(() => console.log(`${handle.progress()}%`));
  const blob = await handle.result;

## `fakeTransport`

```ts
import { fakeTransport } from '@pdxui/core';

function fakeTransport<T extends Record<string, unknown>>(options: FakeTransportOptions<T>): IDataTransport<T> & { /** Access the internal data for assertions. */ getData(): Promise<T[]> }
```

{@link arrayTransport} with a simulated network in front: latency, jitter and a configurable error
rate.

For demos and for tests of the states a real backend produces and an in-memory one never does — a
visible loading spinner, an error branch, a race between two requests. `errorRate: 0.1` fails one
call in ten, which is how you find out whether the error path was ever written.

`onOperation` and `getData()` are the test surface: what was asked, and what the store holds now.

## `flattenTree`

```ts
import { flattenTree } from '@pdxui/core';

function flattenTree<T>(rows: T[], view: TreeView<T>): TreeRow<T>[]
```

The rows on screen, in order. `expanded` decides which children show; an active filter opens the
ancestors of its matches on its own.

## `getDefaultClient`

```ts
import { getDefaultClient } from '@pdxui/core';

function getDefaultClient(): HttpClient
```

Get the default HTTP client. Creates one with empty config if not set.

## `getFieldValue`

```ts
import { getFieldValue } from '@pdxui/core';

function getFieldValue(row: unknown, field: string): unknown
```

Get a nested property value via dotted path.

## `histogram`

```ts
import { histogram } from '@pdxui/core';

function histogram(values: Iterable<number | null | undefined>, boundaries: readonly number[]): HistogramBin[]
function histogram<T>(values: Iterable<T>, boundaries: readonly number[], measure: (row: T) => number | null | undefined): HistogramBin[]
```

Count finite observations in ascending intervals without sorting or copying the input.
A value on a boundary goes to the interval on its right. Keep empty intervals
so several distributions with the same boundaries align on one axis.
Pass a third argument to read a number from each record without first mapping the collection.

## `HttpError`

```ts
import { HttpError } from '@pdxui/core';

class HttpError
```

The error every non-2xx response becomes.

It carries the status, so calling code branches on `err.status === 404` rather than parsing a
message, and the parsed body, so a validation error from the server is available without a second
read of a stream that has already been consumed.

Distinct from {@link HttpTimeoutError} (the server did not answer in time), {@link AbortError}
(the caller cancelled) and {@link OfflineError} (it was never sent). {@link retryMiddleware} tells
them apart for exactly this reason: a 503 is worth repeating, a cancellation is not.

## `HttpTimeoutError`

```ts
import { HttpTimeoutError } from '@pdxui/core';

class HttpTimeoutError
```

Error thrown when a request outlives the client's `timeout`: the server did not answer in time. A
failure, not a cancellation — an `AbortError` is what the caller's own abort produces — and not
replayed by the retry middleware.

## `humanizeField`

```ts
import { humanizeField } from '@pdxui/core';

function humanizeField(field: string): string
```

Humanize a field name: 'firstName' → 'First Name', 'address.city' → 'City'.

## `isDataSource`

```ts
import { isDataSource } from '@pdxui/core';

function isDataSource<T = unknown>(value: unknown): value is DataSource<T & Record<string, unknown>>
```

Type guard: check if a value is a DataSource instance.

## `link`

```ts
import { link } from '@pdxui/core';

function link(opts: { href: (value: unknown, row: CellRow) => string; text?: (value: unknown, row: CellRow) => string; target?: string }): CellLinkSpec
```

Render the cell as an anchor, with the href computed from the value and the whole row.

`href` gets the row too, because the target is usually built from an id the cell does not show.
The URL is sanitised before it reaches the DOM, so a `javascript:` value coming back from a server
does not become a link that runs it.

## `logMiddleware`

```ts
import { logMiddleware } from '@pdxui/core';

function logMiddleware(options: LogMiddlewareOptions = {}): HttpMiddleware
```

Logs each request and its outcome with the elapsed time, for development.

Header VALUES whose name looks like a credential — authorization, cookie, api-key, token, secret —
are replaced with `[REDACTED]`, so turning logging on cannot leak a bearer token into a console
someone screenshots. Errors are logged and re-thrown, never swallowed.

Add it deliberately: it is not in the default chain, and a production build should not include it.

## `mapOptions`

```ts
import { mapOptions } from '@pdxui/core';

function mapOptions<T extends Record<string, unknown>>(records: T[], labelField = 'label', valueField = 'value'): SelectOption[]
```

Map raw records to {label, value} options via field names (keeps the source row under `_raw`).

## `matchesFilters`

```ts
import { matchesFilters } from '@pdxui/core';

function matchesFilters<T extends Record<string, unknown>>(item: T, filters: (FilterDescriptor | CompositeFilter)[]): boolean
```

Match an array of filters (all must pass = implicit AND).

## `nextSort`

```ts
import { nextSort } from '@pdxui/core';

function nextSort(current: readonly SortDescriptor[], field: string, dir?: SortDescriptor['dir'], append = false): SortDescriptor[]
```

Data Grid's sort cycle. Append keeps the other criteria in priority order.

## `OfflineError`

```ts
import { OfflineError } from '@pdxui/core';

class OfflineError
```

Error thrown when the device is offline and the request cannot be queued.

## `offlineMiddleware`

```ts
import { offlineMiddleware } from '@pdxui/core';

function offlineMiddleware(options: OfflineMiddlewareOptions = {}): OfflineMiddleware
```

Queues mutations made while offline and replays them, in order, on reconnect.

Only POST/PUT/PATCH/DELETE are queued: a GET fails fast so the cache can answer it instead of
being replayed later against a page that has moved on. Replay is sequential FIFO, because the
order of two writes to the same record is the difference between the right value and the wrong
one.

The queue is capped (50 by default) and drops the OLDEST when full — bounded memory beats a
complete history, and a request from an hour ago is the one most likely to conflict. Requests are
deep-cloned on the way in, so a caller mutating its own object afterwards cannot change what gets
replayed. Use structured-cloneable bodies. Unsupported bodies reject at enqueue time,
before the request can appear in pending(). `persist: true` survives a reload via IndexedDB.

Replayed requests carry their ORIGINAL headers, including a bearer token that may have expired by
the time they are sent. `onReplay` is where you find out.

## `opsForType`

```ts
import { opsForType } from '@pdxui/core';

function opsForType(type: FieldType | undefined): FilterOperator[]
```

The filter operators that make sense for a field type — what a filter builder should offer.

The distinctions are deliberate: text gets `contains`/`startswith`, numbers and dates get the
comparisons plus `between`, dates ALSO get the relative presets (`today`, `last7days`) which carry
no value because they are a range against now, and enums get set membership (`in`/`notin`) rather
than text matching — an enum is chosen from a list, not typed.

An unknown type falls back to the text set, which is the widest and least wrong.

## `pareto`

```ts
import { pareto } from '@pdxui/core';

function pareto<T, K extends string | number>(rows: Iterable<T>, category: (row: T) => K, weight?: (row: T) => number): ParetoRow<K>[]
```

Rank categories by total weight, breaking ties in first-seen order.
Omit weight to count records. Plot value as bars and cumulative as a
line on a second axis. Negative or nonfinite weights have no defined share.

## `pivotMatrix`

```ts
import { pivotMatrix } from '@pdxui/core';

function pivotMatrix<T>(input: readonly T[] | DataSource<T>, layout: PivotLayout<T>, having: (FilterDescriptor | CompositeFilter)[] = []): PivotMatrix<T>
```

Summarize the current DataSource view or a local array, without issuing a read.
Use in a derived expression to follow edits, filters and page changes. Only
occupied intersections and their margins are stored. Averages are weighted
by observations at every level. The source remains owned by the caller.
Optional having conditions use the measure column's sortKey as field.
They select leaf row groups and recalculate all their ancestors and margins.

## `pivotTable`

```ts
import { pivotTable } from '@pdxui/core';

function pivotTable<T, R extends Key, C extends Key>(input: Iterable<T>, options: PivotOptions<T, R, C>): PivotResult<T, R, C>
```

Group a complete local dataset by two dimensions for a grid or CSV.
Count records by default, or sum a measure. Margins use the original
observations so averages are weighted correctly. Missing cells stay absent.

## `pivotView`

```ts
import { pivotView } from '@pdxui/core';

function pivotView<T>(matrix: PivotMatrix<T>, options: PivotViewOptions = {}): PivotView
```

Project a pivot onto Data Grid, CSV or a paged endpoint. Keep this view
across scrolls and call slice for each viewport. Collapsing either axis
reuses the same matrix. Keys for drill-down survive slicing and JSON.

## `readAllPages`

```ts
import { readAllPages } from '@pdxui/core';

function readAllPages<T>(readPage: (request: DataRequest) => Promise<DataResponse<T>>, request: DataRequest, pageSize: number = ALL_PAGE_SIZE): Promise<DataResponse<T>>
```

Every row `request` selects, read from `readPage` one page at a time: the way a transport answers
`all: true` when its backend can only page. A backend that takes `pageSize=0` as a page of no rows
(a Pragmatic `[Query]` endpoint is `Take(0)`) would answer the request itself with nothing.

It reads pages of `pageSize` rows from page 1, with the request's sort, filter and params, and
stops at the total the first page gives or at an empty page. When the backend says no total, the
size that counts is the one it GRANTED: a first page shorter than the one asked may be the whole
result or a page the backend capped (a maximum of 100 under a request for 1000), and only the
next request tells the two apart. So a read with no total costs one request more than its pages,
and stops at a page shorter than the first, at an empty one, or at one that starts with the row
the page before it started with: a backend that does not page answers every request with the
same rows. The request `readPage` gets carries no `all`.

```ts
read: (request) => request.all ? readAllPages(readOnePage, request) : readOnePage(request)
```

## `readByteRange`

```ts
import { readByteRange } from '@pdxui/core';

function readByteRange(url: string, range: TransferRange, etag: string): Promise<Blob>
```

Read one HTTP range of a known file. The endpoint must expose a strong
ETag, Content-Range and identity bytes. Restart with fresh metadata on
version change. Never append a full 200 response to a partial file.

## `refreshAuthSession`

```ts
import { refreshAuthSession } from '@pdxui/core';

function refreshAuthSession(store: AuthStore<unknown>, exchange: (refresh: string) => Promise<AuthTokens | null>): Promise<boolean>
```

Share one token exchange per store across concurrent requests. Return null from
exchange for a definitive refusal, or throw for a transient failure. An omitted
refresh token is retained. A replaced or cleared session ignores a late reply.

## `RELATIVE_DATE_OPS`

```ts
import { RELATIVE_DATE_OPS } from '@pdxui/core';

const RELATIVE_DATE_OPS: FilterOperator[]
```

Relative date presets — a range relative to "now", carrying no value of its own.

## `restTransport`

```ts
import { restTransport } from '@pdxui/core';

function restTransport<T extends Record<string, unknown>>(options: RestTransportOptions<T>): IDataTransport<T>
```

A {@link createDataSource} backend that talks to a REST API: paging, sorting, filtering and CRUD
over `fetch`.

The two hooks that matter are `parameterMap`, which turns the grid's descriptors into whatever
query string your server expects, and `parseResponse`, which reads its answer. Without them it
assumes the common convention — `{ data, total }`, or a bare array with `total: -1` meaning
unknown — and that convention is the only thing to change when a server disagrees.

`total: -1` is not an error: it means the server did not say how many rows exist, and the grid
shows a next-page control instead of a page count.

A request for `all: true` (an export, a select-all) is read as pages of `allPageSize` rows up to
the total: `pageSize=0` is never sent.

A write answered `204 No Content` resolves with what it sent. A refusal rejects with an
{@link HttpError} whose `data` is the body the server sent — the ProblemDetails of an ASP.NET
backend — and whose `status` is the response's. A Pragmatic backend has its own transport,
`pragmaticTransport` in `@pdxui/pragmatic`.

## `retryMiddleware`

```ts
import { retryMiddleware } from '@pdxui/core';

function retryMiddleware(options: RetryMiddlewareOptions = {}): HttpMiddleware
```

Retries a failed request with exponential backoff and jitter.

Retries only what retrying can fix: 5xx, 408 and 429, plus network errors. A 4xx is the server
saying the request itself is wrong, and repeating it changes nothing; a cancel or a timeout is not
retried either. A read source's own `retry` (`resource()`, `useQuery`) follows the same rule.

By default it retries only the methods that READ (GET, HEAD, OPTIONS): a write that failed may well
have been applied — replaying a POST can charge a card twice, and a PUT or DELETE is idempotent only
if the server made it so. A request that should be retried says so itself, `retry: 2` in its
options; `retry: false` turns the retry off for one request (a read source does, owning its own).

On by default in {@link createHttpClient}; pass `retry: false` there to turn it off.

## `rowMenu`

```ts
import { rowMenu } from '@pdxui/core';

function rowMenu(opts: { items: RowMenuItem[]; label?: string | ((row: CellRow) => string); icon?: string }): CellRowMenuSpec
```

Render the cell as ONE control that opens the row's menu.

The other shape of {@link actions}, and the one to reach for past two entries: a row of four icon
buttons is the whole width of a 390px phone, and the actions a single record has and a selection
does not — duplicate, print, open in a new tab — have nowhere else to live. The trigger says
`aria-haspopup="menu"`, the menu is the grid's own (arrows, type-ahead, Escape back to the
trigger), and a click on either never reaches the row underneath.

## `saveBlob`

```ts
import { saveBlob } from '@pdxui/core';

function saveBlob(blob: Blob, filename: string): void
```

Save a Blob as a file the user has.

The browser has no API for this: it takes an object URL, an anchor that must be IN the document
to be clickable in Firefox, a click, the removal, and `revokeObjectURL` — which is the step that
gets forgotten, and forgetting it holds the blob for the life of the document.

Usage:
  const handle = downloadFile('/api/export/7');
  saveBlob(await handle.result, handle.filename() ?? 'export.csv');

## `scheduleTasks`

```ts
import { scheduleTasks } from '@pdxui/core';

function scheduleTasks<T extends ScheduleTask>(tasks: readonly T[], workdays: readonly string[]): ScheduledTask<T>[]
```

Schedule whole workdays in dependency order, returning rows in input order.
Supply a strictly increasing calendar of available ISO dates, omitting holidays.
The entire edit fails on an invalid graph or if any task exceeds the calendar.
The input is left untouched, so the caller can keep the previous valid plan.

## `setDefaultClient`

```ts
import { setDefaultClient } from '@pdxui/core';

function setDefaultClient(client: HttpClient): void
```

Set the default HTTP client (called once during app init).

## `status`

```ts
import { status } from '@pdxui/core';

function status(opts?: { tones?: Record<string, string>; tone?: string }): CellStatusSpec
```

Render the cell as a status indicator — a dot and a label — with the same tone mapping as
{@link badge}.

Reach for this when the value IS the state of the row (active, failed, pending); {@link badge} is
for a label that happens to be coloured, like a category or a tier.

## `timeoutMiddleware`

```ts
import { timeoutMiddleware } from '@pdxui/core';

function timeoutMiddleware(ms: number): HttpMiddleware
```

Gives requests a deadline by writing it into `meta._timeout`, which the client turns into an
AbortController.

Prefer `createHttpClient({ timeout })`, which is the same deadline expressed where the reader
looks for it — this exists for the case where different middleware layers need different
deadlines. It does NOT override a request that already carries one.

A request with no deadline never settles: the source stays `pending()` and no error is ever
produced, so the component shows its skeleton for as long as the tab is open. That is why the
default client sets 30s.

## `toColumnDefs`

```ts
import { toColumnDefs } from '@pdxui/core';

function toColumnDefs(fields: FieldDefinition[]): ColumnDef[]
```

Convert FieldDefinition[] → ColumnDef[] for pdx-data-grid.

## `toCsv`

```ts
import { toCsv } from '@pdxui/core';

function toCsv(rows: readonly Record<string, unknown>[], columns: readonly CsvColumn[]): string
```

The rows, as the bytes of a CSV file.

A BOM first, because without it Excel decodes UTF-8 as its local code page and the first
accented name arrives as mojibake — the complaint that follows every first CSV export. Lines end
with CRLF, which is what RFC 4180 says and what Excel expects.

What is NOT decided here: WHICH rows. That is the caller's, and it is the important half — a
user who filtered 8000 rows down to 40 wants those 40, and a selection wins over the filter.

## `toFilterFields`

```ts
import { toFilterFields } from '@pdxui/core';

function toFilterFields(fields: FieldDefinition[]): FilterField[]
```

Convert FieldDefinition[] → FilterField[] for pdx-filter-builder.

## `toFormFields`

```ts
import { toFormFields } from '@pdxui/core';

function toFormFields(fields: FieldDefinition[]): FormFieldSchema[]
```

Convert FieldDefinition[] → FormFieldSchema[] for pdx-auto-form / pdx-form-template.

## `toXlsx`

```ts
import { toXlsx } from '@pdxui/core';

function toXlsx(rows: readonly Record<string, unknown>[], columns: readonly XlsxColumn[]): Blob
```

The rows, as an Excel workbook: one sheet, the header in bold, numbers and dates typed, the rest
as the column's `format` shows it.

Which rows is the caller's, as for `toCsv`: the selection when there is one, otherwise what the
filter selects.

## `uploadFile`

```ts
import { uploadFile } from '@pdxui/core';

function uploadFile(url: string, file: File | Blob, options?: UploadOptions): TransferHandle
```

Upload a file with reactive progress tracking.
Uses XMLHttpRequest for upload.onprogress events (fetch doesn't support this).

Usage:
  const handle = uploadFile('/api/upload', myFile, { fieldName: 'avatar' });
  effect(() => console.log(`${handle.progress()}%`));
  const response = await handle.result;

## `useDataGrid`

```ts
import { useDataGrid } from '@pdxui/core';

function useDataGrid<T extends Record<string, unknown>>(options: DataGridOptions<T>): DataGrid<T>
```

Everything a data grid needs that is not markup: column state (width, order, visibility), sorting,
selection, editing and the {@link createDataSource} underneath.

Headless on purpose — it owns the state and the rules, `<pdx-data-grid>` owns the DOM — so the
same behaviour is testable without rendering and reusable by a component that looks nothing like a
table.

Column GROUPS render as a multi-row header, but sorting, widths and order operate on the flat leaf
list; the grid flattens them for you and keeps the parent on each leaf. Two levels, no more.

## `withSearchFilter`

```ts
import { withSearchFilter } from '@pdxui/core';

function withSearchFilter(filters: (FilterDescriptor | CompositeFilter)[], term: string, fields: readonly string[]): (FilterDescriptor | CompositeFilter)[]
```

Add the same quick search as DataSource.setSearch, leaving the user's filters intact.
