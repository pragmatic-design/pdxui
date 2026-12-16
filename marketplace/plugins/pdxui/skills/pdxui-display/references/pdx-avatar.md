### `<pdx-avatar>`

User image or initials, any size.

| Prop | Attr | Type | Default | Notes |
|---|---|---|---|---|
| `src` | `src` | string | `''` | Image URL; falls back to initials if it fails. |
| `name` | `name` | string | `''` | The person's name: initials, accessible name and auto color. Without it, or with `decorative`, the avatar is aria-hidden. |
| `alt` | `alt` | string | `''` | Deprecated: use name. The person's name, read when name is not set, until 1.0. |
| `color` | `color` | string | `'auto'` | 'auto' generates color from name. Or pass a CSS color. Default: 'auto'. |
| `decorative` | `decorative` | boolean | `false` | Beside the person's name written out: the initials and the colour still come from `name`, but the avatar is aria-hidden, with no role or label, so the name is not read twice (#1054). |
| `size` | `size` | 'md' \| 'xs' \| 'sm' \| 'lg' \| 'xl' | `'md'` | xs (24px), sm (32px), md (40px, the default), lg (48px) or xl (64px). |
| `shape` | `shape` | 'circle' \| 'square' | `'circle'` | circle (the default) or square (the theme's medium radius). |

**Renders:** roles `img`

**States:** `:state(broken)` — Its image failed to load: the initials show in its place.

**Parts:** `[data-part="root"]` — The avatar's box, `role="img"` when it has a name.; `[data-part="image"]` — The picture, when `src` is set and has loaded.; `[data-part="fallback"]` — The initials, shown without a picture or when it fails.

**Tokens:** `--pdx-avatar-bg`; `--pdx-avatar-fg`; `--pdx-avatar-font-size`; `--pdx-avatar-radius`; `--pdx-avatar-size`. Set one at `:root`, on a subtree, or on the element itself.


#### Examples

_From the component's demo, one per section. They illustrate the markup and the calls: `...` marks
code left out, and a script is the part that matters, not a whole file. The props and events they use
are checked against the manifest above._

**Initials Fallback** — When no `src`, extracts initials from `name`. Full name = first + last, single name = first 2 chars.

```html
<div class="demo-row">
  <pdx-avatar name="Jane Doe"></pdx-avatar>
  <pdx-avatar name="Alex Smith"></pdx-avatar>
  <pdx-avatar name="Mary Kim Lee"></pdx-avatar>
  <pdx-avatar name="Bob"></pdx-avatar>
  <pdx-avatar></pdx-avatar>
</div>
<p class="pdx-txt-small pdx-ink-muted" style="margin-top:var(--pdx-space-xs)">
  JD · AS · ML · BO · ? (no name — decorative: hidden from screen readers, with no role)
</p>
```

**Auto Color from Name** — `color="auto"` (default) generates a consistent color from the name hash. Same name = always same color. 10 distinct hues.

```html
<div class="demo-row">
  <pdx-avatar name="Alice"></pdx-avatar>
  <pdx-avatar name="Bob"></pdx-avatar>
  <pdx-avatar name="Charlie"></pdx-avatar>
  <pdx-avatar name="Diana"></pdx-avatar>
  <pdx-avatar name="Eve"></pdx-avatar>
  <pdx-avatar name="Frank"></pdx-avatar>
  <pdx-avatar name="Grace"></pdx-avatar>
  <pdx-avatar name="Henry"></pdx-avatar>
</div>
<p class="pdx-txt-small pdx-ink-muted" style="margin-top:var(--pdx-space-xs)">Each name produces a stable color: the same name always gets the same one.</p>
```

**With Image** — `src` for image. Falls back to initials on error.

```html
<div class="demo-row">
  <pdx-avatar src="/avatars/person-1.svg" name="Jane Doe"></pdx-avatar>
  <pdx-avatar src="/avatars/person-2.svg" name="Alex Smith"></pdx-avatar>
  <pdx-avatar src="/avatars/person-3.svg" name="Mary Kim"></pdx-avatar>
  <pdx-avatar src="/missing-avatar.jpg" name="Error Fallback"></pdx-avatar>
</div>
<p class="pdx-txt-small pdx-ink-muted" style="margin-top:var(--pdx-space-xs)">
  The last one points at a file this site does not have — falls back to initials with auto color.
</p>
```

**Sizes** — 5 sizes: xs (24px), sm (32px), md (40px), lg (48px), xl (64px).

```html
<div class="demo-row">
  <pdx-avatar size="xs" name="XS User"></pdx-avatar>
  <pdx-avatar size="sm" name="SM User"></pdx-avatar>
  <pdx-avatar size="md" name="MD User"></pdx-avatar>
  <pdx-avatar size="lg" name="LG User"></pdx-avatar>
  <pdx-avatar size="xl" name="XL User"></pdx-avatar>
</div>
<div class="demo-row">
  <pdx-avatar size="xs" src="/avatars/person-4.svg" name="XS"></pdx-avatar>
  <pdx-avatar size="sm" src="/avatars/person-4.svg" name="SM"></pdx-avatar>
  <pdx-avatar size="md" src="/avatars/person-4.svg" name="MD"></pdx-avatar>
  <pdx-avatar size="lg" src="/avatars/person-4.svg" name="LG"></pdx-avatar>
  <pdx-avatar size="xl" src="/avatars/person-4.svg" name="XL"></pdx-avatar>
</div>
```

**Shape** — `shape="square"` for rounded rectangle.

```html
<div class="demo-row">
  <pdx-avatar name="Circle" size="lg"></pdx-avatar>
  <pdx-avatar name="Square" size="lg" shape="square"></pdx-avatar>
  <pdx-avatar src="/avatars/person-5.svg" name="Circle Img" size="lg"></pdx-avatar>
  <pdx-avatar src="/avatars/person-6.svg" name="Square Img" size="lg" shape="square"></pdx-avatar>
</div>
```

**Avatar Group (Stacked)** — CSS overlap stack with `+N` overflow counter.

```html
<div class="avatar-stack">
  <pdx-avatar src="/avatars/person-1.svg" name="User 1"></pdx-avatar>
  <pdx-avatar src="/avatars/person-2.svg" name="User 2"></pdx-avatar>
  <pdx-avatar src="/avatars/person-3.svg" name="User 3"></pdx-avatar>
  <pdx-avatar name="User 4"></pdx-avatar>
  <span class="avatar-more" role="img" aria-label="5 more">+5</span>
</div>

<div class="avatar-stack lg" style="margin-top:var(--pdx-space-md)">
  <pdx-avatar src="/avatars/person-5.svg" name="Alice" size="lg"></pdx-avatar>
  <pdx-avatar src="/avatars/person-6.svg" name="Bob" size="lg"></pdx-avatar>
  <pdx-avatar name="Charlie" size="lg"></pdx-avatar>
  <pdx-avatar name="Diana" size="lg"></pdx-avatar>
  <span class="avatar-more lg" role="img" aria-label="12 more">+12</span>
</div>
<p class="pdx-txt-small pdx-ink-muted" style="margin-top:var(--pdx-space-xs)">
  "+5" alone does not say what it counts: name it. <code>&lt;pdx-avatar-group&gt;</code> builds the stack and the name for you.
</p>
```

**With Status Dot** — Combine with `.pdx-badge-anchor` + `<pdx-badge dot>` for presence indicators. Write the status next to the dot: a colour alone says nothing to a screen reader, or to someone who cannot tell green from red. Offline is `muted`, not `danger` — being away is not an error.

```html
<div class="demo-row">
  <div class="status-item">
    <span class="pdx-badge-anchor">
      <pdx-avatar src="/avatars/person-1.svg" name="Jane Doe"></pdx-avatar>
      <pdx-badge label="Online" dot variant="success"></pdx-badge>
    </span>
    <span class="pdx-txt-caption">Online</span>
  </div>
  <div class="status-item">
    <span class="pdx-badge-anchor">
      <pdx-avatar src="/avatars/person-2.svg" name="Alex Smith"></pdx-avatar>
      <pdx-badge label="Away" dot variant="warning"></pdx-badge>
    </span>
    <span class="pdx-txt-caption">Away</span>
  </div>
  <div class="status-item">
    <span class="pdx-badge-anchor">
      <pdx-avatar name="Mary Kim"></pdx-avatar>
      <pdx-badge label="Offline" dot variant="muted"></pdx-badge>
    </span>
    <span class="pdx-txt-caption">Offline</span>
  </div>
  <div class="status-item">
    <span class="pdx-badge-anchor">
      <pdx-avatar name="Sam Park" size="lg"></pdx-avatar>
      <pdx-badge label="Busy" dot variant="danger" pulse></pdx-badge>
    </span>
    <span class="pdx-txt-caption">Busy</span>
  </div>
</div>
```

**Composition**

```html
<div class="comp-card">
  <h3 class="pdx-txt-subheading">User Profile Card</h3>
  <div class="profile-card">
    <pdx-avatar src="/avatars/person-1.svg" name="Jane Doe" size="xl"></pdx-avatar>
    <div>
      <span class="pdx-txt-subheading">Jane Doe</span>
      <span class="pdx-txt-small pdx-ink-muted">Product Designer</span>
    </div>
  </div>
</div>

<div class="comp-card">
  <h3 class="pdx-txt-subheading">Team Members</h3>
  <div class="team-list">
    <div class="team-row">
      <span class="pdx-badge-anchor">
        <pdx-avatar name="Jane Doe" size="sm"></pdx-avatar>
        <pdx-badge label="Online" dot variant="success"></pdx-badge>
      </span>
      <div style="flex:1">
        <span class="pdx-txt-small">Jane Doe</span>
        <span class="pdx-txt-caption pdx-ink-muted">Designer</span>
      </div>
      <pdx-badge variant="success" value="Online" size="sm"></pdx-badge>
    </div>
    <div class="team-row">
      <span class="pdx-badge-anchor">
        <pdx-avatar name="Alex Smith" size="sm"></pdx-avatar>
        <pdx-badge label="Away" dot variant="warning"></pdx-badge>
      </span>
      <div style="flex:1">
        <span class="pdx-txt-small">Alex Smith</span>
        <span class="pdx-txt-caption pdx-ink-muted">Developer</span>
      </div>
      <pdx-badge variant="warning" value="Away" size="sm"></pdx-badge>
    </div>
    <div class="team-row">
      <span class="pdx-badge-anchor">
        <pdx-avatar name="Mary Kim" size="sm"></pdx-avatar>
        <pdx-badge label="Offline" dot variant="muted"></pdx-badge>
      </span>
      <div style="flex:1">
        <span class="pdx-txt-small">Mary Kim</span>
        <span class="pdx-txt-caption pdx-ink-muted">Manager</span>
      </div>
      <pdx-badge variant="outline" value="Offline" size="sm"></pdx-badge>
    </div>
  </div>
</div>
```

