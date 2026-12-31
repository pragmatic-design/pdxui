### `<pdx-code-viewer>`

Read, search and copy highlighted code, compare files and call attention to specific lines.

| Prop | Attr | Type | Default | Notes |
|---|---|---|---|---|
| `value` | `value` | string | `''` | The current value. |
| `label` | `label` | string | `''` | Visible label text. |
| `language` | `language` | 'text' \| 'pdx' \| 'html' \| 'css' \| 'typescript' \| 'javascript' \| 'json' \| 'sql' \| 'python' | `'text'` |  |
| `files` | — | SourceFile[] | `[]` | Named files with value and optional language. A nonempty array takes precedence over value. |
| `lineNumbers` | `linenumbers` | boolean | `true` |  |
| `highlightLines` | `highlightlines` | string | `''` | Comma-separated line numbers and inclusive ranges, for example 1,4-7. |
| `wrap` | `wrap` | boolean | `false` |  |
| `copyable` | `copyable` | boolean | `true` |  |
| `expandable` | `expandable` | boolean | `true` |  |
| `searchable` | `searchable` | boolean | `false` |  |
| `tokenize` | — | Tokenizer \| null | `null` | Custom literal tokens for the current page. Takes precedence over language. |

**API (via `:ref`)**

| Call | Notes |
|---|---|
| `goTo(line)` | Show a one-based line in the selected file. |
| `selectFile(next)` | Select a file by its zero-based position and reset the search. |

**Events:** `pdx-error` → `detail: { error: unknown }` — Fired when an error occurs.; `pdx-file-change` → `detail: { index: number; name: string }` — Fired when the file changes.

**Renders:** roles `group` · `region` · `status`

**Slot:** `tools`

**Parts:** `[data-part="toolbar"]` — File selection and actions.; `[data-part="viewport"]` — Scrollable source area.; `[data-part="code"]` — Literal text and optional syntax tokens.

**Tokens:** `--pdx-code-viewer-height`. Set one at `:root`, on a subtree, or on the element itself.

**Shapes:** `SourceFile { name: string; value: string; language?: Language }`


#### Examples

_From the component's demo, one per section. They illustrate the markup and the calls: `...` marks
code left out, and a script is the part that matters, not a whole file. The props and events they use
are checked against the manifest above._

**Read a PDX component**

```html
<p>Follow the same counter through an HTML template, a reactive script and scoped CSS. Lines 2 and 6 connect the click handler to its state. Search for count or copy the complete file.</p>
<pdx-code-viewer language="pdx" label="Counter.pdx" :value="snippet" highlight-lines="2,6" searchable></pdx-code-viewer>
```

```js
const snippet = '<template>\n  <button @click="count++">{{ count }}</button>\n</template>\n\n<script>\nlet count = $signal(0);\n<\/script>\n\n<style scoped>\nbutton {\n  padding: var(--pdx-space-sm) 1rem;\n  border-radius: 0.5rem;\n}\n</style>';
```

**Inspect a shipping policy**

```html
<p>Switch between the implementation, the rate configuration and the reporting query. Each file has its own language. Copy always uses the selected file.</p>
<pdx-code-viewer :files="files" searchable wrap></pdx-code-viewer>
```

```js
const files = [
  { name: 'delivery.ts', language: 'typescript', value: "import policy from './rates.json';\n\nexport function fee(total: number) {\n  return total >= policy.freeFrom ? 0 : policy.fee;\n}" },
  { name: 'rates.json', language: 'json', value: '{\n  "freeFrom": 75,\n  "fee": 4.5\n}' },
  { name: 'orders.sql', language: 'sql', value: 'SELECT region, SUM(delivery_fee) AS revenue\nFROM orders\nGROUP BY region\nORDER BY revenue DESC;' },
];
```

**Find an entry in a deployment log**

```html
<p>Search for retry to jump to line 843. The viewer renders up to 250 lines at a time. Copy includes the entire log.</p>
<pdx-code-viewer label="deployment.log" :value="log" highlight-lines="842-844" searchable></pdx-code-viewer>
```

```js
const log = Array.from({ length: 1500 }, (_, i) => 'Upload ' + (i + 1) + ' · ' + (i === 842 ? 'Retry after connection loss' : 'Confirmed')).join('\n');
```
