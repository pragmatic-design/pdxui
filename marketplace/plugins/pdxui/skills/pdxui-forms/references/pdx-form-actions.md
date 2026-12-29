### `<pdx-form-actions>`

The submit/cancel action bar.

| Prop | Attr | Type | Default | Notes |
|---|---|---|---|---|
| `submitLabel` | `submitlabel` | string | `''` | Submit button label. Uses i18n registry default if not set. |
| `resetLabel` | `resetlabel` | string | `''` | Reset button label. Set to 'none' to hide. Uses i18n registry default if not set. |
| `showLoading` | `showloading` | boolean | `true` | Show loading spinner on submit button while submitting. |
| `align` | `align` | 'end' \| 'start' \| 'center' \| 'between' | `'end'` | Where the buttons sit: end (the default), start, center, or apart. |

**States:** `:state(submitting)` — The form it sits in is submitting; its buttons are disabled meanwhile.

**Parts:** `[data-part="root"]` — The bar.; `[data-part="reset"]` — The reset button, unless `reset-label="none"`.; `[data-part="submit"]` — The submit button.


#### Examples

_From the component's demo, one per section. They illustrate the markup and the calls: `...` marks
code left out, and a script is the part that matters, not a whole file. The props and events they use
are checked against the manifest above._

**Default (Save / Reset)** — End-aligned by default. Inside a form, Save records the title below. Reset restores the initial title.

```html
<form class="demo-container" @submit.prevent="save">
  <label>Title <input type="text" name="title" value="Project brief" required></label>
  <pdx-form-actions submit-label="Save" reset-label="Reset"></pdx-form-actions>
</form>
<output>{{ saved }}</output>
```

```js
let saved = $signal('');

function save(event: SubmitEvent) {
  const values = new FormData(event.currentTarget as HTMLFormElement);
  saved = 'Saved ' + values.get('title');
}
```

**Alignment** — `align`: `start` · `center` · `end` (default) · `between`.

```html
<div class="demo-stack">
  @for (positions as position; track position) {
    <form class="demo-container" @submit.prevent="result = 'Saved · ' + position" @reset="result = 'Cancelled · ' + position">
      <strong>{{ position }}</strong>
      <pdx-form-actions :align="position" submit-label="Save" reset-label="Cancel"></pdx-form-actions>
    </form>
  }
</div>
<output>{{ result }}</output>
```

```js
const positions = ['start', 'center', 'end', 'between'];
let result = $signal('');
```

**Submit only** — Set `reset-label="none"` to hide the reset button.

```html
<form class="demo-container" @submit.prevent="review = !review">
  @if (review) {
    <p>Review your order before checkout.</p>
  } @else {
    <p>Order summary · 2 seats</p>
  }
  <pdx-form-actions :submit-label="review ? 'Back to summary' : 'Continue'" reset-label="none"></pdx-form-actions>
</form>
```

```js
let review = $signal(false);
```

**Custom buttons (slot)** — Project your own buttons to replace the defaults entirely.

```html
<form class="demo-container" @submit.prevent="status = 'Published'" @reset="status = 'Unpublished'">
  <pdx-form-actions align="between">
    <button type="reset" class="pdx-ghost">Reset</button>
    <span class="spacer"></span>
    <button type="button" class="pdx-outline" @click="status = 'Draft saved'">Save draft</button>
    <button type="submit" class="pdx-primary">Publish</button>
  </pdx-form-actions>
  <output>{{ status }}</output>
</form>
```

```js
let status = $signal('Unpublished');
```

