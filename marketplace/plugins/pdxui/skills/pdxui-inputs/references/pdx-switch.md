### `<pdx-switch>`

Toggle a setting on or off.

| Prop | Attr | Type | Default | Notes |
|---|---|---|---|---|
| `disabled` | `disabled` | boolean | `false` | Disables interaction and dims the control. |
| `loading` | `loading` | boolean | `false` | Shows a loading / busy state. |
| `label` | `label` | string | `''` | Visible label text. |
| `description` | `description` | string | `''` | Secondary descriptive text. |
| `ariaLabel` | `arialabel` | string | `''` | Accessible name when there is no visible label (forwarded to the inner input) |
| `labelPosition` | `labelposition` | string | `'right'` | Where the label sits relative to the control. |
| `error` | `error` | boolean | `false` | Marks the control as invalid. |
| `name` | `name` | string | `''` | Form field name, submitted with the form. |
| `value` | `value` | string | `''` | The current value. |
| `size` | `size` | 'md' \| 'sm' \| 'lg' | `'md'` | sm, md (the default) or lg: the track's size. |
| `checked` | `checked` | boolean | `false` | Whether it is checked / on. |

**API (via `:ref`)**

| Call | Notes |
|---|---|
| `click()` | Toggle checked through the native input unless disabled or loading. |
| `focus(options?)` | Move keyboard focus to the native input. |
| `blur()` | Release focus from the native input. |
| `clear()` | Clears the value. |

**Events:** `checked-change` → `detail: { value: boolean }` — Fired when the component writes `checked`. Does not bubble.

**Renders:** roles `switch`

**States:** `:state(checked)` — It is on.; `:state(invalid)` — `error` is set; the switch is aria-invalid.; `:state(disabled)` — `disabled` is set.; `:state(loading)` — `loading` is set; the switch is aria-busy and takes no toggle.

**Parts:** `[data-part="root"]` — The native checkbox with role="switch", the track drawn; the size variants key by it.; `[data-part="label"]` — The `label` text, when set.; `[data-part="description"]` — The `description` text, when set.

**Tokens:** `--pdx-switch-radius` — Radius of the track and thumb. Unset follows the theme.. Set one at `:root`, on a subtree, or on the element itself.

**Form:** form-associated — inside a `<form>` it submits its value under its `name`, `form.reset()` restores the value it mounted with, and `required` / `error` set its validity.


#### Examples

_From the component's demo, one per section. They illustrate the markup and the calls: `...` marks
code left out, and a script is the part that matters, not a whole file. The props and events they use
are checked against the manifest above._

**Basic Switch** — Click to toggle. Label is part of the clickable area.

```html
<div class="demo-stack">
  <pdx-switch label="Notifications"></pdx-switch>
  <pdx-switch label="Dark mode" checked></pdx-switch>
  <pdx-switch label="Disabled" disabled></pdx-switch>
  <pdx-switch label="Disabled on" disabled checked></pdx-switch>
</div>
```

**With Description** — Supplemental text below the label.

```html
<div class="demo-stack">
  <pdx-switch label="Email notifications" description="Receive daily digest of activity" checked></pdx-switch>
  <pdx-switch label="Push notifications" description="Real-time alerts in your browser" checked></pdx-switch>
  <pdx-switch label="Marketing emails" description="Product updates and promotional offers"></pdx-switch>
</div>
```

**Sizes** — 3 sizes: sm, default, lg.

```html
<div class="demo-stack">
  <pdx-switch label="Small switch" size="sm" checked></pdx-switch>
  <pdx-switch label="Default switch" checked></pdx-switch>
  <pdx-switch label="Large switch" size="lg" checked></pdx-switch>
</div>
```

**Label Position**

```html
<div class="demo-stack">
  <pdx-switch label="Label on right (default)" checked></pdx-switch>
  <pdx-switch label="Label on left" labelPosition="left" checked></pdx-switch>
</div>
```

**Loading State** — Spinner replaces the thumb dot while an async operation completes. Switch is disabled during loading.

```html
<div class="demo-stack">
  <pdx-switch label="Syncing preferences..." loading></pdx-switch>
  <pdx-switch label="Enabling feature..." loading checked></pdx-switch>
</div>
```

**Error State**

```html
<div class="demo-stack">
  <div class="pdx-field">
    <pdx-switch label="Accept cookies" error></pdx-switch>
    <span class="pdx-field-error">You must accept cookies to continue</span>
  </div>
</div>
```

**Composition** — Switches in realistic settings contexts.

```html
<div class="comp-card">
  <h3 class="pdx-txt-subheading">Privacy Settings</h3>
  <div class="comp-form-single">
    <pdx-switch label="Profile visible" description="Allow others to see your profile" checked></pdx-switch>
    <pdx-switch label="Activity status" description="Show when you're online" checked></pdx-switch>
    <pdx-switch label="Read receipts" description="Let others know when you've read their messages"></pdx-switch>
    <pdx-divider></pdx-divider>
    <pdx-switch label="Two-factor authentication" description="Extra security for your account" checked></pdx-switch>
  </div>
</div>

<div class="comp-card">
  <h3 class="pdx-txt-subheading">Feature Flags</h3>
  <div class="comp-form-single">
    <pdx-switch label="New dashboard" description="Beta: redesigned dashboard layout" size="sm" checked></pdx-switch>
    <pdx-switch label="AI suggestions" description="Beta: AI-powered content suggestions" size="sm" loading></pdx-switch>
    <pdx-switch label="Dark mode" description="Enable dark color scheme" size="sm" checked></pdx-switch>
  </div>
</div>
```

