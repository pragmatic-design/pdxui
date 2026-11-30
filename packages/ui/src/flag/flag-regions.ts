// The regions pdx-flag has a flag for, read off the generated loader map (#1492): a flag `run flags`
// adds is in the list with no other edit. Loads no flag: the map's values are imports not yet called.

import { FLAG_LOADERS } from './flag-loaders';

/** Every region pdx-flag can draw, as the lower-case two-letter subtags it is keyed by, sorted. */
export function flagRegions(): string[] {
    return Object.keys(FLAG_LOADERS).sort();
}
