### `<pdx-video-player>`

Play local or remote video. Enable the timeline for clip selection or open the Video Editor extension for editing tools.

Prefer `<pdx-video-player timeline ::selection="clip" :ranges="saved" />`
for reviewing a recording. Bind a direct `src` or `file`. The usual player
loads no trimming tools until you enable `timeline` and it knows the duration.
One playback element drives both views. The optional thumbnails use a temporary
decoder. Click or drag to seek. Choose **Select range** to mark one interval
by dragging, or use Mark in and Mark out. Escape cancels the tool or clears
the selection. Keep a list of `{ start, end }` in seconds in your app.
Append a copy of the selection and set it to null to return to seeking.
Choose Select range again for another interval. The saved marks remain.
Call `playClip(start, end)` after `pdx-video-ready` to preview one. These marks
do not modify the source. Keep a separate list per source.

For YouTube, use the transport controls without a thumbnail timeline. The
first play request delegates playback permission to the consented frame.
If playback is still blocked, use Play in the embedded player.

Use for a single playable asset. Use `pdx-file-preview` for general attachments.
Set `src` or bind `:file` to a local Blob. No media request occurs until
play, seek or `load()`. A poster is independent. Bind `:cues` to plain
`{ start, end, text }` entries in seconds to supply both native captions
and a clickable transcript. Wait for `pdx-video-ready` before calling
`playClip(start, end)`. Handle `pdx-clip-end` and `pdx-video-error`.
The app owns URLs it creates. Use the player timeline for clip selection. Choose the editor extension for editing workflows.

To control a YouTube reference, import `youtubePlayer` from
`@pdxui/ui/video-player/providers`. After consent, create one adapter with
`youtubePlayer(id, startSeconds)` and bind it to `:provider` on
`<pdx-video-player>`. Use an eleven-character video ID. A local `file`
takes precedence over the provider, which takes precedence over `src`.

Choose how much control the app needs after consent.

- **Iframe controls**. With no SDK on the page, `youtubePlayer(id, startSeconds)` embeds the
  player on first use and leaves controls to YouTube. It does not request the SDK.
  For an iframe even on a page with the SDK, use `youtubeSource(id, startSeconds).url`.
- **SDK already loaded**. The same adapter detects `window.YT.Player` and connects the
  external play, pause, seek and volume controls.
- **Explicit SDK loading**. Use `youtubePlayer(id, startSeconds, { loadSdk: true })`
  only if your policy allows the YouTube script to run in the app page. If it is blocked,
  the iframe retains its controls. Browser autoplay rules can still require a click inside it.

Keep the iframe visible. Clear the provider or unmount the player to release it.
Sampling, trim preview, custom captions and export require a local file or
direct media URL. Availability depends on browser settings and the owner.

| Prop | Attr | Type | Default | Notes |
|---|---|---|---|---|
| `src` | `src` | string | `''` | A URL. No media request is made until play, load or a seek. |
| `file` | — | Blob \| null | `null` | A local file or Blob takes precedence over src. |
| `provider` | — | VideoProvider \| null | `null` | On-demand playback adapter. A file takes priority, then provider, then src. |
| `label` | `label` | string | `''` | Visible label text. |
| `poster` | `poster` | string | `''` | Optional cover image. May load before the video. |
| `cues` | — | VideoCue[] | `[]` | Timed plain text used both for native WebVTT cues and a clickable transcript. |
| `muted` | `muted` | boolean | `false` |  |
| `timeline` | `timeline` | boolean | `false` | Show a seekable filmstrip for a direct, finite video. Select range enables a single drag selection. |
| `ranges` | — | VideoClip[] | `[]` | Highlight saved intervals in seconds on the optional timeline. |
| `selection` | — | VideoClip \| null | `null` | Active non-destructive selection, or null for ordinary playback. |

**API (via `:ref`)**

| Call | Notes |
|---|---|
| `load()` | Load metadata without starting playback. Repeat calls reuse the current source. |
| `play()` | Start or resume playback. Errors are reported through pdx-video-error. |
| `pause()` | Pause without releasing the source. |
| `seek(seconds)` | Seek in seconds, leaving any preview interval. |
| `playClip(start, end)` | Preview a non-destructive interval in seconds after pdx-video-ready. |

**Events:** `pdx-clip-end` → `detail: VideoClip` — Fired on `pdx-clip-end`.; `pdx-video-end` → `detail: {}` — Fired on `pdx-video-end`.; `pdx-video-error` → `detail: { reason: VideoFailure }` — Fired on `pdx-video-error`.; `pdx-video-ready` → `detail: { duration: number }` — Fired on `pdx-video-ready`.; `pdx-video-time` → `detail: { time: number }` — Fired on `pdx-video-time`.; `selection-change` → `detail: { value: VideoClip | null }` — Fired when the component writes `selection`. Does not bubble.

**Renders:** roles `group` · `status`

**Parts:** `[data-part="player"]` — Labelled player.; `[data-part="stage"]` — Video and poster.; `[data-part="screen"]` — Mounted decoder.; `[data-part="surface"]` — Pointer playback toggle.; `[data-part="start"]` — Central play icon.; `[data-part="controls"]` — Playback controls.; `[data-part="timeline"]` — Seek slider.; `[data-part="playButton"]` — Play or pause.; `[data-part="time"]` — Elapsed time and duration.; `[data-part="volume"]` — Volume slider.; `[data-part="mute"]` — Mute or unmute.; `[data-part="speed"]` — Playback rate.; `[data-part="captions"]` — Caption toggle.; `[data-part="expand"]` — Full screen toggle.; `[data-part="status"]` — Loading and error announcements.; `[data-part="transcript"]` — Transcript with seek buttons.

**Shapes:** `VideoCue { start: number; end: number; text: string }` · `VideoClip { start: number; end: number }` · `VideoSession { source: string | Blob | VideoProvider }`


#### Examples

_From the component's demo, one per section. They illustrate the markup and the calls: `...` marks
code left out, and a script is the part that matters, not a whole file. The props and events they use
are checked against the manifest above._

**Orbits · narrated by captions** — This silent 12-second animation loads on Play. Open the transcript and select a line to jump straight to that moment. Change the speed or switch captions off with CC.

```html
<pdx-video-player label="Orbits" src="/demo-images/orbit.webm" poster="/demo-images/orbit.webp" :cues="captions"></pdx-video-player>
<p class="pdx-txt-small pdx-ink-muted">Focus Play. Press K to pause or continue, arrow keys to skip five seconds, C for captions, M to mute and F for full screen. Native controls keep their own keys.</p>
```

```js
const captions = [
  { start: 0, end: 3, text: 'Three moons circle a blue planet.' },
  { start: 3, end: 6, text: 'The amber moon crosses the near side of the rings.' },
  { start: 6, end: 9, text: 'The violet moon travels into the foreground.' },
  { start: 9, end: 12, text: 'The moons return to their starting positions.' },
];
```

**Review several moments**

```html
<p>Load the timeline and drag to seek. Choose Select range, then drag to mark a moment. Keep it to return to seeking, or choose a saved moment to revisit it. Escape cancels selection.</p>
<pdx-video-player :ref="player" timeline :ranges="saved" ::selection="clip" src="/demo-images/orbit.webm"
  poster="/demo-images/orbit.webp" label="Orbit review" @pdx-video-ready="loaded = true" />
<div class="actions">
  @if (!loaded) { <pdx-button size="sm" @click="player?.load()">Load timeline</pdx-button> }
  @if (clip) {
    <pdx-button size="sm" @click="keep()">Keep moment</pdx-button>
    <pdx-button size="sm" variant="ghost" @click="clip = null">Deselect</pdx-button>
  }
  @for (saved as range, i; track i) {
    <pdx-button size="sm" variant="outline" @click="recall(range)">{{ range.start.toFixed(2) }} – {{ range.end.toFixed(2) }} s</pdx-button>
  }
  @if (saved.length) { <pdx-button size="sm" variant="ghost" @click="saved = []">Clear saved moments</pdx-button> }
</div>
```

```js
import type { PdxVideoPlayerExposed, VideoClip } from '@pdxui/ui/video-player';
let player = $signal<PdxVideoPlayerExposed | null>(null);
let clip = $signal<VideoClip | null>(null);
let saved = $signal<VideoClip[]>([]);
let loaded = $signal(false);
function keep() {
  if (!clip) return;
  if (!saved.some(item => item.start === clip?.start && item.end === clip?.end)) saved = [...saved, clip];
  clip = null;
}
function recall(range: VideoClip) {
  player?.pause();
  player?.seek(range.start);
  clip = range;
}
```

**Review a YouTube reference**

```html
<p>Enter an eleven-character video ID. Loading runs YouTube’s script with access to this page and may send cookies to YouTube. Use the same play, seek, volume and speed controls as for a local file. If the API is blocked, use the controls inside the video. Frame sampling, cuts and export require a local file or a direct media URL.</p>
<label>YouTube video ID <input maxlength="11" ::value="id" @input="source = null" /></label>
<pdx-button size="sm" :disabled="!valid" @click="source = source ? null : youtubePlayer(id, 0, { loadSdk: true })">{{ source ? 'Close player' : 'Load from YouTube' }}</pdx-button>
@if (source) {
  <pdx-video-player :ref="player" :provider="source" label="YouTube reference"></pdx-video-player>
}
```

```js
import { youtubePlayer } from '@pdxui/ui/video-player/providers';
let id = $signal('');
let source = $signal<ReturnType<typeof youtubePlayer> | null>(null);
let player = $signal<(HTMLElement & { load(): void }) | null>(null);
$effect(() => {
  const target = player;
  if (source && target) queueMicrotask(() => { if (target.isConnected) target.load(); });
});
const valid = $derived(/^[\w-]{11}$/.test(id));
```

**Review selected scenes** — Load the timeline without autoplay. Select a shot to review just that interval. Playback stops at the out point and the original stays intact.

```html
<div class="tools">
  <pdx-button variant="outline" :disabled="available" @click="viewer?.load()">Load timeline</pdx-button>
  @for (scenes as scene; track scene.start) {
    <pdx-button :disabled="!available" @click="review(scene)">{{ scene.name }}</pdx-button>
  }
</div>
<pdx-video-player :ref="viewer" label="Shot review" src="/demo-images/orbit.webm" poster="/demo-images/orbit.webp"
  @pdx-video-ready="available = true" @pdx-clip-end="status = 'Selection finished'"
  @pdx-video-error="failed()"></pdx-video-player>
<output>{{ status }}</output>
```

```js
import type { PdxVideoPlayerExposed } from '@pdxui/ui/video-player';
const scenes = [
  { name: 'Opening', start: 0, end: 2 },
  { name: 'First pass', start: 2.5, end: 4.5 },
  { name: 'Return', start: 9, end: 11 },
];
let available = $signal(false);
let viewer = $signal<PdxVideoPlayerExposed | null>(null);
let status = $signal('');
function review(scene: typeof scenes[number]) {
  status = scene.name + ' · ' + scene.start + '–' + scene.end + ' s';
  void viewer?.playClip(scene.start, scene.end);
}
function failed() {
  available = false;
  status = 'Load the video and try again.';
}
```

**Private screening** — Choose a video from your device. It stays in the browser. Closing the preview releases its temporary URL.

```html
<div class="tools">
  <input type="file" accept="video/*" aria-label="Choose local video" @change="local = selectedVideo($event)" />
  @if (local) { <pdx-button variant="outline" @click="local = null">Close preview</pdx-button> }
</div>
@if (local) {
  <pdx-video-player :file="local" :label="local.name"></pdx-video-player>
  <output>{{ local.name }}</output>
}
```

```js
import { selectedVideo } from './selection.pdx';

let local = $signal<File | null>(null);
```
