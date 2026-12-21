// ── Embed ─────────────────────────────────────────────────────────
// A video from the allow-list of providers (#1872): an atom block holding the provider and the video's
// id, never an address. The view frames the provider's player (view/embed-view.ts); the value carries
// the provider's link marked `data-pdx-embed` (format/html.ts), which the parser reads back only from a
// link alone in its paragraph whose id is the provider's. A video is inserted from the toolbar's video
// popover, through insertEmbedBlock (commands/embed.ts).

import type { Extension } from '../state/plugin.js';

export const Embed: Extension = {
  name: 'embed',
  nodes: {
    embed: {
      group: 'block',
      leaf: true,
      atom: true,
      attrs: {
        provider: { default: '' },
        id: { default: '' },
      },
    },
  },
};
