### `<pdx-aspect-ratio>`

Lock content to a fixed ratio.

| Prop | Attr | Type | Default | Notes |
|---|---|---|---|---|
| `ratio` | `ratio` | string | `'16/9'` | Aspect ratio as "width/height" string (e.g. "16/9", "4/3", "1/1") or number |


#### Examples

_From the component's demo, one per section. They illustrate the markup and the calls: `...` marks
code left out, and a script is the part that matters, not a whole file. The props and events they use
are checked against the manifest above._

**Common Ratios** — 16:9 (Video)

```html
<div class="demo-grid">
  <div class="ratio-demo">
    <p class="pdx-txt-small pdx-ink-muted">16:9 (Video)</p>
    <pdx-aspect-ratio ratio="16/9">
      <div class="ratio-content">16:9</div>
    </pdx-aspect-ratio>
  </div>
  <div class="ratio-demo">
    <p class="pdx-txt-small pdx-ink-muted">4:3 (Photo)</p>
    <pdx-aspect-ratio ratio="4/3">
      <div class="ratio-content">4:3</div>
    </pdx-aspect-ratio>
  </div>
  <div class="ratio-demo">
    <p class="pdx-txt-small pdx-ink-muted">1:1 (Square)</p>
    <pdx-aspect-ratio ratio="1/1">
      <div class="ratio-content">1:1</div>
    </pdx-aspect-ratio>
  </div>
  <div class="ratio-demo">
    <p class="pdx-txt-small pdx-ink-muted">21:9 (Ultra-wide)</p>
    <pdx-aspect-ratio ratio="21/9">
      <div class="ratio-content">21:9</div>
    </pdx-aspect-ratio>
  </div>
</div>
```

