### `<pdx-carousel>`

A swipeable slideshow.

| Prop | Attr | Type | Default | Notes |
|---|---|---|---|---|
| `items` | — | T[] | `null` | The data items to render. |
| `renderSlide` | — | Record<string, unknown> \| null | `null` | Render function for each slide. |
| `autoplay` | `autoplay` | boolean | `false` | Advances slides automatically. |
| `interval` | `interval` | number | `5000` | Autoplay interval in milliseconds. |
| `loop` | `loop` | boolean | `true` | Wraps around from the last slide to the first. |
| `showArrows` | `showarrows` | boolean | `true` | Shows previous/next arrows. |
| `showDots` | `showdots` | boolean | `true` | Shows the slide-position dots. |
| `slidesPerView` | `slidesperview` | number | `1` | How many slides are visible at once. |
| `gap` | `gap` | number | `0` | Gap between slides in px. |
| `swipeable` | `swipeable` | boolean | `true` | Enables touch/drag swiping. |
| `pauseOnHover` | `pauseonhover` | boolean | `true` | Pauses autoplay while hovered. |
| `animation` | `animation` | string | `'slide'` | Transition style between slides. |
| `label` | `label` | string | `''` | The region's accessible name. Empty: the component string `carousel.label` ("Carousel"). |
| `index` | `index` | number | `0` | The slide on show, 0-based. |

**API (via `:ref`)**

| Call | Notes |
|---|---|
| `next()` | Advances to the next item. |
| `prev()` | Goes to the previous item. |
| `goTo(index)` | Go to a slide by index — wrapped around when `loop` is set, clamped otherwise. Ignored while a transition is running. |
| `play()` | Start autoplay. Does nothing when `interval` is 0 or less. |
| `pause()` | Stop autoplay, leaving the slide where it is. |

**Events:** `index-change` → `detail: { value: number }` — Fired when the component writes `index`. Does not bubble.; `pdx-autoplay-start` — Autoplay started: on mount with `autoplay`, from `play()`, the rotation control, or the pointer leaving.; `pdx-autoplay-stop` — Autoplay stopped: from `pause()`, the rotation control, keyboard focus moving in, or the pointer over it.

**Renders:** roles `group` · `region` · `tab` · `tablist`

**Slot:** `slide` — Renders one slide: a snippet `slide(slide, index, active)`.

**States:** `:state(fade)` — `animation="fade"`: the slides cross-fade in place instead of sliding.

**Parts:** `[data-part="root"]` — The carousel region (`role="region"`), which clips the slides and takes the focus.; `[data-part="track"]` — The strip the slides sit in, moved to bring a slide on show.; `[data-part="slide"]` — A slide; the one on show is `aria-current="true"`.; `[data-part="control"]` — A button over the slides: the previous and next arrows, the rotation stop/start.; `[data-part="dots"]` — The tablist of dots under the slides.; `[data-part="dot"]` — A dot; the one of the slide on show is `aria-selected="true"`.

**Shapes:** `CarouselItem { src?: string; alt?: string; content?: string; caption?: string }`


#### Examples

_From the component's demo, one per section. They illustrate the markup and the calls: `...` marks
code left out, and a script is the part that matters, not a whole file. The props and events they use
are checked against the manifest above._

**Basic** — 5 landscape photos with prev/next arrows and dot indicators.

```html
<div class="demo-container">
  <pdx-carousel :items="basicSlides"></pdx-carousel>
</div>
```

```js
import { basicSlides } from './state.pdx';
```

**Autoplay** — Auto-advances every 3 seconds and pauses on hover. The control at the top left stops and restarts the rotation, and it also stops when keyboard focus moves into the carousel.

```html
<div class="demo-container">
  <pdx-carousel :items="basicSlides" autoplay :interval="3000" pause-on-hover></pdx-carousel>
</div>
```

```js
import { basicSlides } from './state.pdx';
```

**Fade Animation** — Crossfade between slides instead of sliding.

```html
<div class="demo-container">
  <pdx-carousel :items="basicSlides" animation="fade"></pdx-carousel>
</div>
```

```js
import { basicSlides } from './state.pdx';
```

**Multiple Slides** — 3 slides visible at once with a 16px gap. Great for product cards.

```html
<div class="demo-container demo-container-wide">
  <pdx-carousel :items="cardSlides" :slides-per-view="3" :gap="16" :show-dots="false"></pdx-carousel>
</div>
```

```js
const cardSlides = [
  { src: '/demo-images/desk.svg', alt: 'Product 1', caption: 'Product Alpha' },
  { src: '/demo-images/chair.svg', alt: 'Product 2', caption: 'Product Beta' },
  { src: '/demo-images/monitor.svg', alt: 'Product 3', caption: 'Product Gamma' },
  { src: '/demo-images/lamp.svg', alt: 'Product 4', caption: 'Product Delta' },
  { src: '/demo-images/plant.svg', alt: 'Product 5', caption: 'Product Epsilon' },
  { src: '/demo-images/mug.svg', alt: 'Product 6', caption: 'Product Zeta' },
];
```

**Custom Slide Template** — Use `renderSlide` for full control over each slide's content.

```html
<div class="demo-container">
  <pdx-carousel :items="testimonialSlides" :render-slide="renderTestimonial"></pdx-carousel>
</div>
```

```js
const testimonialSlides = [
  { content: 'Absolutely fantastic framework. Changed how we build UIs.', alt: 'Alice Johnson' },
  { content: 'The signal reactivity model is incredibly intuitive.', alt: 'Bob Martinez' },
  { content: 'Best developer experience I have encountered in years.', alt: 'Carol Lee' },
];

function renderTestimonial(item, index) {
    return '<div style="padding: 48px 32px; text-align: center; background: var(--pdx-color-surface-inset, #f5f5f5); min-height: 200px; display: flex; flex-direction: column; justify-content: center;">'
        + '<p style="font-size: 1.1rem; font-style: italic; color: var(--pdx-color-text); margin: 0 0 16px 0;">"' + item.content + '"</p>'
        + '<span style="font-weight: 600; color: var(--pdx-color-primary-ink);">' + item.alt + '</span>'
        + '</div>';
}
```

**Swipe** — Swipeable is on by default. Try dragging left/right with mouse or touch.

```html
<div class="demo-container">
  <pdx-carousel :items="basicSlides" :show-arrows="false"></pdx-carousel>
</div>
```

```js
import { basicSlides } from './state.pdx';
```

**No Loop** — When `loop` is false, the carousel stops at the first and last slide, and the arrow that cannot move is disabled.

```html
<div class="demo-container">
  <pdx-carousel :items="basicSlides" :loop="false"></pdx-carousel>
</div>
```

```js
import { basicSlides } from './state.pdx';
```

**Slot Template** — Custom slide content via the `slide` snippet: `slide(slide, index, active)`.

```html
<div class="demo-container">
  <pdx-carousel :items="slotSlides">
    @snippet slide(slide, index) {
      <div class="custom-slide">
        <pdx-badge variant="outline" class="slide-step">Step {{ index + 1 }}</pdx-badge>
        <h3>{{ slide.title }}</h3>
        <p>{{ slide.desc }}</p>
      </div>
    }
  </pdx-carousel>
</div>
```

```js
const slotSlides = [
  { title: 'Welcome', desc: 'Get started with our platform in minutes.' },
  { title: 'Features', desc: 'Explore powerful tools built for your team.' },
  { title: 'Pricing', desc: 'Simple, transparent plans for every size.' },
];
```

