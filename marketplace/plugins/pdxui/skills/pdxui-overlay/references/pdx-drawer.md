### `<pdx-drawer>`

A panel that slides in from an edge.

| Prop | Attr | Type | Default | Notes |
|---|---|---|---|---|
| `position` | `position` | 'left' \| 'right' \| 'top' \| 'bottom' | `'right'` | Position: left, right (default), top, bottom |
| `size` | `size` | string | `'md'` | Size: sm (280px), md (380px), lg (520px), or ANY custom CSS width (e.g. "640px"). Open-ended on purpose → NOT declared as a closed enum. |
| `mode` | `mode` | 'overlay' \| 'push' | `'overlay'` | Mode: overlay (default), a modal dialog over the page; or push, a non-modal panel beside it — a named complementary region that traps no focus, hides nothing and locks no scroll, closed by Escape while the focus is inside it. |
| `closeOnBackdrop` | `closeonbackdrop` | boolean | `true` | Close on backdrop click |
| `closeOnEscape` | `closeonescape` | boolean | `true` | Close on Escape |
| `showClose` | `showclose` | boolean | `true` | Show close button in header |
| `resizable` | `resizable` | boolean | `false` | Show resize handle on edge |
| `label` | `label` | string | `''` | Label for screen readers |
| `loading` | `loading` | boolean | `false` | Show loading state |
| `open` | `open` | boolean | `false` | Whether it is open. |

**API (via `:ref`)**

| Call | Notes |
|---|---|
| `show()` | Shows it. |
| `close()` | Closes it. |
| `toggle()` | Toggles it open/closed. |
| `isOpen` _(read-only)_ | Read-only, via a ref: `el.isOpen`. |

**Events:** `open-change` → `detail: { value: boolean }` — Fired when the component writes `open`. Does not bubble.; `pdx-before-close` — Fired (cancelable) before the drawer closes itself; call preventDefault() to keep it open.

**Renders:** roles `complementary` · `dialog`

**Slot:** `header` — Title area at the top of the panel, beside the close button.; `footer` — Action area at the bottom of the panel (e.g. Save / Cancel).

**States:** `:state(open)` — Matched with `:state(open)`.; `:state(loading)` — Matched with `:state(loading)`.

**Parts:** `[data-part="root"]` — The element reached as `[data-part="root"]`.; `[data-part="backdrop"]` — The element reached as `[data-part="backdrop"]`.; `[data-part="header"]` — The element reached as `[data-part="header"]`.; `[data-part="close"]` — The element reached as `[data-part="close"]`.; `[data-part="body"]` — The element reached as `[data-part="body"]`.; `[data-part="footer"]` — The element reached as `[data-part="footer"]`.; `[data-part="resize"]` — The element reached as `[data-part="resize"]`.

**Tokens:** `--pdx-drawer-width`. Set one at `:root`, on a subtree, or on the element itself.


#### Examples

_From the component's demo, one per section. They illustrate the markup and the calls: `...` marks
code left out, and a script is the part that matters, not a whole file. The props and events they use
are checked against the manifest above._

**Positions** — 4 positions: left, right (default), top, bottom. Click to open, Escape or backdrop to close.

```html
<div class="btn-row">
  <pdx-button variant="outline" @click="openDrawer('right')">Right</pdx-button>
  <pdx-button variant="outline" @click="openDrawer('left')">Left</pdx-button>
  <pdx-button variant="outline" @click="openDrawer('top')">Top</pdx-button>
  <pdx-button variant="outline" @click="openDrawer('bottom')">Bottom</pdx-button>
</div>

<pdx-drawer ::open="drawerOpen" :position="drawerPos" label="Demo drawer">
  <span slot="header">Drawer — {{ drawerPos }}</span>
  <p>This drawer slides in from the <strong>{{ drawerPos }}</strong>.</p>
  <p class="pdx-txt-small pdx-ink-muted">Press Escape or click the backdrop to close. On mobile, swipe to dismiss.</p>
  <pdx-form-field label="Name" size="sm">
    <pdx-input placeholder="Enter your name"></pdx-input>
  </pdx-form-field>
  <span slot="footer">
    <pdx-button variant="ghost" size="sm" @click="closeDrawer">Cancel</pdx-button>
    <pdx-button variant="primary" size="sm" @click="closeDrawer">Save</pdx-button>
  </span>
</pdx-drawer>
```

```js
// Position drawer
let drawerOpen = $signal(false);

let drawerPos = $signal('right');

function openDrawer(pos) { drawerPos = pos; drawerOpen = true; }
function closeDrawer() { drawerOpen = false; }
```

**Sizes** — sm (280px), md (380px), lg (520px), or custom CSS value.

```html
<div class="btn-row">
  <pdx-button variant="outline" size="sm" @click="openSized('sm')">Small</pdx-button>
  <pdx-button variant="outline" size="sm" @click="openSized('md')">Medium</pdx-button>
  <pdx-button variant="outline" size="sm" @click="openSized('lg')">Large</pdx-button>
</div>

<pdx-drawer ::open="sizedOpen" :size="sizedSize" label="Sized drawer">
  <span slot="header">Size: {{ sizedSize }}</span>
  <p>This drawer is <strong>{{ sizedSize }}</strong> width.</p>
  <span slot="footer">
    <pdx-button variant="primary" size="sm" @click="closeSized">Close</pdx-button>
  </span>
</pdx-drawer>
```

```js
// Sized drawer
let sizedOpen = $signal(false);

let sizedSize = $signal('md');

function openSized(s) { sizedSize = s; sizedOpen = true; }
function closeSized() { sizedOpen = false; }
```

**Form Drawer** — Edit a local copy. Save Changes keeps the new profile. Cancel or Escape discards the draft.

```html
<pdx-button variant="primary" @click="openForm">Edit Profile</pdx-button>

<pdx-drawer ::open="formOpen" size="md" label="Edit Profile">
  <span slot="header">
    <pdx-icon name="user" size="sm"></pdx-icon> Edit Profile
  </span>
  <div class="form-stack">
    <pdx-form-field label="Full Name" size="sm">
      <pdx-input ::value="profile['fullName']" placeholder="Full name"></pdx-input>
    </pdx-form-field>
    <pdx-form-field label="Email" size="sm">
      <pdx-input type="email" ::value="profile['email']"></pdx-input>
    </pdx-form-field>
    <pdx-form-field label="Bio" size="sm">
      <pdx-textarea ::value="profile['bio']" placeholder="Tell us about yourself" rows="3"></pdx-textarea>
    </pdx-form-field>
    <pdx-form-field label="Role" size="sm">
      <pdx-input ::value="profile['role']" placeholder="Your role"></pdx-input>
    </pdx-form-field>
    <pdx-form-field label="Notifications" size="sm">
      <pdx-switch label="Email notifications" ::checked="profile['notify']"></pdx-switch>
    </pdx-form-field>
  </div>
  <span slot="footer">
    <pdx-button variant="ghost" size="sm" @click="formOpen = false">Cancel</pdx-button>
    <pdx-button variant="primary" size="sm" @click="saveForm">Save Changes</pdx-button>
  </span>
</pdx-drawer>
<output>{{ summary }}</output>
```

```js
import { createForm } from '@pdxui/core';

const profile = createForm({
  initialValues: { fullName: 'Alex Lee', email: 'alex@example.com', bio: '', role: 'Lead architect', notify: true },
});
let formOpen = $signal(false);
let summary = $signal('');

function openForm() {
  profile.reset();
  formOpen = true;
}

function saveForm() {
  const values = profile.getValues();
  profile.reset(values);
  summary = 'Saved ' + values.fullName;
  formOpen = false;
}
```

**Keyboard**

```html
<div class="shortcut-list">
  <div><kbd>Escape</kbd> Close drawer</div>
  <div><kbd>Tab</kbd> / <kbd>Shift+Tab</kbd> Cycle focus inside (trapped)</div>
  <div>Swipe toward the drawer's edge to dismiss (touch): from the inner edge of a side drawer, from the header of a top or bottom one</div>
</div>
```

