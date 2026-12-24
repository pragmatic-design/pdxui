// Vite 6's client helper marks a stylesheet as seen before the link settles.
// A second import can then mount before CSS arrives. Even a failed link stays
// in the document and prevents a later @defer retry from requesting it.
// Only touch the known virtual helper, never an application's import code.
// Keep the original URL handling, CSP nonce and vite:preloadError dispatch.
export function shareStylesheetLoads(code: string): string | null {
    const seen = 'if (dep in seen) return;';
    const promise = 'return new Promise((res, rej) => {';
    const loaded = 'link.addEventListener("load", res);';
    const failure = '() => rej(new Error(`Unable to preload CSS for ${dep}`))';
    if (!code.includes('export const __vitePreload =') || !code.includes('seen[dep] = true;')
        || !code.includes('document.head.appendChild(link);')
        || ![seen, promise, loaded, failure].every(s => code.includes(s) && code.indexOf(s) === code.lastIndexOf(s))) return null;

    return code.replace(seen, 'if (dep in seen) return seen[dep];')
        .replace(promise, 'return seen[dep] = new Promise((res, rej) => {')
        .replace(loaded, 'link.addEventListener("load", () => { seen[dep] = true; res(); });')
        .replace(failure, '() => { delete seen[dep]; link.remove(); rej(new Error(`Unable to preload CSS for ${dep}`)); }');
}
