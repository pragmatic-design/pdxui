// The runtime of `pdx-list`'s `virtual` (#1705), the one `@for … @virtual` compiles to. pdx-list imports
// this module only when `virtual` is set, so the first paint of a page whose lists are not virtual
// does not wait for it: statically imported, it added 5.2 KB gzip before the showcase's dashboard
// painted. From core's dist it still lands in the entry, because there it shares a chunk with code
// every app loads (#1802).
export { eachVirtual } from '@pdxui/core';
