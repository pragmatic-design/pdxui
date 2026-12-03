### `<pdx-image>`

Lazy, responsive image with placeholder.

⚠️ **A bound `:src` is sanitised, and `data:image/svg+xml` is refused.** The policy
(`sanitizeMediaUrl`) accepts http(s), relative URLs, `blob:` and `data:image/{png,jpeg,gif,webp,avif}`.
An SVG is refused on purpose: opened as a document it runs its script. The attribute is then not
written at all, and in dev the console says which scheme was dropped — once per element.

Two asymmetries the policy's name does not give away:

- a **static** `src="data:image/svg+xml,…"` written in the template is **not filtered**: the
  sanitiser runs on bound attributes only;
- **`blob:` passes** — `URL.createObjectURL(file)`, the preview of a file the user just picked.

| Prop | Attr | Type | Default | Notes |
|---|---|---|---|---|
| `src` | `src` | string | `''` | Image URL |
| `alt` | `alt` | string | `''` | Alt text for accessibility |
| `width` | `width` | string | `'auto'` | CSS width |
| `height` | `height` | string | `'auto'` | CSS height |
| `fit` | `fit` | string | `'cover'` | object-fit: cover \| contain \| fill \| none \| scale-down |
| `lazy` | `lazy` | boolean | `true` | Enable IntersectionObserver lazy loading |
| `fallback` | `fallback` | string | `''` | Fallback image URL on error |
| `fallbackIcon` | `fallbackicon` | string | `'image-off'` | Icon name shown on error (pragmatic-icons) |
| `placeholder` | `placeholder` | string | `'skeleton'` | Placeholder style: blur \| skeleton \| none |
| `ratio` | `ratio` | string | `''` | Aspect ratio e.g. '16/9', '1/1' |
| `rounded` | `rounded` | boolean | `false` | Circular border-radius |
| `radius` | `radius` | string | `''` | Custom border-radius value |
| `zoomable` | `zoomable` | boolean | `false` | Click to zoom (scale toggle) |
| `lightbox` | `lightbox` | boolean | `false` | Click opens fullscreen lightbox overlay |
| `lightboxGroup` | `lightboxgroup` | string | `''` | Lightbox images with the same group page through one viewer, in document order |
| `caption` | `caption` | string | `''` | Caption text below image |
| `authSrc` | `authsrc` | string | `''` | URL requiring authentication (fetched via fetch + objectURL) |
| `authProvider` | — | Record<string, unknown> \| null | `null` | Function returning HTTP headers for auth requests |
| `fetchFn` | — | Record<string, unknown> \| null | `null` | Custom fetch function: (url: string) => Promise<Blob> |

**Events:** `pdx-error` → `detail: Record<string, never>` — The source failed, or the authenticated fetch did.; `pdx-load` → `detail: Record<string, never>` — The image arrived and is drawn.; `pdx-zoom` → `detail: { zoomed: boolean }` — A zoomable image was zoomed in or out.

**Renders:** roles `button` · `dialog`

**States:** `:state(loading)` — Its source has not arrived yet: the image is not drawn.; `:state(zoomed)` — A zoomable image is zoomed in.; `:state(broken)` — Its source failed: the fallback shows in its place.

**Parts:** `[data-part="frame"]` — The box the image is drawn in, and the zoom or lightbox trigger.; `[data-part="image"]` — The `<img>`.; `[data-part="placeholder"]` — The skeleton shown until the image arrives.; `[data-part="fallback"]` — The icon shown when the source fails and no fallback image is set.; `[data-part="caption"]` — The caption under the image.


#### Examples

_From the component's demo, one per section. They illustrate the markup and the calls: `...` marks
code left out, and a script is the part that matters, not a whole file. The props and events they use
are checked against the manifest above._

**Basic** — Simple image with src and alt.

```html
<div class="demo-row">
  <pdx-image src="/demo-images/mountains.svg" alt="Basic example" width="400px" height="250px" :lazy="false"></pdx-image>
</div>
```

**Object Fit** — cover, contain, fill side by side.

```html
<div class="demo-row fit-demos">
  <div class="fit-card">
    <div class="fit-label pdx-txt-small pdx-ink-muted">cover</div>
    <pdx-image src="/demo-images/forest.svg" alt="Cover" width="200px" height="150px" fit="cover" :lazy="false"></pdx-image>
  </div>
  <div class="fit-card">
    <div class="fit-label pdx-txt-small pdx-ink-muted">contain</div>
    <pdx-image src="/demo-images/forest.svg" alt="Contain" width="200px" height="150px" fit="contain" :lazy="false"></pdx-image>
  </div>
  <div class="fit-card">
    <div class="fit-label pdx-txt-small pdx-ink-muted">fill</div>
    <pdx-image src="/demo-images/forest.svg" alt="Fill" width="200px" height="150px" fit="fill" :lazy="false"></pdx-image>
  </div>
</div>
```

**Aspect Ratio** — 16/9, 4/3, 1/1 aspect ratios with fixed width.

```html
<div class="demo-row fit-demos">
  <div class="fit-card">
    <div class="fit-label pdx-txt-small pdx-ink-muted">16/9</div>
    <pdx-image src="/demo-images/ocean.svg" alt="16:9" width="200px" ratio="16/9" :lazy="false"></pdx-image>
  </div>
  <div class="fit-card">
    <div class="fit-label pdx-txt-small pdx-ink-muted">4/3</div>
    <pdx-image src="/demo-images/desert.svg" alt="4:3" width="200px" ratio="4/3" :lazy="false"></pdx-image>
  </div>
  <div class="fit-card">
    <div class="fit-label pdx-txt-small pdx-ink-muted">1/1</div>
    <pdx-image src="/demo-images/city.svg" alt="1:1" width="150px" ratio="1/1" :lazy="false"></pdx-image>
  </div>
</div>
```

**Lazy Loading** — Scroll down to see images load. Uses IntersectionObserver with 200px rootMargin. Notice the skeleton placeholder.

```html
<div class="demo-stack lazy-stack">
  <pdx-image src="/demo-images/mountains.svg" alt="Lazy 1" width="100%" height="200px" placeholder="skeleton"></pdx-image>
  <pdx-image src="/demo-images/ocean.svg" alt="Lazy 2" width="100%" height="200px" placeholder="skeleton"></pdx-image>
  <pdx-image src="/demo-images/forest.svg" alt="Lazy 3" width="100%" height="200px" placeholder="skeleton"></pdx-image>
  <pdx-image src="/demo-images/desert.svg" alt="Lazy 4" width="100%" height="200px" placeholder="skeleton"></pdx-image>
  <pdx-image src="/demo-images/city.svg" alt="Lazy 5" width="100%" height="200px" placeholder="skeleton"></pdx-image>
</div>
```

**Fallback** — Broken src triggers fallback icon (image-off). Custom fallback icon also supported.

```html
<div class="demo-row">
  <pdx-image src="/missing-image.jpg" alt="Broken" width="200px" height="150px" :lazy="false"></pdx-image>
  <pdx-image src="/missing-image.jpg" alt="Custom icon" width="200px" height="150px" fallback-icon="alert-triangle" :lazy="false"></pdx-image>
</div>
```

**Rounded** — Circular avatar-like image with `rounded` prop.

```html
<div class="demo-row">
  <pdx-image src="/avatars/person-1.svg" alt="Avatar" width="80px" height="80px" :rounded="true" ratio="1/1" :lazy="false"></pdx-image>
  <pdx-image src="/avatars/person-2.svg" alt="Avatar" width="120px" height="120px" :rounded="true" ratio="1/1" :lazy="false"></pdx-image>
  <pdx-image src="/avatars/person-3.svg" alt="Avatar" width="64px" height="64px" :rounded="true" ratio="1/1" :lazy="false"></pdx-image>
</div>
```

**Zoomable** — Click to zoom in (2x), click again to zoom out.

```html
<div class="demo-row">
  <pdx-image src="/demo-images/mountains.svg" alt="Zoomable" width="300px" height="200px" :zoomable="true" :lazy="false"></pdx-image>
</div>
```

**Lightbox** — Click an image to open it full screen. The three share a `lightbox-group`, so the viewer pages through them: the arrows at the sides, ← and →, Home and End, or a swipe. Zoom with the wheel, a pinch, a double-click, the toolbar, or + - 0; drag to pan a zoomed image. The toolbar also downloads the image or opens it in a new tab. Escape, the × or a click on the backdrop closes it.

```html
<div class="demo-row">
  <pdx-image src="/demo-images/mountains.svg" alt="Mountains" width="250px" height="160px" :lightbox="true" lightbox-group="landscapes" caption="Mountain landscape" :lazy="false"></pdx-image>
  <pdx-image src="/demo-images/ocean.svg" alt="Ocean" width="250px" height="160px" :lightbox="true" lightbox-group="landscapes" caption="Ocean sunset" :lazy="false"></pdx-image>
  <pdx-image src="/demo-images/forest.svg" alt="Forest" width="250px" height="160px" :lightbox="true" lightbox-group="landscapes" caption="Forest trail" :lazy="false"></pdx-image>
</div>
```

**Caption** — Caption text below the image.

```html
<div class="demo-row">
  <pdx-image src="/demo-images/mountains.svg" alt="With caption" width="300px" height="200px" caption="A beautiful mountain view taken at dawn" :lazy="false"></pdx-image>
</div>
```

**Authenticated Image** — Uses `:fetch-fn` to load images from protected endpoints. The function adds JWT headers and returns a Blob. Below: simulated auth fetch with a 1s delay (same-origin in production).

```html
<div class="demo-row">
  <pdx-image src="/demo-images/city.svg" alt="Authenticated" width="300px" height="200px" :fetch-fn="authFetchFn" :lazy="false"></pdx-image>
</div>
<div class="event-log pdx-txt-mono pdx-txt-small" id="auth-log">{{ authLog }}</div>
```

```js
let authLog = $signal('Waiting for auth fetch...');

const authFetchFn = function(url) {
    authLog = 'Fetching with auth: Authorization: Bearer fake-jwt-...';
    return new Promise(function(resolve) {
        setTimeout(function() {
            fetch(url).then(function(r) { return r.blob(); }).then(function(blob) {
                authLog = 'Auth fetch complete. Token: Bearer fake-jwt-12345';
                resolve(blob);
            });
        }, 1000);
    });
};
```

**Custom Fetch** — Uses `:fetch-fn` for full control over image fetching. This demo adds a 1.5s simulated delay.

```html
<div class="demo-row">
  <pdx-image src="/demo-images/desert.svg" alt="Custom fetch" width="300px" height="200px" :fetch-fn="customFetchFn" :lazy="false"></pdx-image>
</div>
```

```js
const customFetchFn = function(url) {
    return new Promise(function(resolve) {
        setTimeout(function() {
            fetch(url).then(function(r) { return r.blob(); }).then(resolve);
        }, 1500);
    });
};
```

