### `<pdx-diff-viewer>`

Review source changes side by side or inline, search both versions and open a discussion on any line.

Use `:original` and `:modified` for two plain strings. For several files pass `:files` with unique `{ path, before, after }` records and bind `::file` to the active path. Use `layout="auto"` for narrow containers. Split and unified are explicit alternatives.

Use `@snippet discussion(line)` for a selected line and `@snippet tools()` for actions. Handle `pdx-line` or read `selection`. Store review notes outside the viewer by revision pair, path, side and one-based line. Call `goTo('after', 12)` on the active file to reveal a line, even under a fold. It returns false for an invalid target.

The viewer pages display rows, not input data. To move comparison off the main thread, import `compareText` from `@pdxui/ui/diff-viewer/model` in a worker or on the server. Bind its result to `:source`, which takes priority over files and strings. Set whitespace options at comparison time. A coarse result can group unchanged lines into a replacement.

Pass scriptTokens from @pdxui/ui/code-editor/color or jsonTokens from @pdxui/ui/code-editor/json-color as tokenize. Omit the hook for plain text. Keep offsets relative to the original line.

| Prop | Attr | Type | Default | Notes |
|---|---|---|---|---|
| `label` | `label` | string | `''` | Visible label text. |
| `tokenize` | — | Tokenizer \| null | `null` | Optional literal runs for the visible rows. Import scriptTokens or jsonTokens only when needed. |
| `original` | `original` | string | `''` |  |
| `modified` | `modified` | string | `''` |  |
| `source` | — | TextDiff \| null | `null` | A precomputed comparison from a server or worker takes precedence over files and strings. |
| `files` | — | DiffFile[] | `[]` | Only the file being reviewed is compared. Use unique paths. |
| `context` | `context` | number | `3` |  |
| `pageSize` | `pagesize` | number | `80` | Maximum number of display rows per page, including folds. |
| `file` | `file` | string | `''` | Path of the active file. An empty path selects the first. |
| `layout` | `layout` | string | `'auto'` | auto responds to the width of the component. Use split or unified to override. |
| `ignoreWhitespace` | `ignorewhitespace` | boolean | `false` |  |

**API (via `:ref`)**

| Call | Notes |
|---|---|
| `goTo(side, line)` | Reveal a line in the original or updated file, including lines under a fold. |
| `nextChange()` | Select the next change, wrapping at the end of the file. |
| `previousChange()` | Select the previous change, wrapping at the start of the file. |
| `selection` _(read-only)_ | Read-only, via a ref: `el.selection`. |

**Events:** `file-change` → `detail: { value: string }` — Fired when the component writes `file`. Does not bubble.; `ignore-whitespace-change` → `detail: { value: boolean }` — Fired when the component writes `ignoreWhitespace`. Does not bubble.; `layout-change` → `detail: { value: string }` — Fired when the component writes `layout`. Does not bubble.; `pdx-line` → `detail: ReviewLine` — Fired on `pdx-line`.

**Renders:** roles `code` · `group` · `status`

**Slot:** `tools`; `discussion`

**Parts:** `[data-part="toolbar"]` — File, change counts, layout and search.; `[data-part="navigation"]` — Context, whitespace and change navigation.; `[data-part="sheet"]` — Current slice of the comparison.; `[data-part="row"]` — A single display row.; `[data-part="fold"]` — Expand an omitted run of unchanged lines.; `[data-part="empty"]` — Message for an unchanged file.

**Shapes:** `TextDiff { before: readonly string[]; after: readonly string[]; changes: readonly LineChange[]; removed: number; added: number; coarse: boolean }` · `DiffFile { path: string; before: string; after: string }` · `ReviewLine { side: DiffSide; line: number; path: string; text: string }`


#### Examples

_From the component's demo, one per section. They illustrate the markup and the calls: `...` marks
code left out, and a script is the part that matters, not a whole file. The props and events they use
are checked against the manifest above._

**Review a pricing change** — Compare the weekend fare with the original. Choose a line number, then use the arrows to move or N and P to jump between changes. Switch layouts to follow the same line. The code colours come from the same tokenizer as Code Editor. The stronger highlight marks changed characters.

```html
<pdx-diff-viewer :tokenize="scriptTokens" label="src/ferry/fare.ts" :original="original" :modified="updated" :context="2"></pdx-diff-viewer>
```

```js
import { scriptTokens } from '@pdxui/ui/code-editor/color';
const original = `export function fare(passengers, weekend) {
  const ticket = 18;
  const subtotal = passengers * ticket;
  const service = 3;
  const total = subtotal + service;
  return total;
}
`;
const updated = `export function fare(passengers, weekend) {
  const ticket = weekend ? 21 : 18;
  const subtotal = passengers * ticket;
  const service = 3;
  const total = subtotal + service;
  if (passengers >= 6) return total * 0.9;
  return total;
}
`;
```

**Discuss a line across files** — Select a line number to leave a review note. Switch between the route and its test. Notes stay local to this example, keyed by file, side and line.

```html
<pdx-diff-viewer :files="patch" ::file="file" layout="unified">
  @snippet discussion(line) {
    <div class="discussion" dir="auto">
      <strong>{{ line.path }} · {{ line.side }} · {{ line.line }}</strong>
      @if (notes[key(line)]) {
        <p>{{ notes[key(line)] }}</p>
        <pdx-button variant="outline" @click="resolve(line)">Resolve</pdx-button>
      } @else {
        <input aria-label="Review note" placeholder="Leave a note" :value="drafts[key(line)] || ''" @input="draft(line, $event)" />
        <pdx-button :disabled="!drafts[key(line)]?.trim()" @click="post(line)">Add note</pdx-button>
      }
    </div>
  }
</pdx-diff-viewer>
<output class="pdx-txt-small">{{ file }} · Open notes {{ Object.keys(notes).length }}</output>
```

```js
const patch = [
  { path: 'src/route.ts', before: 'const stop = "Murano";\n  const seats = 20;\nexport { stop, seats };\n', after: 'const stop = "Burano";\nconst seats = 20;\nexport { stop, seats };\n' },
  { path: 'tests/route.test.ts', before: 'expect(stop).toBe("Murano");\n', after: 'expect(stop).toBe("Burano");\nexpect(seats).toBe(20);\n' },
];
let file = $signal(patch[0].path);
let drafts = $signal<Record<string, string>>({});
let notes = $signal<Record<string, string>>({});
type Line = { path: string; side: string; line: number };
function key(line: Line) { return JSON.stringify([line.path, line.side, line.line]); }
function draft(line: Line, e: Event) { drafts = { ...drafts, [key(line)]: (e.target as HTMLInputElement).value }; }
function post(line: Line) {
  const id = key(line);
  notes = { ...notes, [id]: drafts[id].trim() };
  drafts = { ...drafts, [id]: '' };
}
function resolve(line: Line) {
  const copy = { ...notes };
  delete copy[key(line)];
  notes = copy;
}
```

**Inspect a 50,000-line export** — Load a precomputed comparison. Only the current page is mounted. Search for Canal 30500 or jump directly to a line hidden in the unchanged middle.

```html
@if (result) {
  <div class="actions">
    <pdx-button variant="outline" @click="viewer?.goTo('after', 30500)">Open line 30,500</pdx-button>
    <pdx-button variant="outline" @click="result = null">Close comparison</pdx-button>
    <output>{{ result.changes.length }} changes</output>
  </div>
  <pdx-diff-viewer label="routes.csv" :source="result" :ref="viewer" :page-size="36"></pdx-diff-viewer>
} @else {
  <pdx-button @click="load()">Compare 50,000 lines</pdx-button>
}
```

```js
import { compareText, type TextDiff } from '@pdxui/ui/diff-viewer/model';
let result = $signal<TextDiff | null>(null);
let viewer = $signal<{ goTo(side: string, line: number): boolean } | null>(null);
function load() {
  const lines = Array.from({ length: 50000 }, (_, i) => (i + 1) + ',Canal ' + (i + 1) + ',open');
  const before = lines.join('\n');
  lines[19] = '20,Canal 20,closed';
  lines[14000] = '14001,Canal 14001,seasonal';
  lines[49999] = '50000,Canal 50000,closed';
  result = compareText(before, lines.join('\n'));
}
```

