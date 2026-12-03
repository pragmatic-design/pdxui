### `<pdx-rating>`

Star rating with halves and tooltips.

| Prop | Attr | Type | Default | Notes |
|---|---|---|---|---|
| `count` | `count` | number | `5` | Number of rating symbols. |
| `precision` | `precision` | number | `1` | Smallest selectable step (e.g. 0.5 for half stars). |
| `disabled` | `disabled` | boolean | `false` | Disables interaction and dims the control. |
| `readonly` | `readonly` | boolean | `false` | Makes the value read-only — visible but not editable. |
| `name` | `name` | string | `''` | Form field name, submitted with the form. |
| `color` | `color` | string | `''` | Colour of the component. |
| `tooltips` | `tooltips` | string | `''` | Comma-separated tooltip labels, e.g. "Bad,Poor,OK,Good,Great" |
| `colors` | `colors` | string | `''` | Comma-separated threshold:color pairs, e.g. "2:red,3:orange,5:green" |
| `clearable` | `clearable` | boolean | `false` | Allow clearing to 0 by clicking current value |
| `label` | `label` | string | `''` | Accessible name. Empty: the rating.label component string, «Rating» in English. |
| `icon` | `icon` | string | `'star'` | The glyph drawn for each position, a pdx-icon name ("heart"): full, empty and partly filled alike. The default, "star", is the rating's own star. |
| `size` | `size` | 'md' \| 'sm' \| 'lg' | `'md'` | sm, md (the default) or lg: the icons' size. |
| `value` | `value` | number | `0` | The current value. |

**API (via `:ref`)**

| Call | Notes |
|---|---|
| `focus()` | Moves focus to it. |
| `blur()` | Removes focus from it. |
| `clear()` | Clears the value. |

**Events:** `hover` → `detail: { value: number }` — The pointer is over a star: the value a click would set, or -1 when it leaves.; `value-change` → `detail: { value: number }` — Fired when the component writes `value`. Does not bubble.

**Renders:** roles `slider`

**States:** `:state(disabled)` — `disabled` is set.; `:state(readonly)` — `readonly` is set.; `:state(focused)` — The slider has focus.

**Parts:** `[data-part="root"]` — The frame, `role="slider"`.; `[data-part="star"]` — One star; `pdx-rating-star-full`, `-half` or `-empty` says how much it is filled.

**Tokens:** `--pdx-rating-color`; `--pdx-rating-empty`. Set one at `:root`, on a subtree, or on the element itself.

**Form:** form-associated — inside a `<form>` it submits its value under its `name`, `form.reset()` restores the value it mounted with, and `required` / `error` set its validity.


#### Examples

_From the component's demo, one per section. They illustrate the markup and the calls: `...` marks
code left out, and a script is the part that matters, not a whole file. The props and events they use
are checked against the manifest above._

**Basic** — Click to rate. Arrow keys to adjust.

```html
<div class="demo-row">
  <pdx-rating :value="rating1" @value-change="onRating1"></pdx-rating>
</div>
```

```js
import { useRatingDemo } from './state.pdx';

// The form-integration rating shows and sets the same value (state.pdx.ts).
const ratingDemo = useRatingDemo();
const rating1 = $derived(ratingDemo.rating1());
function onRating1(e) { ratingDemo.onRating1(e); }
```

**Half-Star Precision** — precision=0.5 enables half-star selection.

```html
<div class="demo-row">
  <pdx-rating :value="rating2" precision="0.5" @value-change="onRating2"></pdx-rating>
</div>
```

```js
let rating2 = $signal(2.5);

function onRating2(e) {
  rating2 = e.detail.value;
}
```

**Sizes**

```html
<div class="demo-stack">
  <div>
    <span class="pdx-txt-small pdx-ink-muted label-w">Small</span>
    <pdx-rating value="3" size="sm" readonly></pdx-rating>
  </div>
  <div>
    <span class="pdx-txt-small pdx-ink-muted label-w">Default</span>
    <pdx-rating value="3" readonly></pdx-rating>
  </div>
  <div>
    <span class="pdx-txt-small pdx-ink-muted label-w">Large</span>
    <pdx-rating value="3" size="lg" readonly></pdx-rating>
  </div>
</div>
```

**Custom icon** — `icon` names a `pdx-icon` glyph drawn in place of the star, full, empty and partly filled alike. It takes the rating's size, colour and threshold colours.

```html
<div class="demo-stack">
  <div>
    <span class="pdx-txt-small pdx-ink-muted label-w">Hearts</span>
    <pdx-rating label="How much you love it" icon="heart" precision="0.5" ::value="love" color="var(--pdx-color-danger)"></pdx-rating>
    <span class="pdx-txt-small">{{ love }}</span>
  </div>
  <div>
    <span class="pdx-txt-small pdx-ink-muted label-w">Energy</span>
    <pdx-rating label="Energy" icon="zap" value="3" size="lg"></pdx-rating>
  </div>
  <div>
    <span class="pdx-txt-small pdx-ink-muted label-w">Difficulty</span>
    <pdx-rating label="Difficulty" icon="circle" count="3" value="2" size="sm" readonly></pdx-rating>
  </div>
</div>
```

```js
let love = $signal(3.5);
```

**Tooltips** — Hover a star to see the label.

```html
<div class="demo-row">
  <pdx-rating value="0" tooltips="Terrible,Bad,OK,Good,Excellent"></pdx-rating>
</div>
```

**Threshold Colors** — The value's colour fills every selected star: up to 2 in danger, 3 in warning, 4 and 5 in success. Each colour is a theme token, so it follows the theme and the scheme. Click to clear.

```html
<div class="demo-row">
  <pdx-rating :value="rating4" colors="2:var(--pdx-color-danger-ink),3:var(--pdx-color-warning),5:var(--pdx-color-success-ink)" @value-change="onRating4" clearable></pdx-rating>
</div>
```

```js
let rating4 = $signal(4);

function onRating4(e) {
  rating4 = e.detail.value;
}
```

**States**

```html
<div class="demo-stack">
  <div>
    <span class="pdx-txt-small pdx-ink-muted label-w">Readonly</span>
    <pdx-rating value="4" readonly></pdx-rating>
  </div>
  <div>
    <span class="pdx-txt-small pdx-ink-muted label-w">Disabled</span>
    <pdx-rating value="2" disabled></pdx-rating>
  </div>
  <div>
    <span class="pdx-txt-small pdx-ink-muted label-w">10 stars</span>
    <pdx-rating value="7" count="10" precision="0.25" readonly size="sm"></pdx-rating>
  </div>
</div>
```

**Form Integration** — Form-associated: the rating is submitted with a native form, under its `name`.

```html
<div class="demo-row">
  <form @submit="onSubmit">
    <pdx-form-field label="Your rating" required>
      <pdx-rating :value="rating1" name="score" @value-change="onRating1"></pdx-rating>
    </pdx-form-field>
    <button type="submit" class="pdx-primary" style="margin-top:var(--pdx-space-sm)">Submit</button>
  </form>
</div>
```

```js
import { useRatingDemo } from './state.pdx';

// The basic rating shows and sets the same value (state.pdx.ts).
const ratingDemo = useRatingDemo();
const rating1 = $derived(ratingDemo.rating1());
function onRating1(e) { ratingDemo.onRating1(e); }

// pdx-ignore PDX_REPEATED_LOGIC: each form demo shows its whole submit handler, so a reader copies one page and has it all
function onSubmit(e) {
  e.preventDefault();
  const data = new FormData(e.target);
  alert('Submitted: ' + data.get('score'));
}
```

