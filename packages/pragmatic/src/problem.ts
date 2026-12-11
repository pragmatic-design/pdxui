// The backend's errors, as the data of core's HttpError.
//
// Every error the backend answers with is RFC 9457 `application/problem+json`: `status`, `title`,
// `detail`, the error's `code` as an extension (Pragmatic.Endpoints, ErrorExtensions.cs
// `ToProblemDetails`), and `retryAfter` in seconds for a transient error
// (Pragmatic.Result.AspNetCore, DefaultProblemDetailsFactory.cs).
//
// A validation failure (422, `code: "VALIDATION_ERROR"`) puts message KEYS in `errors`, path → keys,
// and the text in the caller's language in `messages`, aligned one for one, when the server could
// resolve them (Pragmatic.Validation, ValidationError.cs `WriteExtensions`). Core's form shows
// `errors` on its fields as it finds them, so `errors` is rewritten to carry the words; the keys move
// to `keys`, where a client that matches on them still finds them. A 400 binding failure has the same
// shape with a reason in place of a key (Pragmatic.Endpoints, BindingFailure.cs), which passes through.

/** The data of an `HttpError` the backend answered with a problem. */
export interface PragmaticProblem {
    status: number;
    title?: string;
    detail?: string;
    /** The error's code: `VALIDATION_ERROR`, `NOT_FOUND`, or the app's own. */
    code?: string;
    /** Seconds to wait before trying again, for a transient error. */
    retryAfter?: number;
    /** Path → the messages to show, in the user's language when anyone knew it. */
    errors?: Record<string, string[]>;
    /** Path → the keys the backend sent in `errors`, the same in every language. */
    keys?: Record<string, string[]>;
    /** Every other member of the problem, as the backend sent it. */
    [member: string]: unknown;
}

/** Whether a response is a problem, by its media type. */
export function isProblem(headers: Headers | undefined): boolean {
    return (headers?.get('content-type') ?? '').toLowerCase().startsWith('application/problem+json');
}

/** A path → messages member, each value as a list of strings: a single string is a list of one. */
function listsOf(member: unknown): Record<string, string[]> | undefined {
    if (!member || typeof member !== 'object' || Array.isArray(member)) return undefined;
    const out: Record<string, string[]> = {};
    for (const [path, raw] of Object.entries(member as Record<string, unknown>)) {
        out[path] = (Array.isArray(raw) ? raw : [raw]).filter((m): m is string => typeof m === 'string');
    }
    return out;
}

/**
 * The problem in `body`, its `errors` in words: for each key, the server's message when it resolved
 * one, else the app's translation of the key, else the key itself.
 *
 * `translate` returns the key itself when it does not know it, as core's `$t` does.
 */
export function readProblem(body: Record<string, unknown>, status: number, translate: (key: string) => string): PragmaticProblem {
    const problem: PragmaticProblem = { ...body, status: typeof body.status === 'number' ? body.status : status };
    if (typeof body.retryAfter !== 'number') delete problem.retryAfter;

    const keys = listsOf(body.errors);
    if (!keys) return problem;
    const messages = listsOf(body.messages) ?? {};
    const errors: Record<string, string[]> = {};
    for (const [path, pathKeys] of Object.entries(keys)) {
        errors[path] = pathKeys.map((key, i) => {
            const message = messages[path]?.[i];
            // A key the server's resolver did not know comes back as the key: not a message.
            if (message && message !== key) return message;
            return translate(key);
        });
    }
    problem.errors = errors;
    problem.keys = keys;
    return problem;
}
