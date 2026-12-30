### `<pdx-code-editor>`

Edit source files with a continuous viewport, find and replace, undo and optional diagnostics.

Use `language` for lexical highlighting in JavaScript, TypeScript, SQL, Python
or JSON. Set `autoSuggest` with `complete(context, signal)` to open a list
at the caret as the user types. Use the end of `context.before` to identify
the receiver and filter your schema with `context.prefix`. Pass the signal to
remote lookups. Ctrl+Space requests suggestions explicitly. This is a provider
interface, not a bundled project type checker.

Use `::value` for short snippets and `:file` for large files. Create a file with `createCodeDocument(source)` from `@pdxui/ui/code-editor/document`. Pass the same object back to restore the selection and undo stack. A file owns its changes and takes precedence over value. Save with `file.serialize()`. The inner textarea contains only a scrolling window. Never read it for saving or validation.

Use `file.offset(line, column)` with one-based coordinates and `file.select(anchor, head)` with UTF-16 offsets on LF text. For incremental consumers, `@pdx-edit` supplies `$event.detail.edit` and `version`. Prefer the JSON Editor to edit a property tree. The Code Editor preserves raw text, even during invalid intermediate input.

Pass `:analyze` a function accepting `{ text, version }` and an AbortSignal and returning an array of `{ from, to, message }` or a promise. For an isolated worker, use `codeWorker` from `@pdxui/ui/code-editor/worker`. The worker posts one array per request. Keep source local unless the application authorizes sharing it. A language selects lexical colour hints. It does not evaluate the file.

Save this alongside the deployment example as `production.worker.ts`.

```ts
import type { CodeIssue, CodeSnapshot } from '@pdxui/ui/code-editor/document';

self.onmessage = ({ data }: MessageEvent<CodeSnapshot>) => {
    const issues: CodeIssue[] = [];
    const source = data.text;
    function report(key: string, message: string) {
        const name = source.indexOf('"' + key + '"');
        const colon = name < 0 ? -1 : source.indexOf(':', name);
        const start = colon < 0 ? 0 : colon + 1;
        const value = source.slice(start).trimStart();
        const from = source.length - value.length;
        const length = name < 0 ? 0 : value.split(/[,}\s]/, 1)[0].length;
        issues.push({ from, to: from + length, message });
    }
    try {
        const config = JSON.parse(source);
        if (!Number.isInteger(config?.replicas) || config.replicas < 2) report('replicas', 'Use at least two replicas.');
        if (config?.debug !== false) report('debug', 'Disable debug mode in production.');
    } catch {
        issues.push({ from: 0, to: 0, message: 'Complete the JSON to check this configuration.' });
    }
    self.postMessage(issues);
};
```

Use language="text" for a plain document. JSON and script colouring load separately. Ctrl+Space requests completions, Ctrl+Shift+Space requests a signature. Supply complete for application symbols and respect its cancellation signal. For analysis off the input thread use codeWorker.

| Prop | Attr | Type | Default | Notes |
|---|---|---|---|---|
| `file` | — | CodeDocument \| null | `null` | A shared document takes precedence over value. Edits publish patches without serializing the file. |
| `label` | `label` | string | `''` | Visible label text. |
| `height` | `height` | number | `320` |  |
| `language` | `language` | 'text' \| 'json' \| 'javascript' \| 'typescript' \| 'python' \| 'sql' \| 'pdx' \| 'html' \| 'css' | `'text'` | Lexical colour hints for visible lines. Does not run the source. |
| `readonly` | `readonly` | boolean | `false` | Makes the value read-only — visible but not editable. |
| `lineNumbers` | `linenumbers` | boolean | `true` |  |
| `analyze` | — | CodeAnalyzer \| null | `null` | Optional checks after a pause in editing. The signal aborts on changes or unmount. |
| `complete` | — | CodeCompletion \| null | `null` | Ctrl+Space suggestions, optionally supplied by the application. |
| `autoSuggest` | `autosuggest` | boolean | `false` | Open contextual completions as the user types. Ctrl+Space always works. |
| `value` | `value` | string | `''` | Short source text with two-way binding. For large files use file instead. |

**API (via `:ref`)**

| Call | Notes |
|---|---|
| `getDocument()` | Read the editor's current document and selection. |
| `goTo(line, column?)` | Move to a one-based line and column. |
| `focusEditor()` | Return keyboard focus to the current selection. |
| `undo()` | Restore the previous edit and its selection. |
| `redo()` | Reapply an undone edit. |

**Events:** `pdx-edit` → `detail: { edit: CodeEdit; version: number }` — Fired on `pdx-edit`.; `pdx-error` → `detail: { error: unknown }` — Fired when an error occurs.; `value-change` → `detail: { value: string }` — Fired when the component writes `value`. Does not bubble.

**Renders:** roles `alert` · `group` · `status`

**Slot:** `tools`

**Parts:** `[data-part="toolbar"]` — File label, application commands and editing controls.; `[data-part="viewport"]` — Continuous scroll area.; `[data-part="input"]` — Native editing surface for the visible lines.; `[data-part="gutter"]` — Line numbers.; `[data-part="status"]` — Position and go-to-line controls.; `[data-part="issues"]` — Navigable diagnostics from the application.

**Shapes:** `CodeIssue { from: number; to: number; message: string; severity?: 'error' | 'warning' | 'info' }` · `CodeEdit { from: number; to: number; insert: string }` · `CodeDocument { version: ReadonlySignal<number>; length: ReadonlySignal<number>; lineCount: ReadonlySignal<number>; selection: ReadonlySignal<CodeSelection>; lastEdit: ReadonlySignal<CodeEdit | null>; canUndo: ReadonlySignal<boolean>; canRedo: ReadonlySignal<boolean> }`


#### Examples

_From the component's demo, one per section. They illustrate the markup and the calls: `...` marks
code left out, and a script is the part that matters, not a whole file. The props and events they use
are checked against the manifest above._

**Edit a shipping rule** — Change the free shipping threshold or the standard fee. The checkout summary reads the JSON as data. Use Undo to compare prices, or Restore to load the original file.

```html
<pdx-code-editor label="shipping.json" language="json" ::value="rule" :height="168">
  @snippet tools() {
    <button type="button" @click="rule = initial">Restore</button>
  }
</pdx-code-editor>
<div class="actions">
  <strong>Basket · €65</strong>
  <output>{{ summary }}</output>
</div>
```

```js
const initial = '{\n  "freeFrom": 75,\n  "fee": 4.5\n}';
let rule = $signal(initial);
const summary = $derived(price(rule));
function price(value: string) {
  try {
    const data = JSON.parse(value);
    if (Number.isFinite(data?.fee) && data.fee >= 0 && Number.isFinite(data.freeFrom) && data.freeFrom >= 0) {
      return 65 >= data.freeFrom ? 'Free delivery' : 'Delivery · €' + data.fee.toFixed(2);
    }
    return 'Enter non-negative numbers for both settings.';
  } catch {
    return 'Complete the JSON to see the delivery price.';
  }
}
```

**Complete a function call**

```html
<p>At the end of the last line press Ctrl + Space. Choose with arrows and Enter. After the opening parenthesis, Ctrl + Shift + Space shows the signature. Escape closes suggestions.</p>
<div class="demo-row">
  <button type="button" class="pdx-outline" :aria-pressed="String(typed)" @click="typed = !typed">{{ typed ? 'Use JavaScript' : 'Use TypeScript' }}</button>
</div>
<pdx-code-editor :language="typed ? 'typescript' : 'javascript'" label="Freight" ::value="code" :height="190" />
```

```js
let typed = $signal(true);
let code = $signal('function freight(weight, rate) {\n  return weight * rate;\n}\n\nfre');
```

**Complete a field at the caret**

```html
<p>Type <code>order.</code> or <code>customer.</code> below. Continue typing to narrow the fields, then press Enter or Tab. Each object has a different schema.</p>
<pdx-code-editor language="typescript" label="Order lookup" auto-suggest :complete="fields" :height="180" />
<h3 class="pdx-txt-heading">Syntax by language</h3>
<label>Language
  <select class="pdx-input" ::value="choice">
    @for (names as name; track name) { <option :value="name">{{ name }}</option> }
  </select>
</label>
<pdx-code-editor :language="choice" label="Syntax sample" :value="samples[choice]" :height="168" />
```

```js
const samples: Record<string, string> = {
  sql: "SELECT customer, SUM(total) AS amount\nFROM orders\nWHERE status = 'paid'\nGROUP BY customer",
  python: 'def total(orders):\n    # Paid orders only\n    return sum(o.total for o in orders if o.paid)',
  json: '{\n  "total": 42,\n  "paid": true\n}',
  javascript: 'const total = orders.reduce((n, o) => n + o.total, 0);',
  typescript: 'interface Order { total: number; paid: boolean }',
};
const names = Object.keys(samples);
let choice = $signal('sql');
function fields({ before, prefix }: { before: string; prefix: string }) {
  const match = /\b(order|customer)\.\w*$/.exec(before);
  if (!match) return [];
  const labels = match[1] === 'order' ? ['total', 'status', 'customerId'] : ['name', 'address', 'email'];
  return labels.filter(label => label.startsWith(prefix)).map(label => ({ label, detail: match[1] }));
}
```

**Check deployment settings in a worker** — Select a diagnostic to jump to its value. Set replicas to at least 2 and turn debug off. Checks run locally after a pause. A new edit cancels the previous check.

```html
<pdx-code-editor label="production.json" language="json" ::value="config" :height="180" :analyze="validate"></pdx-code-editor>
<details>
  <summary>Worker source · production.worker.ts</summary>
  <pre class="pdx-txt-small">{{ workerSource }}</pre>
</details>
```

```js
import { codeWorker } from '@pdxui/ui/code-editor/worker';
import workerSource from './production.worker.ts?raw';

let config = $signal('{\n  "region": "eu-central",\n  "replicas": 1,\n  "debug": true\n}');
const validate = codeWorker(() => new Worker(new URL('./production.worker.ts', import.meta.url), { type: 'module' }));
```

**Navigate 50,000 lines** — Jump to the last row, edit it and undo. Find a symbol with Ctrl or Cmd + F. Select the line number in the status bar to navigate, or use Ctrl or Cmd + G. Tab leaves the editor.

```html
@if (source) {
  <div class="actions">
    <pdx-button variant="outline" @click="move(1)">First line</pdx-button>
    <pdx-button variant="outline" @click="move(25000)">Line 25,000</pdx-button>
    <pdx-button variant="outline" @click="move(source.lineCount())">Last line</pdx-button>
    <pdx-button variant="outline" @click="locked = !locked">{{ locked ? 'Enable editing' : 'Read only' }}</pdx-button>
    <span>{{ source.length() }} characters · Revision {{ source.version() }}</span>
  </div>
  <pdx-code-editor :ref="editor" label="catalog.ts" language="typescript" :file="source" :readonly="locked"></pdx-code-editor>
} @else {
  <pdx-button @click="open()">Load 50,000 lines</pdx-button>
}
```

```js
import { createCodeDocument, type CodeDocument } from '@pdxui/ui/code-editor/document';

let source = $signal<CodeDocument | null>(null);
let locked = $signal(false);
let editor = $signal<{ goTo(line: number): void } | null>(null);
function open() {
  source = createCodeDocument(Array.from({ length: 50000 }, (_, i) => 'const row' + i + ' = ' + i + ';').join('\n'));
}
function move(line: number) { editor?.goTo(line); }
```
