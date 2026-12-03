### `<pdx-divider>`

A plain or labeled separating line.

| Prop | Attr | Type | Default | Notes |
|---|---|---|---|---|
| `orientation` | `orientation` | string | `'horizontal'` | Layout orientation — horizontal or vertical. |
| `label` | `label` | string | `''` | The label. Unset, the element's text content is the label: `<pdx-divider>OR</pdx-divider>`. |
| `labelPosition` | `labelposition` | string | `'center'` | Where the label sits relative to the control. |
| `variant` | `variant` | 'solid' \| 'dashed' \| 'dotted' | `'solid'` | solid (the default), dashed or dotted. |

**Renders:** roles `separator`

**States:** `:state(vertical)` — `orientation="vertical"`: an inline rule between items on a line.; `:state(label-left)` — `labelPosition="left"`: the line before the label is short.; `:state(label-right)` — `labelPosition="right"`: the line after the label is short.

**Parts:** `[data-part="line"]` — A line: the `<hr>`, the vertical rule, or each line beside the label.; `[data-part="label"]` — The label between the two lines.

**Tokens:** `--pdx-divider-style`. Set one at `:root`, on a subtree, or on the element itself.


#### Examples

_From the component's demo, one per section. They illustrate the markup and the calls: `...` marks
code left out, and a script is the part that matters, not a whole file. The props and events they use
are checked against the manifest above._

**Basic** — Content above

```html
<div class="demo-box">
  <p class="pdx-txt-small">Content above</p>
  <pdx-divider></pdx-divider>
  <p class="pdx-txt-small">Content below</p>
</div>
```

**With Label** — `label` prop adds text, or the text inside the tag when `label` is not set. `labelPosition`: left, center (default), right.

```html
<div class="demo-box">
  <pdx-divider label="OR"></pdx-divider>
  <pdx-divider label="Left aligned" labelPosition="left"></pdx-divider>
  <pdx-divider label="Right aligned" labelPosition="right"></pdx-divider>
  <pdx-divider>Section 2</pdx-divider>
</div>
```

**Line Variants** — `variant`: solid (default), dashed, dotted. Each name is beside its line.

```html
<div class="demo-box variants">
  <span class="pdx-txt-caption pdx-ink-muted">solid</span>
  <pdx-divider></pdx-divider>
  <span class="pdx-txt-caption pdx-ink-muted">dashed</span>
  <pdx-divider variant="dashed"></pdx-divider>
  <span class="pdx-txt-caption pdx-ink-muted">dotted</span>
  <pdx-divider variant="dotted"></pdx-divider>
</div>
```

**Vertical** — `orientation="vertical"` for inline separators.

```html
<div class="demo-row">
  <span class="pdx-txt-small">Home</span>
  <pdx-divider orientation="vertical"></pdx-divider>
  <span class="pdx-txt-small">Products</span>
  <pdx-divider orientation="vertical"></pdx-divider>
  <span class="pdx-txt-small">About</span>
  <pdx-divider orientation="vertical"></pdx-divider>
  <span class="pdx-txt-small">Contact</span>
</div>
```

**Composition**

```html
<div class="comp-card sign-in">
  <h3 class="pdx-txt-subheading">Sign In</h3>
  <pdx-form-field label="Email"><pdx-input type="email" placeholder="you@example.com" autocomplete="email"></pdx-input></pdx-form-field>
  <pdx-form-field label="Password"><pdx-input type="password" autocomplete="current-password"></pdx-input></pdx-form-field>
  <pdx-button variant="primary" full>Sign in</pdx-button>
  <pdx-divider label="OR"></pdx-divider>
  <pdx-button variant="outline" full>Continue with SSO</pdx-button>
</div>
```

