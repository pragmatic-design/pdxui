// pdx-file-upload's request: one file POSTed as multipart form data, with its progress, or handed to
// the app's `uploader`. The component keeps the list, the events and the strings; this is the transfer
// and nothing else.

/** What an `uploader` is given with each file. */
export interface FileUploaderOptions {
    /** The file's path in the folder it came in; '' for a loose file. */
    relativePath: string;
    /** Report how far it has come, 0 to 100: the row's progress bar. */
    onProgress(percent: number): void;
    /** Aborted when the file is removed, the list cleared or the element removed. */
    signal: AbortSignal;
}

/**
 * Uploads one file however the app does it — a file provider, a client with its own auth — in place of
 * the built-in POST to `action` (#1710). What it resolves with is `pdx-success`'s `response`. It
 * rejects to fail the row: with an `Error`, whose `message` the row shows and so is written for the
 * user; with anything else, the row shows the network error.
 */
export type FileUploader = (file: File, options: FileUploaderOptions) => Promise<unknown>;

/** What an upload in flight is to the list: something to abort. */
export interface RunningUpload {
    abort(): void;
}

export interface UploaderCallbacks {
    progress(percent: number): void;
    done(response: unknown): void;
    /** The message of the `Error` it rejected with, or `null` for anything else: the network error. */
    failed(message: string | null): void;
}

/**
 * Upload `file` through `uploader`. An abort is not a failure: what the uploader does after it reports
 * nothing, since the row it would mark is already gone.
 */
export function sendThrough(uploader: FileUploader, file: File, relativePath: string, on: UploaderCallbacks): RunningUpload {
    const controller = new AbortController();
    const { signal } = controller;
    let settled = false;
    const onProgress = (percent: number) => {
        if (!settled && !signal.aborted) on.progress(percent);
    };
    // Register the abort handle before user code can emit progress or throw.
    void Promise.resolve().then(() => {
        if (!signal.aborted) return uploader(file, { relativePath, onProgress, signal });
    }).then(
        response => {
            settled = true;
            if (!signal.aborted) on.done(response);
        },
        (error: unknown) => {
            settled = true;
            if (!signal.aborted) on.failed(error instanceof Error && error.message ? error.message : null);
        },
    );
    return { abort: () => controller.abort() };
}

export interface UploadCallbacks {
    progress(percent: number): void;
    /** A 2xx: the response, parsed as JSON when it is JSON, else its text. */
    done(response: unknown): void;
    /** A status outside 2xx, or `null` when the request never got one (a network error). */
    failed(status: number | null): void;
}

/**
 * POST `file` to `url` under the form field `field`. `filename` is the name the request gives it —
 * the file's path in its folder when it came in one (#1704), so the server can rebuild the folder.
 * The returned request is the caller's to abort.
 */
export function sendFile(url: string, field: string, file: File, filename: string, on: UploadCallbacks): XMLHttpRequest {
    const xhr = new XMLHttpRequest();
    xhr.upload.onprogress = (e) => {
        if (e.lengthComputable) on.progress(Math.round((e.loaded / e.total) * 100));
    };
    xhr.onload = () => {
        if (xhr.status < 200 || xhr.status >= 300) { on.failed(xhr.status); return; }
        on.done(parseResponse(xhr.responseText));
    };
    xhr.onerror = () => on.failed(null);
    const body = new FormData();
    body.append(field, file, filename);
    xhr.open('POST', url);
    xhr.send(body);
    return xhr;
}

/** A response body: JSON when it parses as JSON, the text as it came otherwise. */
function parseResponse(text: string): unknown {
    try {
        return JSON.parse(text);
    } catch {
        // Not JSON: a server may answer with plain text or HTML, which is the response as it is.
        return text;
    }
}
