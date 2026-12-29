/** New client-side row key. randomUUID requires a secure context, getRandomValues does not. */
export function recordId(): string {
    return crypto.randomUUID?.() ?? crypto.getRandomValues(new Uint32Array(4)).join('-');
}
