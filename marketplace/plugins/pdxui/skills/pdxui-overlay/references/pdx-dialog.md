### `<pdx-dialog>`

A modal window with focus trap.

| Prop | Attr | Type | Default | Notes |
|---|---|---|---|---|
| `title` | `title` | string | `''` | The dialog heading. |
| `closeOnBackdrop` | `closeonbackdrop` | boolean | `true` | Close when the backdrop is clicked. |
| `closeOnEscape` | `closeonescape` | boolean | `true` | Close when the Escape key is pressed. |
| `showClose` | `showclose` | boolean | `true` | Shows the close (×) button. |
| `initialfocus` | `initialfocus` | string | `''` | Selector of the element to focus on open. |
| `preventClose` | `preventclose` | boolean | `false` | Blocks all dismiss paths (must close programmatically). |
| `loading` | `loading` | boolean | `false` | Show loading state |
| `modal` | `modal` | boolean | `true` | `false`: a window beside the page, with no backdrop and no focus trap; Escape closes it when focus is inside. |
| `draggable` | `draggable` | boolean | `false` | The header moves the dialog, held in the viewport; the arrows move it when the panel has focus. Off under 768 px. |
| `resizable` | `resizable` | boolean | `false` | Its edges and corners resize the dialog, held in the viewport; Alt+arrows too. Off under 768 px. |
| `position` | — | 'center' \| { x: number; y: number } | `'center'` | Where a draggable or resizable dialog opens: `center`, or `{ x, y }` in the viewport. |
| `stateKey` | `statekey` | string | `''` | Keeps where a draggable or resizable dialog was moved and sized in localStorage, under this key. |
| `size` | `size` | 'md' \| 'sm' \| 'lg' \| 'xl' \| 'full' | `'md'` | sm, md (the default), lg, xl or full. |
| `open` | `open` | boolean | `false` | Whether it is open. |

**API (via `:ref`)**

| Call | Notes |
|---|---|
| `show()` | Shows it. |
| `close()` | Closes it. |
| `toggle()` | Toggles it open/closed. |
| `isOpen` _(read-only)_ | Read-only, via a ref: `el.isOpen`. |

**Events:** `open-change` → `detail: { value: boolean }` — Fired when the component writes `open`. Does not bubble.; `pdx-before-close` — Fired (cancelable) before closing; call preventDefault() to block it.

**Renders:** roles `dialog`

**Slot:** `footer` — Action area at the bottom (e.g. Confirm/Cancel); hidden automatically when empty.

**States:** `:state(open)` — Matched with `:state(open)`.; `:state(loading)` — Matched with `:state(loading)`.; `:state(scroll-top)` — Matched with `:state(scroll-top)`.; `:state(scroll-bottom)` — Matched with `:state(scroll-bottom)`.; `:state(modeless)` — Matched with `:state(modeless)`.; `:state(placed)` — Matched with `:state(placed)`.; `:state(sized)` — Matched with `:state(sized)`.; `:state(draggable)` — Matched with `:state(draggable)`.

**Parts:** `[data-part="root"]` — The element reached as `[data-part="root"]`.; `[data-part="backdrop"]` — The element reached as `[data-part="backdrop"]`.; `[data-part="header"]` — The element reached as `[data-part="header"]`.; `[data-part="close"]` — The element reached as `[data-part="close"]`.; `[data-part="body"]` — The element reached as `[data-part="body"]`.; `[data-part="footer"]` — The element reached as `[data-part="footer"]`.

**Tokens:** `--pdx-dialog-footer-height` (default `auto`); `--pdx-dialog-header-height` (default `auto`); `--pdx-dialog-width-lg` (default `640px`); `--pdx-dialog-width-md` (default `480px`); `--pdx-dialog-width-sm` (default `360px`); `--pdx-dialog-width-xl` (default `800px`). Set one at `:root`, on a subtree, or on the element itself.


#### Examples

_From the component's demo, one per section. They illustrate the markup and the calls: `...` marks
code left out, and a script is the part that matters, not a whole file. The props and events they use
are checked against the manifest above._

**Basic** — Simple informational dialog with title and close button.

```html
<div class="btn-row">
  <pdx-button variant="primary" size="sm" @click="openBasic">Open Dialog</pdx-button>
</div>
<pdx-dialog ::open="basicOpen" title="Welcome">
  <p>This is a simple dialog with a title and close button. Click the backdrop or press Escape to close.</p>
</pdx-dialog>
```

```js
let basicOpen = $signal(false);

function openBasic() { basicOpen = true; }
```

**Sizes** — 5 sizes: sm (360px), md (480px, default), lg (640px), xl (800px), full.

```html
<div class="btn-row">
  <pdx-button variant="outline" size="sm" @click="openSize" data-size="sm">Small</pdx-button>
  <pdx-button variant="outline" size="sm" @click="openSize" data-size="md">Medium</pdx-button>
  <pdx-button variant="outline" size="sm" @click="openSize" data-size="lg">Large</pdx-button>
  <pdx-button variant="outline" size="sm" @click="openSize" data-size="xl">X-Large</pdx-button>
  <pdx-button variant="outline" size="sm" @click="openSize" data-size="full">Full</pdx-button>
</div>
<pdx-dialog ::open="sizeOpen" :title="sizeTitle" :size="currentSize">
  <p>This dialog uses the <strong>{{ currentSize }}</strong> size variant.</p>
  <p class="pdx-txt-small pdx-ink-muted" style="margin-top: var(--pdx-space-sm)">
    Resize your browser to see how the dialog adapts responsively.
  </p>
</pdx-dialog>
```

```js
let sizeOpen = $signal(false);
let currentSize = $signal('md');
const sizeTitle = $derived('Dialog — ' + currentSize);

function openSize(e) {
  currentSize = e.currentTarget.dataset.size || 'md';
  sizeOpen = true;
}
```

**With Footer Actions** — Footer slot for action buttons — confirm/cancel pattern.

```html
<div class="btn-row">
  <pdx-button variant="primary" size="sm" @click="openFooter">Edit Profile</pdx-button>
</div>
<pdx-dialog ::open="footerOpen" title="Edit Profile" size="md">
  <div class="form-fields">
    <label class="pdx-txt-small pdx-ink-muted">Full Name</label>
    <input type="text" class="pdx-input" value="Jane Smith" />
    <label class="pdx-txt-small pdx-ink-muted">Email</label>
    <input type="email" class="pdx-input" value="jane@example.com" />
    <label class="pdx-txt-small pdx-ink-muted">Bio</label>
    <textarea class="pdx-input" rows="3">Software engineer passionate about UI.</textarea>
  </div>
  <span slot="footer">
    <pdx-button variant="ghost" size="sm" @click="closeFooter">Cancel</pdx-button>
    <pdx-button variant="primary" size="sm" @click="closeFooter">Save Changes</pdx-button>
  </span>
</pdx-dialog>
```

```js
let footerOpen = $signal(false);

function openFooter() { footerOpen = true; }
function closeFooter() { footerOpen = false; }
```

**Scrollable Content** — Long content scrolls within the body — header and footer stay fixed. Scroll shadows appear at edges.

```html
<pdx-button variant="outline" size="sm" @click="openScroll">Open Scrollable</pdx-button>
<pdx-dialog ::open="scrollOpen" title="Terms of Service" size="md">
  <div class="long-content">
    <h3>1. Acceptance of Terms</h3>
    <p>By accessing and using this service, you accept and agree to be bound by the terms and provision of this agreement. In addition, when using this service, you shall be subject to any posted guidelines or rules applicable to such services.</p>
    <h3>2. Description of Service</h3>
    <p>The service provides users with access to a collection of resources, including various communications tools, forums, shopping services, search services, and personalized content.</p>
    <h3>3. Registration Obligations</h3>
    <p>In consideration of your use of the service, you agree to: (a) provide true, accurate, current and complete information about yourself as prompted by the registration form, and (b) maintain and promptly update the registration data to keep it true, accurate, current and complete.</p>
    <h3>4. Privacy Policy</h3>
    <p>Registration data and certain other information about you are subject to our applicable privacy policy. For more information, see our full privacy policy.</p>
    <h3>5. Member Conduct</h3>
    <p>You understand that all information, data, text, software, music, sound, photographs, graphics, video, messages, tags, or other materials, whether publicly posted or privately transmitted, are the sole responsibility of the person from whom such content originated.</p>
    <h3>6. Content Submitted</h3>
    <p>The service does not claim ownership of content you submit or make available for inclusion on the service. However, with respect to content you submit or make available for inclusion on publicly accessible areas, you grant the following worldwide, royalty-free and non-exclusive license(s).</p>
    <h3>7. Indemnity</h3>
    <p>You agree to indemnify and hold the service and its subsidiaries, affiliates, officers, agents, employees, partners and licensors harmless from any claim or demand, including reasonable attorneys' fees, made by any third party due to or arising out of content you submit.</p>
    <h3>8. Modifications to Service</h3>
    <p>The service reserves the right at any time and from time to time to modify or discontinue, temporarily or permanently, the service (or any part thereof) with or without notice.</p>
  </div>
  <span slot="footer">
    <pdx-button variant="ghost" size="sm" @click="closeScroll">Decline</pdx-button>
    <pdx-button variant="primary" size="sm" @click="closeScroll">I Agree</pdx-button>
  </span>
</pdx-dialog>
```

```js
let scrollOpen = $signal(false);

function openScroll() { scrollOpen = true; }
function closeScroll() { scrollOpen = false; }
```

**Prevent Close** — Use `prevent-close` to intercept close attempts. Useful for unsaved changes confirmation.

```html
<pdx-button variant="warning" size="sm" @click="openPrevent">Edit with Unsaved Warning</pdx-button>
<pdx-dialog ::open="preventOpen" title="Edit Document" size="md" prevent-close @pdx-before-close="onBeforeClose">
  <p>Try closing this dialog — you'll be asked in the page first, because <code>prevent-close</code> is enabled.</p>
  <div style="margin-top: var(--pdx-space-md)">
    <label class="pdx-txt-small pdx-ink-muted">Document Title</label>
    <input type="text" class="pdx-input" value="My Important Document" />
  </div>
  <span slot="footer">
    <pdx-button variant="ghost" size="sm" @click="closePrevent">Discard</pdx-button>
    <pdx-button variant="primary" size="sm" @click="closePrevent">Save &amp; Close</pdx-button>
  </span>
</pdx-dialog>
<!-- Draws the dialog.confirm() question. An app mounts one, once, in its shell. -->
<pdx-overlay-outlet></pdx-overlay-outlet>
```

```js
import { dialog } from '@pdxui/ui/dialog';

let preventOpen = $signal(false);

function openPrevent() { preventOpen = true; }
function closePrevent() { preventOpen = false; }

// prevent-close already blocks Escape, the backdrop and the close button; the event says a close
// was attempted. Ask in the page, never with window.confirm: the browser's modal stops automated
// browsers and cannot be translated or themed.
async function onBeforeClose() {
  const leave = await dialog.confirm({
    title: 'Discard changes?',
    message: 'You have unsaved changes. Leave without saving them?',
    confirmLabel: 'Leave',
    cancelLabel: 'Stay',
    variant: 'danger',
  });
  if (leave) preventOpen = false;
}
```

**No Close Button** — Hide close button with `show-close="false"`. User must use footer actions.

```html
<pdx-button variant="outline" size="sm" @click="openNoClose">Open Required Action</pdx-button>
<pdx-dialog :open="noCloseOpen" title="Session Expired" size="sm" :show-close="false" :close-on-backdrop="false" :close-on-escape="false">
  <p>Your session has expired. Please log in again to continue.</p>
  <span slot="footer">
    <pdx-button variant="primary" size="sm" @click="closeNoClose">Log In</pdx-button>
  </span>
</pdx-dialog>
```

```js
let noCloseOpen = $signal(false);

function openNoClose() { noCloseOpen = true; }
function closeNoClose() { noCloseOpen = false; }
```

**Nested Dialogs** — Dialogs stack via overlayStack — each gets a higher z-index. Escape closes only the topmost.

```html
<pdx-button variant="outline" size="sm" @click="openNested1">Open First Dialog</pdx-button>
<pdx-dialog ::open="nested1Open" title="First Dialog" size="lg">
  <p>This is the first dialog. Click below to open a nested one on top.</p>
  <div style="margin-top: var(--pdx-space-md)">
    <pdx-button variant="primary" size="sm" @click="openNested2">Open Nested Dialog</pdx-button>
  </div>
</pdx-dialog>
<pdx-dialog ::open="nested2Open" title="Nested Dialog" size="sm">
  <p>This nested dialog sits on top. Press Escape — only this one closes.</p>
  <span slot="footer">
    <pdx-button variant="primary" size="sm" @click="closeNested2">Close Nested</pdx-button>
  </span>
</pdx-dialog>
```

```js
let nested1Open = $signal(false);
let nested2Open = $signal(false);

function openNested1() { nested1Open = true; }
function openNested2() { nested2Open = true; }
function closeNested2() { nested2Open = false; }
```

**Initial Focus** — Control which element receives focus when the dialog opens via `initial-focus` selector.

```html
<pdx-button variant="outline" size="sm" @click="openFocus">Open (focus on email)</pdx-button>
<pdx-dialog ::open="focusOpen" title="Login" size="sm" :initialfocus="focusSelector">
  <div class="form-fields">
    <label class="pdx-txt-small pdx-ink-muted">Username
      <input type="text" class="pdx-input" placeholder="username" />
    </label>
    <label class="pdx-txt-small pdx-ink-muted">Email
      <input type="email" class="pdx-input focus-email" placeholder="email@example.com" />
    </label>
  </div>
  <span slot="footer">
    <pdx-button variant="ghost" size="sm" @click="closeFocus">Cancel</pdx-button>
    <pdx-button variant="primary" size="sm" @click="closeFocus">Login</pdx-button>
  </span>
</pdx-dialog>
```

```js
let focusOpen = $signal(false);
const focusSelector = '.focus-email';

function openFocus() { focusOpen = true; }
function closeFocus() { focusOpen = false; }
```

**Two windows beside a delivery** — Open Notes and start a draft. Open Tools to add the delivery time, then save the note. Both windows leave the order page usable. Click or focus a window to bring it forward.

```html
<div class="btn-row">
  <pdx-button variant="primary" size="sm" @click="notesOpen = true">Open notes</pdx-button>
  <pdx-button variant="outline" size="sm" @click="paletteOpen = true">Open tools</pdx-button>
</div>
<output class="pdx-txt-small">Order 187 · {{ saved || 'No saved note' }}</output>
<p class="pdx-txt-small pdx-ink-muted">Drag a title to move a window. Resize Notes by its edges. With the panel focused, use arrows to move and Alt + arrows to resize. Below 768 px the windows dock at the bottom. Widen the page to restore their positions.</p>
<pdx-dialog ::open="notesOpen" title="Notes" size="sm" modal="false" draggable resizable state-key="showcase-notes">
  <label>Delivery instructions
    <textarea class="pdx-input" rows="4" ::value="draft"></textarea>
  </label>
  <pdx-button slot="footer" size="sm" :disabled="!draft.trim()" @click="save()">Save note</pdx-button>
</pdx-dialog>
<pdx-dialog ::open="paletteOpen" title="Tools" size="sm" modal="false" draggable :position="{ x: 48, y: 120 }">
  <p class="pdx-txt-small pdx-ink-muted">Insert a detail from order 187 into your draft.</p>
  <div class="btn-row">
    <pdx-button size="sm" @click="insert('Delivery by 16:00.')">Add delivery time</pdx-button>
    <pdx-button size="sm" variant="outline" @click="insert('Use gate B.')">Add entrance</pdx-button>
  </div>
</pdx-dialog>
```

```js
let notesOpen = $signal(false);
let paletteOpen = $signal(false);
let draft = $signal('');
let saved = $signal('');

function insert(detail: string) {
  draft = (draft.trim() + ' ' + detail).trim();
  notesOpen = true;
}

function save() {
  saved = draft.trim();
  notesOpen = false;
}
```

**Declarative + Programmatic Mix** — A declarative `<pdx-dialog>` with a programmatic `dialog.confirm()` on top.

```html
<div class="demo-row">
  <pdx-button variant="outline" size="sm" @click="openDeclarative">Open Dialog</pdx-button>
</div>
<pdx-dialog ::open="declOpen" title="Declarative Dialog" size="md">
  <p style="margin:0 0 var(--pdx-space-md)">This dialog is bound with <code>::open</code>: Escape and the backdrop close it and write <code>declOpen</code> back.</p>
  <p style="margin:0">Click below to open a programmatic confirm on top of this dialog.</p>
  <span slot="footer">
    <pdx-button variant="danger" size="sm" @click="onNestedConfirm">Delete (Programmatic)</pdx-button>
    <pdx-button variant="ghost" size="sm" @click="closeDeclarative">Close</pdx-button>
  </span>
</pdx-dialog>
<pdx-toast position="top-right"></pdx-toast>
```

```js
import { dialog } from '@pdxui/ui/dialog';
import { toast } from '@pdxui/ui/toast';

let declOpen = $signal(false);

function openDeclarative() { declOpen = true; }
function closeDeclarative() { declOpen = false; }

async function onNestedConfirm() {
    const result = await dialog.confirm({
        title: 'Delete Item?',
        message: 'This programmatic confirm sits on top of the declarative dialog.',
        variant: 'danger',
        confirmLabel: 'Delete',
    });
    if (result) {
        toast.success('Item deleted!');
        declOpen = false;
    }
}
```

