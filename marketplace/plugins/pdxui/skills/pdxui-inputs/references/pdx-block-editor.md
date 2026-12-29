### `<pdx-block-editor>`

Write articles with slash commands, reorder blocks by keyboard or drag, and save versioned documents.

Use `::value` for a small article. For long documents pass `:source` a stable `createBlockDocument(data)` from `@pdxui/ui/block-editor/document`. A source owns its edits. Save `article.snapshot()` explicitly. Never serialize the visible fields as the whole file. Only a page of blocks is mounted.

Version 2 has a `blocks` array. Use unique string or numeric IDs, a plain `text` and a `type` of text, heading, quote, bullet, task, code or image. A task requires boolean `checked`. An image stores an opaque `ref` and its caption. Resolve it in `@snippet media(ref)` from application data. Keep uploads separate. Rich Text uses a different, nested JSON model with inline marks.

Use `goTo(1)` on the component to reach the first block. Document commands use zero-based indices. Provide a `tools()` snippet for application actions. New edits, including undo and redo, emit `pdx-edit` with the revision and the caret block index. Handle `pdx-error` for invalid documents or loading failures.

| Prop | Attr | Type | Default | Notes |
|---|---|---|---|---|
| `source` | — | BlockDocument \| null | `null` | A shared document takes precedence over value. |
| `label` | `label` | string | `''` | Visible label text. |
| `readonly` | `readonly` | boolean | `false` | Makes the value read-only — visible but not editable. |
| `pageSize` | `pagesize` | number | `60` | Maximum number of mounted blocks on a page. |
| `value` | — | BlockData \| null | `null` | Short articles. Use source to avoid taking a snapshot on every edit of a long document. |

**API (via `:ref`)**

| Call | Notes |
|---|---|
| `getDocument()` | Current document including its own undo history. |
| `goTo(position)` | Show a block by its one-based position. |
| `insertBlock(content, index?)` | Insert a block at a zero-based index, defaulting to the end of the document. |
| `undo()` | Revert one edit and select its original range. |
| `redo()` | Reapply one edit and return to it. |

**Events:** `pdx-edit` → `detail: { revision: number; index: number }` — Fired on `pdx-edit`.; `pdx-error` → `detail: { error: unknown }` — Fired when an error occurs.; `value-change` → `detail: { value: BlockData | null }` — Fired when the component writes `value`. Does not bubble.

**Renders:** roles `alert` · `dialog` · `status`

**Slot:** `tools` — Application actions such as saving a draft.; `media` — Render an image from its opaque reference with a media(ref) snippet.

**Parts:** `[data-part="toolbar"]` — Document label, tools and history.; `[data-part="sheet"]` — Current page of blocks.; `[data-part="block"]` — One editable or preview row.; `[data-part="handle"]` — Drag or keyboard reorder button.; `[data-part="input"]` — Plain text area of a block.; `[data-part="asset"]` — Application-rendered media.; `[data-part="commands"]` — Contextual block commands.

**Shapes:** `BlockData { version: 2; blocks: readonly (BlockContent & { readonly id: BlockId })[] }` · `BlockRow { id: BlockId; content: ReadonlySignal<BlockContent> }` · `BlockDocument { rows: ReadonlySignal<readonly BlockRow[]>; revision: ReadonlySignal<number>; cursor: ReadonlySignal<BlockCursor>; canUndo: ReadonlySignal<boolean>; canRedo: ReadonlySignal<boolean> }`


#### Examples

_From the component's demo, one per section. They illustrate the markup and the calls: `...` marks
code left out, and a script is the part that matters, not a whole file. The props and events they use
are checked against the manifest above._

**Write a field note** — Write directly in the article. Press Enter to split a paragraph or Shift + Enter for a line break. Type / on the empty line to choose a block. Drag a grip or lift it with Space and use the arrows.

```html
<pdx-block-editor label="Field notes" ::value="draft"></pdx-block-editor>
<div class="actions">
  <output>Tasks complete · {{ completed }}</output>
  <pdx-button variant="outline" @click="save()">Save draft</pdx-button>
  <pdx-button variant="outline" :disabled="!saved" @click="restore()">Reopen saved draft</pdx-button>
</div>
@if (saved) {
  <details>
    <summary>Saved document · JSON</summary>
    <pre class="pdx-txt-small">{{ saved }}</pre>
  </details>
}
```

```js
import type { BlockData } from '@pdxui/ui/block-editor/document';
let draft = $signal<BlockData>({ version: 2, blocks: [
  { id: 'title', type: 'heading', text: 'The first ferry to Burano' },
  { id: 'opening', type: 'text', text: 'Before the shutters open, the lagoon is almost silent. We board at Fondamente Nove with a notebook and a thermos of coffee.' },
  { id: 'voice', type: 'quote', text: 'Look for the reflection first. The houses will still be there when the wind picks up.' },
  { id: 'photo', type: 'task', checked: true, text: 'Select the cover photograph' },
  { id: 'credit', type: 'task', checked: false, text: 'Confirm the interview credit' },
  { id: 'end', type: 'text', text: '' },
] });
let saved = $signal('');
function save() { saved = JSON.stringify(draft, null, 2); }
function restore() { if (saved) draft = JSON.parse(saved); }
const completed = $derived(draft.blocks.filter(block => block.type === 'task' && block.checked).length);
```

**Keep images in the asset library** — The document stores an asset ID and a caption. The application supplies the illustration. Take it offline, edit the caption and reconnect the library. Preview keeps the illustration with its caption.

```html
<pdx-block-editor label="Route guide" :source="article" :ref="editor">
  @snippet tools() {
    <button type="button" @click="append()">Add map</button>
  }
  @snippet media(ref) {
    @if (available && ref === 'lagoon-route') {
      <svg role="img" aria-label="Ferry route from Venice to Burano across the lagoon" viewBox="0 0 640 148" width="100%">
        <rect width="640" height="148" fill="var(--pdx-color-info-soft)" />
        <path d="M0 64L76 60L98 84L160 78L176 110L154 148H0Z M460 0L490 39L548 31L560 64L640 70V0Z M290 98L339 85L367 108L311 126Z" fill="var(--pdx-color-success-soft)" stroke="var(--pdx-color-success-ink)" />
        <path d="M98 84Q186 25 297 62T550 34" fill="none" stroke="var(--pdx-color-info-ink)" stroke-width="3" stroke-dasharray="6 6" />
        <circle cx="98" cy="84" r="6" fill="var(--pdx-color-info-ink)" />
        <circle cx="550" cy="34" r="6" fill="var(--pdx-color-info-ink)" />
        <text x="54" y="115" fill="var(--pdx-color-text)">Venice</text>
        <text x="519" y="93" fill="var(--pdx-color-text)">Burano</text>
      </svg>
    } @else {
      <p role="status">Map unavailable. The caption and reference are still saved.</p>
    }
  }
</pdx-block-editor>
<div class="actions">
  <pdx-button variant="outline" @click="available = !available">{{ available ? 'Disconnect library' : 'Reconnect library' }}</pdx-button>
  <span>Revision {{ article.revision() }}</span>
</div>
```

```js
import { createBlockDocument, type BlockContent } from '@pdxui/ui/block-editor/document';
const article = createBlockDocument({ version: 2, blocks: [
  { id: 1, type: 'heading', text: 'Crossing the lagoon' },
  { id: 2, type: 'image', ref: 'lagoon-route', text: 'From the north shore to the painted houses of Burano.' },
  { id: 3, type: 'bullet', text: 'Walk to the landing stage before sunrise.' },
  { id: 4, type: 'bullet', text: 'Keep the paper ticket until the last stop.' },
] });
let editor = $signal<{ insertBlock(content: BlockContent): void } | null>(null);
let available = $signal(true);
function append() { editor?.insertBlock({ type: 'image', ref: 'lagoon-route', text: '' }); }
```

**Migrate 10,000 notes** — Import a version 1 archive. Only 20 blocks are mounted per page. Jump to the last block and edit it. Save a version 2 snapshot and reopen it to check the last change.

```html
@if (archive) {
  <div class="actions">
    <pdx-button variant="outline" @click="editor?.goTo(archive.rows().length)">Last block</pdx-button>
    <pdx-button variant="outline" @click="locked = !locked">{{ locked ? 'Enable editing' : 'Read only' }}</pdx-button>
    <pdx-button variant="outline" @click="save()">Save archive</pdx-button>
    <pdx-button variant="outline" :disabled="!snapshot" @click="reopen()">Reopen archive</pdx-button>
    <output>Revision {{ archive.revision() }} · {{ snapshot.length }} saved characters</output>
  </div>
  <pdx-block-editor label="Trip archive" :source="archive" :page-size="20" :readonly="locked" :ref="editor"></pdx-block-editor>
} @else {
  <pdx-button @click="load()">Load 10,000 notes</pdx-button>
}
```

```js
import { createBlockDocument, type BlockDocument } from '@pdxui/ui/block-editor/document';
let archive = $signal<BlockDocument | null>(null);
let editor = $signal<{ goTo(position: number): void } | null>(null);
let snapshot = $signal('');
let locked = $signal(false);
function load() {
  archive = createBlockDocument({ version: 1, lines: Array.from({ length: 10000 }, (_, i) => 'Note ' + (i + 1) + ' · Venice lagoon survey') });
}
function save() { if (archive) snapshot = JSON.stringify(archive.snapshot()); }
function reopen() { if (snapshot) archive = createBlockDocument(JSON.parse(snapshot)); }
```

