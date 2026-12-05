### `<pdx-toast>`

Transient, stacked notifications.

| Prop | Attr | Type | Default | Notes |
|---|---|---|---|---|
| `swipeDirection` | `swipedirection` | string | `'auto'` | Which way a toast is swiped away on a touch screen: `auto` (toward the screen edge the stack sits on: right for a right stack, left for a left one, up for top-center, down for bottom-center), `left`, `right`, `up`, `down`, or `none`. |
| `position` | `position` | 'top-right' \| 'top-left' \| 'bottom-right' \| 'bottom-left' \| 'top-center' \| 'bottom-center' | `'top-right'` | Where the stack sits on the screen: top-right (the default), top-left, bottom-right, bottom-left, top-center or bottom-center. |

**Renders:** roles `alert` · `status`

**Parts:** `[data-part="root"]` — The element reached as `[data-part="root"]`.; `[data-part="toast"]` — The element reached as `[data-part="toast"]`.; `[data-part="icon"]` — The element reached as `[data-part="icon"]`.; `[data-part="title"]` — The element reached as `[data-part="title"]`.; `[data-part="message"]` — The element reached as `[data-part="message"]`.; `[data-part="action"]` — The element reached as `[data-part="action"]`.; `[data-part="close"]` — The element reached as `[data-part="close"]`.; `[data-part="progress"]` — The element reached as `[data-part="progress"]`.


#### Examples

_From the component's demo, one per section. They illustrate the markup and the calls: `...` marks
code left out, and a script is the part that matters, not a whole file. The props and events they use
are checked against the manifest above._

**Types** — 4 semantic types with auto-matched icons and colors. Each button wears its toast's colour.

```html
<div class="btn-row">
  <pdx-button variant="success" size="sm" @click="showSuccess">Success</pdx-button>
  <pdx-button variant="danger" size="sm" @click="showError">Error</pdx-button>
  <pdx-button variant="warning" size="sm" @click="showWarning">Warning</pdx-button>
  <pdx-button variant="info" size="sm" @click="showInfo">Info</pdx-button>
</div>
```

```js
import { toast } from '@pdxui/ui/toast';

function showSuccess() { toast.success('Changes saved successfully!'); }
function showError() { toast.error('Failed to connect to server.'); }
function showWarning() { toast.warning('Your session expires in 5 minutes.'); }
function showInfo() { toast.info('A new version is available.'); }
```

**Visual Variants** — 3 styles: filled (colored bg), bordered (left accent), minimal (neutral).

```html
<div class="btn-row">
  <pdx-button variant="outline" size="sm" @click="showFilled">Filled (default)</pdx-button>
  <pdx-button variant="outline" size="sm" @click="showBordered">Bordered</pdx-button>
  <pdx-button variant="outline" size="sm" @click="showMinimal">Minimal</pdx-button>
</div>
```

```js
import { toast } from '@pdxui/ui/toast';

function showFilled() { toast.success('Filled variant — colored background.'); }
function showBordered() { toast.success('Bordered variant — left accent border.', { variant: 'bordered' }); }
function showMinimal() { toast.success('Minimal variant — neutral style.', { variant: 'minimal' }); }
```

**Title + Description** — Add `title` for a bold heading above the message.

```html
<div class="btn-row">
  <pdx-button variant="primary" size="sm" @click="showRichSuccess">Rich Success</pdx-button>
  <pdx-button variant="danger" size="sm" @click="showRichError">Rich Error</pdx-button>
  <pdx-button variant="outline" size="sm" @click="showRichBordered">Rich Bordered</pdx-button>
</div>
```

```js
import { toast } from '@pdxui/ui/toast';

function showRichSuccess() { toast.success('Your changes have been saved to the database.', { title: 'Saved Successfully' }); }
function showRichError() { toast.error('The server returned a 500 error. Please try again later.', { title: 'Connection Failed' }); }
function showRichBordered() { toast.info('Click "Update" to install the latest version.', { title: 'Update Available', variant: 'bordered' }); }
```

**Sizes** — 3 sizes: compact, default, large. Affects padding, font size, icon size.

```html
<div class="btn-row">
  <pdx-button variant="outline" size="sm" @click="showCompact">Compact</pdx-button>
  <pdx-button variant="outline" size="sm" @click="showDefault">Default</pdx-button>
  <pdx-button variant="outline" size="sm" @click="showLargeSize">Large</pdx-button>
</div>
```

```js
import { toast } from '@pdxui/ui/toast';

function showCompact() { toast.success('Compact toast.', { size: 'compact' }); }
function showDefault() { toast.success('Default size toast.'); }
function showLargeSize() { toast.success('Large toast with more presence.', { size: 'large', title: 'Deployment Complete' }); }
```

**With Action** — Toast with an action button (e.g., Undo).

```html
<pdx-button variant="outline" size="sm" @click="showWithAction">Delete Item (with Undo)</pdx-button>
```

```js
import { toast } from '@pdxui/ui/toast';

function showWithAction() {
  toast.info('Item deleted.', { action: { label: 'Undo', onClick: () => toast.success('Item restored!') } });
}
```

**Custom Icon** — Override the default icon per type, or set `icon: null` for no icon.

```html
<div class="btn-row">
  <pdx-button variant="outline" size="sm" @click="showCustomIcon">Custom Icon (star)</pdx-button>
  <pdx-button variant="outline" size="sm" @click="showNoIcon">No Icon</pdx-button>
</div>
```

```js
import { toast } from '@pdxui/ui/toast';

function showCustomIcon() { toast.add({ message: 'Added to favorites!', type: 'success', icon: 'star' }); }
function showNoIcon() { toast.add({ message: 'A toast without any icon.', type: 'info', icon: null }); }
```

**Promise API** — `toast.promise()` — loading → success/error automatically.

```html
<div class="btn-row">
  <pdx-button variant="primary" size="sm" @click="showPromiseSuccess">Save (succeeds in 2s)</pdx-button>
  <pdx-button variant="danger" size="sm" @click="showPromiseFail">Save (fails in 2s)</pdx-button>
</div>
```

```js
import { toast } from '@pdxui/ui/toast';

function showPromiseSuccess() {
  const p = new Promise(r => setTimeout(r, 2000));
  toast.promise(p, { loading: 'Saving...', success: 'Saved!', error: 'Failed!' });
}

function showPromiseFail() {
  const p = new Promise((_, r) => setTimeout(() => r('err'), 2000));
  toast.promise(p, { loading: 'Saving...', success: 'Saved!', error: 'Connection failed.' });
}
```

**Persistent & Hover Pause**

```html
<div class="btn-row">
  <pdx-button variant="outline" size="sm" @click="showPersistent">Persistent (no auto-dismiss)</pdx-button>
  <pdx-button variant="outline" size="sm" @click="showLong">8s Toast (hover to pause)</pdx-button>
</div>
```

```js
import { toast } from '@pdxui/ui/toast';

function showPersistent() { toast.warning('Action required: verify your email.', { duration: 0 }); }
function showLong() { toast.info('This toast lasts 8 seconds. Hover to pause the progress bar.', { duration: 8000 }); }
```

