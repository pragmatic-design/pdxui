// Reading a response's body, one way for every caller: the HTTP client and restTransport (#1957).
//
// A 204 has no body, and neither has an empty response: reading either as JSON throws. A body that
// is not JSON — a proxy's HTML error page — is kept as text rather than lost.

import type { ResponseType } from './types';

/** The response's body as `type` asks: `undefined` for a 204 or an empty body; JSON falling back to text. */
export async function readResponseBody(response: Response, type: ResponseType = 'json'): Promise<unknown> {
    if (type === 'none' || response.status === 204) return undefined;
    // A stream is handed over unread; a refusal is read like any other, so its error carries the body.
    if (type === 'stream' && response.ok) return response.body;
    if (type === 'text') return response.text();
    if (type === 'blob') return response.blob();
    if (type === 'arrayBuffer') return response.arrayBuffer();

    // 'json' (default): attempt JSON, fallback to text
    const text = await response.text();
    if (!text) return undefined;
    try { return JSON.parse(text); }
    catch { return text; }
}
