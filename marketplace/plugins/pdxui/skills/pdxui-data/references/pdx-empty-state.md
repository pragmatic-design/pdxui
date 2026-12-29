### `<pdx-empty-state>`

A friendly “nothing here yet”.

| Prop | Attr | Type | Default | Notes |
|---|---|---|---|---|
| `icon` | `icon` | string | `'inbox'` | Icon name |
| `title` | `title` | string | `''` | Title text. Empty: the empty-state.title component string, «No data». |
| `description` | `description` | string | `''` | Description text |
| `actionLabel` | `actionlabel` | string | `''` | Action button label (empty = no button) |
| `iconSize` | `iconsize` | number | `48` | Icon size |
| `headingLevel` | `headinglevel` | number | `3` | The title's heading level (1-6). Default 3: an empty state usually sits in a section whose own heading is level 2. |

**Events:** `pdx-action` — The action button was pressed.

**Renders:** roles `heading`

**Parts:** `[data-part="icon"]` — The icon above the title.; `[data-part="title"]` — The title, `role="heading"`.; `[data-part="description"]` — The description under the title.; `[data-part="action"]` — The action button, when `actionLabel` is set.


#### Examples

_From the component's demo, one per section. They illustrate the markup and the calls: `...` marks
code left out, and a script is the part that matters, not a whole file. The props and events they use
are checked against the manifest above._

**Basic**

```html
<div class="demo-container">
  <pdx-empty-state icon="inbox" title="No messages" description="Your inbox is empty. New messages will appear here."></pdx-empty-state>
</div>
```

**With Action Button**

```html
<div class="demo-container">
  @if (created) {
    <div class="demo-row">
      <strong>Untitled document</strong>
      <pdx-button variant="outline" @click="created = false">Remove</pdx-button>
    </div>
  } @else {
    <pdx-empty-state icon="file-plus" title="No documents" description="Get started by creating your first document."
      action-label="Create Document" @pdx-action="created = true"></pdx-empty-state>
  }
</div>
```

```js
let created = $signal(false);
```

**Search — No Results**

```html
<div class="demo-container">
  <pdx-empty-state icon="search" title="No results found" description="Try adjusting your search or filter criteria."></pdx-empty-state>
</div>
```

**Error State**

```html
<div class="demo-container">
  @if (failed) {
    <pdx-empty-state icon="alert-triangle" title="Documents unavailable" description="The connection was interrupted."
      action-label="Retry" @pdx-action="failed = false"></pdx-empty-state>
  } @else {
    <ul><li>Meeting notes</li><li>Launch checklist</li></ul>
    <pdx-button variant="ghost" @click="failed = true">Simulate interruption</pdx-button>
  }
</div>
```

```js
let failed = $signal(true);
```

