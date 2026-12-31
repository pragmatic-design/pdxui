// Total local JS and CSS in gzip bytes, including the idle grid panels, form
// editors and catalogue. The route's initial payload is guarded separately in
// bundle-budget.spec.ts. The richer grid and form controls measured 250451 and
// 274859 bytes. Splitting local blob saves from file transfers brought those
// to 249255 and 273694 without delaying the first edit.
// Customers then measured 250127 (JS 206188 to 206929, CSS 43067 to 43198): the button's hit surface,
// which keeps a hovered or pressed button's resting area, and the long-press release listeners.
// Customers then measured 250531 in CI: a list row is built with less work for each binding, and
// replaced in bulk whatever its size, which core pays for in about 130 bytes on a page with a list.
// Customers 250800 → 251700 and tickets 275000 → 276200 (251,438 and 275,904 B here): the stylesheets
// with selectors a browser can file under a key, about 0.9 kB of selector lists for 0.80 to 0.91 of the style
// recalculation while a route loads (bundle-budget.spec.ts says how).
export const preparedBytes = { customers: 251700, tickets: 276200 } as const;
