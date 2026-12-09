// pdx-file-upload's request: one file POSTed as multipart form data, with its progress. The component
// keeps the list, the events and the strings; this is the XMLHttpRequest and nothing else.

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
