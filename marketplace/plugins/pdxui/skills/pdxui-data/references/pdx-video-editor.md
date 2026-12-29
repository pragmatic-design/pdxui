### `<pdx-video-editor>`

Trim an interval with two handles or exact times, undo changes and export through an application adapter.

Use for non-destructive trimming of a single finite recording. Bind
`::value` to `{ start, end }` in seconds or null for the full video.
Save the range with the asset ID. The editor owns handles, time inputs,
preview and undo history. Wait for `pdx-video-ready` before imperative edits.
Only add `:exporter` when the app can return a Blob. It receives
`({ source, start, end }, signal)`. Respect cancellation, handle
`pdx-clip-export` and `pdx-clip-error`, and never upload a local file
implicitly. A JSON edit list contains instructions, not encoded media.

Start with `value = null`. A click seeks without selecting anything. With
`filmstrip`, drag across the frames in either direction to create a selection.
Press I for the in point and O for the out point. Escape clears a committed
range and leaves the playhead in place. Undo restores the previous range.
Set `detached` to separate the editing tools from the player and bring back
the player's seek bar. Switching layouts keeps the same playback decoder.

Use `filmstrip` on Video Editor when a visual trim justifies a second
decoder. The timeline samples 16 frames once, then draws a subset to fit
the panel without stretching the image. Zoom follows the playhead. Drag the
selection to move it, Shift-drag to scrub and use the two handles or number
fields to adjust the ends. Arrow keys move the selected interval by 10 ms,
Shift+arrow by a second. Zoom ranges from 1× to 8×. Escape cancels a drag.
The sample strip is approximate. Seeking and the final cut depend on the
media format and the supplied encoder.

For several cuts from one recording, `createVideoSequence(duration, clips)`
from `@pdxui/ui/video-editor/sequence` records split, copy, cut, paste,
move, append and replace operations. Use `append(segment)` to add the
source selection and `replace(segment)` to update the selected cut.
Loading a different interval through `value` clears the editor's trim
history. The sequence has its own undo stack.

Call `load()` to prepare a source. After `pdx-video-ready`, use `seek(time)`
to position the playhead and `preview({ start, end })` to play a cut
without committing it. Follow `pdx-video-time` for the cursor. Advance to
the next cut on `pdx-clip-end`, as the preview promise resolves when
playback starts. Stop the sequence on error or when calling `pause()`.

A segment has start and end seconds and an
effect (original, mono or warm). Apply `videoFilters[effect]` through
`--pdx-video-filter` for preview. Before encoding call `exportPlan()`.
By default it rejects effects. Only pass additional effect names when
your encoder implements them. It returns edit instructions, not a video.
Save those instructions with the source identity to reopen the project.

| Prop | Attr | Type | Default | Notes |
|---|---|---|---|---|
| `src` | `src` | string | `''` |  |
| `file` | — | Blob \| null | `null` |  |
| `poster` | `poster` | string | `''` |  |
| `filmstrip` | `filmstrip` | boolean | `false` | Sample a thumbnail timeline after loading metadata. Drag the selection to move it. |
| `detached` | `detached` | boolean | `false` | Give the timeline its own panel and retain the player's independent seek bar. |
| `player` | — | HTMLElement \| null | `null` | Existing player for the embedded controls. Standalone use creates its own player. |
| `length` | `length` | number | `0` |  |
| `elapsed` | `elapsed` | number | `0` |  |
| `ranges` | — | VideoClip[] | `[]` |  |
| `muted` | `muted` | boolean | `false` |  |
| `label` | `label` | string | `''` | Visible label text. |
| `cues` | — | VideoCue[] | `[]` |  |
| `exporter` | — | VideoExporter \| null | `null` | Called only after an explicit export. The app owns the encoder and destination. |
| `value` | — | VideoClip \| null | `null` | A serialisable interval in seconds. Null means the complete video. |

**API (via `:ref`)**

| Call | Notes |
|---|---|
| `load()` | Prepare the timeline without autoplay. |
| `pause()` | Pause playback at the current position. |
| `seek(time)` | Move the source playhead without editing the cut. |
| `getClip()` | Read a copy of the active interval or null before metadata arrives. |
| `setClip(start, end)` | Commit an interval in seconds and record an undo step. Returns false for invalid bounds. |
| `preview(interval?)` | Play the selection or a supplied cut without writing to edit history. |
| `resetClip()` | Return to the complete video, preserving the previous selection in history. |
| `undo()` | Restore the previous interval, returning false if history is empty. |
| `redo()` | Redo the most recently undone edit. |
| `exportClip()` | Run the supplied exporter and emit pdx-clip-export or pdx-clip-error. |
| `cancelExport()` | Abort the pending export and disregard late output. |

**Events:** `pdx-clip-end` → `detail: VideoClip` — A selection preview reached its out point.; `pdx-clip-error` → `detail: { error: unknown }` — Fired on `pdx-clip-error`.; `pdx-clip-export` → `detail: { blob: Blob; start: number; end: number }` — Fired on `pdx-clip-export`.; `pdx-video-error` → `detail: { reason: VideoFailure }` — Source, decoder, playback or full screen failure from the embedded player.; `pdx-video-ready` → `detail: { duration: number }` — Metadata is available and the initial selection has been resolved.; `pdx-video-time` → `detail: { time: number }` — Current source position in seconds, including seeks and trim previews.; `value-change` → `detail: { value: VideoClip | null }` — Fired when the component writes `value`. Does not bubble.

**Renders:** roles `group` · `slider` · `status`

**Parts:** `[data-part="editor"]` — Video and trimming controls.; `[data-part="tools"]` — Editing tools available after loading metadata.; `[data-part="actions"]` — Action rows.; `[data-part="ruler"]` — Timeline and two trim handles.; `[data-part="playhead"]` — Position within the source.; `[data-part="marks"]` — Start and end controls in seconds.; `[data-part="undoButton"]` — Undo the last change.; `[data-part="redoButton"]` — Restore the last undone change.; `[data-part="reset"]` — Select the whole source.; `[data-part="previewButton"]` — Play the selection.; `[data-part="exportButton"]` — Start or cancel the configured exporter.; `[data-part="prepare"]` — Read video metadata on request.; `[data-part="status"]` — Editor announcements.


#### Examples

_From the component's demo, one per section. They illustrate the markup and the calls: `...` marks
code left out, and a script is the part that matters, not a whole file. The props and events they use
are checked against the manifest above._

**Cut a highlight** — Click a frame to seek. Drag across the frames to select a cut, then move it or trim its edges. Shift-drag to scrub. I and O mark the start and end. Escape clears the selection.

```html
<pdx-video-editor filmstrip :detached="detached" src="/demo-images/orbit.webm" poster="/demo-images/orbit.webp" label="Orbit highlight"
  ::value="cut"></pdx-video-editor>
<div class="tools">
  <output>{{ cut ? 'Selection · ' + cut.start.toFixed(2) + ' – ' + cut.end.toFixed(2) + ' s' : 'Full video' }}</output>
  <pdx-button variant="outline" size="sm" @click="cut = { start: 2, end: 6 }">Restore saved cut</pdx-button>
  <pdx-button variant="ghost" size="sm" @click="detached = !detached">{{ detached ? 'Dock timeline' : 'Detach timeline' }}</pdx-button>
</div>
```

```js
let cut = $signal<{ start: number; end: number } | null>(null);
let detached = $signal(false);
```

**Assemble a trailer** — Choose a cut below to see it on the source. Drag the edges on the frames, then update the cut or add a new one. Only the edit list changes.

```html
<div class="studio">
  <div class="source" @pointerdown.capture="interrupt()" @keydown.capture="interrupt()">
    <pdx-video-editor :ref="editor" src="/demo-images/orbit.webm" poster="/demo-images/orbit.webp"
      label="Trailer preview" muted filmstrip ::value="range"
      :style="'--pdx-video-filter:' + (active ? videoFilters[active.effect] : 'none')"
      @pdx-video-ready="ready = true" @pdx-video-error="failure()"
      @pdx-video-time="cursor = $event.detail.time" @pdx-clip-end="advance()" />
  </div>
  <div class="assembly" role="group" aria-label="Assembly">
    <div class="row heading">
      <strong>Assembly <bdi>{{ total.toFixed(2) }} s</bdi></strong>
      <pdx-button size="sm" variant="ghost" :disabled="!sequence.history.canUndo()" @click="historyStep(false)">Undo</pdx-button>
      <pdx-button size="sm" variant="ghost" :disabled="!sequence.history.canRedo()" @click="historyStep(true)">Redo</pdx-button>
    </div>
    <div class="cuts" dir="ltr" :ref="cuts">
      @for (sequence.clips() as clip, i; track i) {
        <pdx-context-menu :items="actions" @pdx-select="action(i, $event.detail.key)">
          <button type="button" :style="'flex-basis:' + (clip.end - clip.start) * 100 / total + '%'"
            :aria-pressed="String(sequence.selected() === i)" @click="choose(i)">
            <strong>{{ i + 1 }} · {{ (clip.end - clip.start).toFixed(2) }} s</strong>
            <span>{{ clip.start.toFixed(2) }}–{{ clip.end.toFixed(2) }} s</span><span>{{ clip.effect }}</span>
            @if (sequence.selected() === i && cursor >= clip.start && cursor <= clip.end) {
              <i aria-hidden="true" :style="'left:' + (cursor - clip.start) * 100 / (clip.end - clip.start) + '%'"></i>
            }
          </button>
        </pdx-context-menu>
      } @empty {
        <span>Add the source selection or paste a cut to begin.</span>
      }
    </div>
    <div class="row">
      @if (!ready) {
        <pdx-button size="sm" @click="editor?.load()">Load preview</pdx-button>
      } @else {
        <pdx-button size="sm" :disabled="!active" @click="toggle()">{{ playing ? 'Stop' : 'Play sequence' }}</pdx-button>
      }
      <pdx-button size="sm" variant="outline" :disabled="!ready || !active" @click="play()">Preview cut</pdx-button>
    </div>
    <div class="row trims">
      <strong>Source</strong>
      <pdx-button size="sm" variant="outline" :disabled="!ready || !active" @click="save(false)">Update cut</pdx-button>
      <pdx-button size="sm" variant="outline" :disabled="!ready" @click="save(true)">Add cut</pdx-button>
    </div>
    <p class="pdx-txt-small pdx-ink-muted">Drag to reorder or use Earlier and Later. Right-click or press Shift+F10 for the menu. Split uses the playhead inside a cut, otherwise the midpoint.</p>
    <div class="row">
      <pdx-button size="sm" variant="outline" :disabled="!active" @click="action(sequence.selected(), 'split')">Split</pdx-button>
      <pdx-button size="sm" variant="ghost" :disabled="!active" @click="action(sequence.selected(), 'copy')">Copy</pdx-button>
      <pdx-button size="sm" variant="ghost" :disabled="!active" @click="action(sequence.selected(), 'cut')">Cut</pdx-button>
      <pdx-button size="sm" variant="ghost" :disabled="!sequence.copied()" @click="action(sequence.selected(), 'paste')">Paste</pdx-button>
    </div>
    <div class="row">
      <pdx-button size="sm" variant="ghost" :disabled="sequence.selected() < 1" @click="reorder(sequence.selected() - 1)">Earlier</pdx-button>
      <pdx-button size="sm" variant="ghost" :disabled="sequence.selected() >= sequence.clips().length - 1" @click="reorder(sequence.selected() + 1)">Later</pdx-button>
    </div>
    <div class="row effects">
      <strong>Effect</strong>
      @for (filters as name; track name) {
        <button type="button" class="pdx-outline" :disabled="!active" :aria-pressed="String(active?.effect === name)"
          @click="filter(name)">{{ name }}</button>
      }
    </div>
    <div class="row">
      <pdx-button size="sm" variant="outline" :disabled="!active" @click="check()">Check export</pdx-button>
    </div>
    <output>{{ message }}</output>
  </div>
</div>
```

```js
import { onDestroy, useSortable } from '@pdxui/core';
import { createVideoSequence, videoFilters, type VideoEffect } from '@pdxui/ui/video-editor/sequence';
const sequence = createVideoSequence(12, [
  { start: 0, end: 3, effect: 'original' }, { start: 6, end: 10, effect: 'original' },
]);
type Clip = { start: number; end: number };
type Editor = HTMLElement & { pause(): void; load(): void; seek(t: number): void; preview(cut: Clip): Promise<void> };
let editor = $signal<Editor | null>(null);
let range = $signal<Clip | null>({ start: 0, end: 3 });
const active = $derived(sequence.clips()[sequence.selected()]);
const total = $derived(sequence.clips().reduce((sum, clip) => sum + clip.end - clip.start, 0));
const filters: VideoEffect[] = ['original', 'mono', 'warm'];
const actions = [
  { key: 'split', label: 'Split' }, { key: 'cut', label: 'Cut' },
  { key: 'copy', label: 'Copy' }, { key: 'paste', label: 'Paste after' },
];
let ready = $signal(false);
let cursor = $signal(0);
let playing = $signal(false);
let message = $signal('');
let cuts = $signal<HTMLElement | null>(null);
const sort = useSortable(() => cuts, {
  axis: 'horizontal',
  dropTarget: 'item',
  itemSelector: 'button',
  items: () => sequence.clips().slice(),
  // Space selects a cut. Earlier and Later are the keyboard reorder controls.
  a11y: false,
  onReorder(from, to) {
    sequence.select(from);
    reorder(to);
  },
});
onDestroy(sort.dispose);
function interrupt() {
  if (playing) stop();
}
function stop() {
  playing = false;
  editor?.pause();
}
function failure() {
  stop();
  message = 'Playback unavailable';
}
function sync() {
  const clip = sequence.clips()[sequence.selected()];
  range = clip ? { start: clip.start, end: clip.end } : null;
  if (ready && clip) editor?.seek(clip.start);
}
function choose(i: number) {
  stop();
  sequence.select(i);
  sync();
  message = '';
}
function save(add: boolean) {
  stop();
  const cut = { ...(range ?? { start: 0, end: 12 }), effect: active?.effect ?? 'original' };
  if (add) sequence.append(cut);
  else sequence.replace(cut);
  sync();
  message = add ? 'Cut added' : 'Cut updated';
}
function historyStep(redo: boolean) {
  stop();
  if (redo) sequence.history.redo();
  else sequence.history.undo();
  sync();
  message = '';
}
function action(i: number, command: string) {
  stop();
  sequence.select(i);
  const clip = sequence.clips()[i];
  message = '';
  if (command === 'split') sequence.split(cursor > clip.start && cursor < clip.end ? cursor : (clip.start + clip.end) / 2);
  if (command === 'cut') sequence.cut();
  if (command === 'copy' && sequence.copy()) message = 'Cut copied';
  if (command === 'paste' && !sequence.paste()) message = 'Copy a cut first';
  sync();
}
function filter(effect: VideoEffect) {
  stop();
  if (active) sequence.replace({ ...active, effect });
  message = '';
}
function reorder(to: number) {
  stop();
  sequence.move(to);
  sync();
  message = '';
}
function play() {
  stop();
  if (active) void editor?.preview(active);
}
function next(i: number) {
  const clip = sequence.clips()[i];
  if (!clip) {
    playing = false;
    message = 'Sequence finished';
    return;
  }
  sequence.select(i);
  range = { start: clip.start, end: clip.end };
  void editor?.preview(clip);
}
function advance() {
  if (playing) next(sequence.selected() + 1);
}
function toggle() {
  if (playing) return stop();
  message = '';
  playing = true;
  next(0);
}
function check() {
  try { message = sequence.exportPlan().length + ' cuts ready for encoding'; }
  catch { message = 'Export blocked. Convert every effect to original or use an encoder with effects.'; }
}
```

**Send edit instructions** — Export a small JSON edit list for an editing queue. This local adapter records a media ID and the selected times. To deliver a new movie, supply an encoder or a server adapter that returns a video Blob.

```html
<pdx-video-editor src="/demo-images/orbit.webm" poster="/demo-images/orbit.webp" label="Editing queue"
  :exporter="instructions" @pdx-clip-export="download($event.detail.blob)"></pdx-video-editor>
<output>{{ note }}</output>
```

```js
import { saveBlob } from '@pdxui/core';
import type { VideoExporter } from '@pdxui/ui/video-editor';
let note = $signal('');
const instructions: VideoExporter = async ({ start, end }, signal) => {
  signal.throwIfAborted();
  const data = { version: 1, asset: 'orbits', start, end, unit: 'seconds' };
  return new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
};
function download(blob: Blob) {
  saveBlob(blob, 'orbits.edit.json');
  note = 'Edit instructions prepared · ' + blob.size + ' bytes';
}
```

**Trim a local recording** — Open your own recording and review a cut without uploading it. Changing the file clears the previous selection and its undo history.

```html
<div class="tools">
  <input type="file" accept="video/*" aria-label="Choose recording" @change="recording = selectedVideo($event)" />
  @if (recording) { <pdx-button variant="outline" @click="recording = null">Release recording</pdx-button> }
</div>
@if (recording) {
  <pdx-video-editor :file="recording" :label="recording.name"></pdx-video-editor>
}
```

```js
import { selectedVideo } from '../comp-video-player/selection.pdx';

let recording = $signal<File | null>(null);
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

