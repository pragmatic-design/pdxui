// @pdxui/pragmatic: PDX UI on the Pragmatic .NET backend.
//
// The conventions every endpoint of the backend shares: its errors and validation, the headers it
// reads, the claims of its tokens and its permission wildcards. The adapters for what the backend
// generates on top of them (paged queries, attachments, autocomplete, streams) build on these.

export { pragmaticHttp } from './http.js';
export type { PragmaticHttpOptions } from './http.js';
export { readProblem, isProblem } from './problem.js';
export type { PragmaticProblem } from './problem.js';
export { pragmaticAuth } from './auth.js';
export type { PragmaticAuth, PragmaticUser, PragmaticAuthStore } from './auth.js';
export { pragmaticPermissions, matchesPermission } from './permissions.js';
export { pragmaticTransport, pragmaticQueryString } from './transport.js';
export type { PragmaticTransportOptions, PragmaticFieldFilters } from './transport.js';
export { pragmaticStream, streamSignal, PragmaticStreamError } from './stream.js';
export type { PragmaticStreamOptions, StreamSignal } from './stream.js';
export { pragmaticAttachments, pragmaticAutocomplete, pragmaticTranslations } from './traits.js';
export type {
    PragmaticAttachment, PragmaticAttachmentsOptions, PragmaticAttachmentsProps,
    PragmaticAutocomplete, PragmaticAutocompleteOptions, PragmaticTranslationsOptions,
} from './traits.js';
