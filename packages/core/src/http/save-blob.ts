/**
 * Save a Blob as a file the user has.
 *
 * The browser has no API for this: it takes an object URL, an anchor that must be IN the document
 * to be clickable in Firefox, a click, the removal, and `revokeObjectURL` — which is the step that
 * gets forgotten, and forgetting it holds the blob for the life of the document.
 *
 * Usage:
 *   const handle = downloadFile('/api/export/7');
 *   saveBlob(await handle.result, handle.filename() ?? 'export.csv');
 */
export function saveBlob(blob: Blob, filename: string): void {
    if (!filename) throw new Error('saveBlob needs a filename: the browser has no default, and an unnamed download lands as "download"');

    const url = URL.createObjectURL(blob);
    try {
        const a = document.createElement('a');
        a.href = url;
        a.download = filename;
        // Detached anchors do not open a download in Firefox.
        document.body.appendChild(a);
        try {
            a.click();
        } finally {
            a.remove();
        }
    } finally {
        URL.revokeObjectURL(url);
    }
}
