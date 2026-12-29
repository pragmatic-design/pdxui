For a memory map use `appearance3d: { shape: 'glow', color: '#32c5ff', radius: 12 }`.
This uses a bright centre and fading halo in the existing shader. Keep labels
and types meaningful for search and keyboard navigation.

Use this tag for a spatial view of notes or agent memory. The initial map and the text list defer the WebGL renderer. Set `view="scene"` only when the user has asked for 3D. Switching away frees graphics resources. On context loss the component reports `@pdx-error` and returns to the list.

Pass `:nodes` and `:links`, independent `:source` and `:link-source` data sources, or a shared `:graph` from `createKnowledgeGraph` in `@pdxui/ui/knowledge-graph/model`. A shared graph owns selection. Configure `appearance3d` per node with `shape` (`sphere`, `point`, `star`, `diamond` or `square`), a six-digit hex `color` and a `radius` of 3 to 16 CSS pixels. Keep meaning in the node label and type for the list view. Filter to `kinds: ['provenance']` for citations. Choose a neighbourhood with `focus-id` and `:depth`. Use `@snippet detail(note)` to explain the selected record and keep restricted records off the client.
