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

**A responsive media card** — Switch between the wide article and the square feed. Choose an image or video from your device to compare cropping with showing the full frame. The file stays in your browser.

```html
<div class="media">
  <div class="demo-row">
    <pdx-switch label="Square feed" ::checked="square" />
    <pdx-switch label="Show full frame" ::checked="fit" />
  </div>
  <pdx-aspect-ratio :ratio="square ? '1/1' : '16/9'" :class="{ fit: fit }">
    @if (video) {
      <video :src="url" controls playsinline preload="metadata" aria-label="Selected video"></video>
    } @else {
      <img :src="url || cover" :alt="url ? name : 'A lake and mountains at sunrise'" />
    }
  </pdx-aspect-ratio>
  <label>Choose media <input type="file" accept="image/*,video/*" @change="choose($event)" /></label>
  <output>{{ name }}</output>
  <pdx-button size="sm" variant="outline" :disabled="!url" @click="clear()">Restore cover</pdx-button>
</div>
```

```js
import { onDestroy, onMount } from '@pdxui/core';

let cover = $signal('');
onMount(() => {
  const art = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 360"><path fill="#f3c49e" d="M0 0h640v360H0z"/><circle fill="#fff3bc" cx="420" cy="125" r="67"/><path fill="#526c76" d="M0 105l90 63 126-109 130 127 160-81 134 50v205H0z"/><path fill="#153d48" d="M0 210l95-90 240 129 305-84v195H0z"/><path fill="#71adad" d="M0 247h640v113H0z"/><path stroke="#e5e3b2" stroke-width="4" d="M355 270h99m-61 19h96m-126 22h71"/></svg>';
  cover = URL.createObjectURL(new Blob([art], { type: 'image/svg+xml' }));
});
let square = $signal(false);
let fit = $signal(false);
let video = $signal(false);
let url = $signal('');
let name = $signal('Lake at sunrise');
function clear() {
  if (url) URL.revokeObjectURL(url);
  url = '';
  name = 'Lake at sunrise';
  video = false;
}
function choose(event) {
  const file = event.target.files?.[0];
  if (!file) return;
  event.target.value = '';
  clear();
  if (!file.type.startsWith('image/') && !file.type.startsWith('video/')) {
    name = 'Choose an image or a video.';
    return;
  }
  video = file.type.startsWith('video/');
  name = file.name;
  url = URL.createObjectURL(file);
}
onDestroy(() => {
  if (cover) URL.revokeObjectURL(cover);
  if (url) URL.revokeObjectURL(url);
});
```

