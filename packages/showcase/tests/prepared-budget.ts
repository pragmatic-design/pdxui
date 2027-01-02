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
// Customers 251700 → 252300 and tickets 276200 → 276800 (251,997 and 276,469 B here, 252,025 and
// 276,503 on CI): the helper that loads a part on demand is a chunk of its own, 1,212 B, where it was
// 752 B inside the grid's chunk, now that the date picker loads its calendar and time picker through it
// too, and a module two separately loaded chunks share is a file. These routes load no date picker and
// pay that 0.55 kB; a route with a date field loads 7 kB less before it paints (bundle-budget.spec.ts).
// Customers 252300 → 252700 and tickets 276800 → 277200 (252,304 B here for customers): a block behind `@defer (viewport)` is in the viewport when its placeholder is, and its code is asked for at idle when the author wrote no prefetch (core's defer.ts): about 0.3 kB of core in every app with such a block.
// Customers 252700 → 253000 and tickets 277200 → 277600 (252,825 and 277,401 B here): V8's compile hint
// on the scripts these routes run as they start, one comment line each (bundle-budget.spec.ts says
// what it buys).
// Customers 253000 → 253100 (253,012 B here): core reads a float offset in px as it is, a pattern and a
// line, about 45 B, for 4 forced layouts an opening of a panel where there were 8, and none of the
// probe's for every frame an open panel follows a scroll (core's popover.ts).
// Tickets 277600 → 277700 (277,648 B on CI): a read of every row tells a page the backend capped from
// the whole result, and a copied cell is guarded once for both forms of the clipboard, a number left as
// a number: about 50 B on a route with a grid, for an export that no longer stops at the first hundred
// rows and a formula that is no longer pasted as written.
export const preparedBytes = { customers: 253100, tickets: 277700 } as const;
