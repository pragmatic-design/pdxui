// Total local JS and CSS in gzip bytes, including the idle grid panels, form
// editors and catalogue. The route's initial payload is guarded separately in
// bundle-budget.spec.ts. The richer grid and form controls measured 250451 and
// 274859 bytes. Splitting local blob saves from file transfers brought those
// to 249255 and 273694 without delaying the first edit.
// Customers then measured 250127 (JS 206188 to 206929, CSS 43067 to 43198): the button's hit surface,
// which keeps a hovered or pressed button's resting area, and the long-press release listeners.
// Customers then measured 250531 in CI: a list row is built with less work for each binding, and
// replaced in bulk whatever its size, which core pays for in about 130 bytes on a page with a list.
export const preparedBytes = { customers: 250800, tickets: 275000 } as const;
